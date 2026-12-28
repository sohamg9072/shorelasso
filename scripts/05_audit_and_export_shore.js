// 05_audit_and_export_shore.js — Audit + export Board_Shore_Carrier (Board 2) from EasyEDA Pro.
// Re-runnable: reads live schematic through public API, runs ERC (DRC), programmatic
// netlist audit, and exports schematic PNG/PDF, netlist, and DNP-marked CSV BOM.
//
// Invoke:
//   ELECTRON_DISABLE_SANDBOX=1 easyeda-pro invoke --session <id> --code-file scripts/05_audit_and_export_shore.js

const TARGET_PROJECT_NAME = 'ShoreLasso_Carrier_v1';
const TARGET_FRIENDLY = 'ShoreLasso Carrier v1';
const TARGET_BOARD = 'Board_Shore_Carrier';
const OTHER_BOARD = 'Board_Boat_Carrier';
const EXPORT_DIR = '/home/soham-gupta/git_repos/shorelasso/exports/Board_Shore_Carrier';

function assertConsistent(res, label) {
  if (!res || res.ok !== true || res.timeout === true) {
    throw new Error(label + ' failed: ' + JSON.stringify(res));
  }
  return res;
}
function assertOk(res, label) {
  if (!res || res.ok !== true) throw new Error(label + ' failed: ' + JSON.stringify(res));
  return res.value;
}

// ---------- Locate project + board ----------
let projectId = null;
const curInfo = await eda.dmt_Project.getCurrentProjectInfo();
if (curInfo && (curInfo.friendlyName === TARGET_FRIENDLY ||
    curInfo.name === TARGET_PROJECT_NAME || curInfo.name === '/' + TARGET_PROJECT_NAME ||
    curInfo.uuid === 'b185d7b007ff5c0dc7f4e649d873f994614219de981ac5b2c1fd29e74c4e5e32')) {
  projectId = curInfo.uuid;
}
if (!projectId) {
  const allUuids = await eda.dmt_Project.getAllProjectsUuid();
  for (const u of (allUuids || [])) {
    const info = await eda.dmt_Project.getProjectInfo(u);
    if (info && (info.name === TARGET_PROJECT_NAME ||
        info.friendlyName === TARGET_FRIENDLY ||
        info.uuid === 'b185d7b007ff5c0dc7f4e649d873f994614219de981ac5b2c1fd29e74c4e5e32')) {
      projectId = info.uuid || u;
      break;
    }
  }
}
if (!projectId) throw new Error('Project not found');
if (!(await eda.dmt_Project.openProject(projectId))) throw new Error('openProject failed');
if (!(await eda.dmt_Project.waitForReady(projectId))) throw new Error('project not ready');

const projInfo = await eda.dmt_Project.getCurrentProjectInfo();
const boards = await eda.dmt_Board.getAllBoardsInfo();
if (!Array.isArray(boards)) throw new Error('getAllBoardsInfo failed');
const boardNames = boards.map((b) => b.name).sort();
const boardItem = projInfo.data.find((x) => x.itemType === 'Board' && x.name === TARGET_BOARD);
if (!boardItem || !boardItem.schematic || !boardItem.schematic.page || boardItem.schematic.page.length !== 1) {
  throw new Error('Board/schematic/page missing: ' + TARGET_BOARD);
}
const schematicName = boardItem.schematic.name;
const pageName = boardItem.schematic.page[0].name;
const pageUuid = boardItem.schematic.page[0].uuid;
const schematicUuid = boardItem.schematic.uuid;
const pcbName = boardItem.pcb.name;
const pcbUuid = boardItem.pcb.uuid;
const base = { projectId, schematicName, pageName };

// Create export directory if needed (ignore if already exists)
try { await eda.sys_FileSystem.createDirectoryInFileSystem(EXPORT_DIR); } catch (_) { /* ignore */ }

// Open + activate page for canvas DRC/netlist/BOM/export calls
const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
if (!tabId) throw new Error('openDocument failed: ' + pageUuid);
if (!(await eda.dmt_EditorControl.activateDocument(tabId))) throw new Error('activateDocument failed');
if (!(await eda.dmt_EditorControl.waitForDocumentReady(tabId, 60000))) throw new Error('waitForDocumentReady failed');

let consistent = assertConsistent(await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 }),
  'waitForAllDocsConsistent');
await new Promise((r) => setTimeout(r, 1200));
consistent = assertConsistent(await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 }),
  'waitForAllDocsConsistent2');
const persist = assertOk(await eda.sch_SourceDocument.waitForPersistReady({ projectId, timeoutMs: 60000 }),
  'waitForPersistReady');

// ---------- ERC / DRC ----------
const drc = await eda.sch_Drc.check(true, false, true);
if (!Array.isArray(drc)) throw new Error('DRC verbose result not array: ' + JSON.stringify(drc));
const drcErrors = drc.filter((v) => v.type === 'fatalError' || v.type === 'error');
const drcWarnings = drc.filter((v) => v.type === 'warn');

// ---------- JLCEDA JSON netlist (complete pin-level connectivity for PCB components) ----------
const jlcText = await eda.sch_Netlist.getNetlist('JLCEDA');
if (!jlcText || typeof jlcText !== 'string') throw new Error('JLCEDA netlist unavailable');
const jlc = JSON.parse(jlcText);
const jlcComps = jlc.components || {};
const compByDes = {};
for (const [uid, c] of Object.entries(jlcComps)) {
  const des = c && c.props && c.props.Designator;
  if (des) compByDes[des] = c;
}
const actualPinNet = {}; // des -> {pin: net}
const actualNets = {};   // net -> sorted ["DES.pin"]
for (const [des, c] of Object.entries(compByDes)) {
  actualPinNet[des] = {};
  for (const [pin, info] of Object.entries(c.pinInfoMap || {})) {
    const net = info.net || '';
    actualPinNet[des][pin] = net;
    if (net) {
      if (!actualNets[net]) actualNets[net] = [];
      actualNets[net].push(des + '.' + pin);
    }
  }
}
for (const n of Object.keys(actualNets)) actualNets[n].sort();

// ---------- Source properties for all expected components (incl. excluded off-board) ----------
const OFFBOARD = ['M_WINCH_OFF', 'J_BTS_MTR_OFF'];
const DNP_ALL = ['M_WINCH_OFF', 'J_BTS_MTR_OFF'];
const ALL_DESIGNATORS = [
  'M_WINCH_OFF', 'J_BTS_MTR_OFF',
  'J_SHORE_12V', 'C_BTS_BULK', 'C_BTS_HF', 'J_BTS_PWR',
  'J_BUCK_S_IN', 'J_BUCK_S_OUT', 'C_SHORE_BULK', 'C_SHORE_HF', 'JP_USB_SHORE',
  'J_ESP_S_L', 'J_ESP_S_R', 'J_JOY', 'J_BTS_CTRL',
  'J_SW_ESTOP', 'C_SW_ESTOP', 'R_PU_ESTOP',
  'J_SW_DROP', 'C_SW_DROP', 'R_PU_DROP',
  'J_SW_HAUL', 'C_SW_HAUL', 'R_PU_HAUL',
  'J_SW_PAYOUT', 'C_SW_PAYOUT', 'R_PU_PAYOUT',
  'TP_12V_S', 'TP_5V_S', 'TP_3V3_S', 'TP_GND_S'
];
const sourceProps = {};
for (const des of ALL_DESIGNATORS) {
  const g = assertOk(await eda.sch_SourcePrimitiveComponent.get({ ...base, designator: des }),
    'source get ' + des);
  sourceProps[des] = g.properties || {};
}

// ---------- Expected connectivity ----------
const EXPECTED_PCB_NETS = {
  '12V_SHORE': ['C_BTS_BULK.1', 'C_BTS_HF.1', 'J_BTS_PWR.1', 'J_BUCK_S_IN.1', 'J_SHORE_12V.1', 'TP_12V_S.1'],
  GND_SHORE: [
    'C_BTS_BULK.2', 'C_BTS_HF.2', 'C_SHORE_BULK.2', 'C_SHORE_HF.2',
    'C_SW_DROP.2', 'C_SW_ESTOP.2', 'C_SW_HAUL.2', 'C_SW_PAYOUT.2',
    'J_BTS_CTRL.8', 'J_BTS_PWR.2', 'J_BUCK_S_IN.2', 'J_BUCK_S_OUT.2',
    'J_ESP_S_L.14', 'J_ESP_S_R.1', 'J_ESP_S_R.7', 'J_JOY.1',
    'J_SHORE_12V.2', 'J_SW_DROP.2', 'J_SW_ESTOP.2', 'J_SW_HAUL.2',
    'J_SW_PAYOUT.2', 'TP_GND_S.1'
  ],
  '5V_SHORE': ['C_SHORE_BULK.1', 'C_SHORE_HF.1', 'J_BUCK_S_OUT.1', 'JP_USB_SHORE.1', 'TP_5V_S.1'],
  ESP_SHORE_VIN: ['J_ESP_S_L.19', 'JP_USB_SHORE.2'],
  '3V3_SHORE': [
    'J_BTS_CTRL.7', 'J_ESP_S_L.1', 'J_JOY.2',
    'R_PU_DROP.2', 'R_PU_ESTOP.2', 'R_PU_HAUL.2', 'R_PU_PAYOUT.2', 'TP_3V3_S.1'
  ],
  JOY_VRY: ['J_ESP_S_L.5', 'J_JOY.4'],
  JOY_VRX: ['J_ESP_S_L.6', 'J_JOY.3'],
  BTN_ESTOP: ['C_SW_ESTOP.1', 'J_ESP_S_L.7', 'J_SW_ESTOP.1', 'R_PU_ESTOP.1'],
  BTN_DROP: ['C_SW_DROP.1', 'J_ESP_S_L.9', 'J_SW_DROP.1', 'R_PU_DROP.1'],
  BTN_HAUL: ['C_SW_HAUL.1', 'J_ESP_S_L.10', 'J_SW_HAUL.1', 'R_PU_HAUL.1'],
  BTN_PAYOUT: ['C_SW_PAYOUT.1', 'J_ESP_S_L.11', 'J_SW_PAYOUT.1', 'R_PU_PAYOUT.1'],
  BTS_EN: ['J_BTS_CTRL.3', 'J_BTS_CTRL.4', 'J_ESP_S_R.3'],
  BTS_LPWM: ['J_BTS_CTRL.2', 'J_ESP_S_R.11'],
  BTS_RPWM: ['J_BTS_CTRL.1', 'J_ESP_S_R.12']
};
for (const n of Object.keys(EXPECTED_PCB_NETS)) EXPECTED_PCB_NETS[n].sort();

const EXPECTED_ESP_L = {};
for (let i = 1; i <= 19; i++) EXPECTED_ESP_L[String(i)] = '';
EXPECTED_ESP_L['1'] = '3V3_SHORE';
EXPECTED_ESP_L['5'] = 'JOY_VRY';
EXPECTED_ESP_L['6'] = 'JOY_VRX';
EXPECTED_ESP_L['7'] = 'BTN_ESTOP';
EXPECTED_ESP_L['9'] = 'BTN_DROP';
EXPECTED_ESP_L['10'] = 'BTN_HAUL';
EXPECTED_ESP_L['11'] = 'BTN_PAYOUT';
EXPECTED_ESP_L['14'] = 'GND_SHORE';
EXPECTED_ESP_L['19'] = 'ESP_SHORE_VIN';

const EXPECTED_ESP_R = {};
for (let i = 1; i <= 19; i++) EXPECTED_ESP_R[String(i)] = '';
EXPECTED_ESP_R['1'] = 'GND_SHORE';
EXPECTED_ESP_R['3'] = 'BTS_EN';
EXPECTED_ESP_R['7'] = 'GND_SHORE';
EXPECTED_ESP_R['11'] = 'BTS_LPWM';
EXPECTED_ESP_R['12'] = 'BTS_RPWM';

const EXPECTED_BTS_CTRL = {
  '1': 'BTS_RPWM', '2': 'BTS_LPWM', '3': 'BTS_EN', '4': 'BTS_EN',
  '5': '', '6': '', '7': '3V3_SHORE', '8': 'GND_SHORE'
};
const EXPECTED_JOY = {
  '1': 'GND_SHORE', '2': '3V3_SHORE', '3': 'JOY_VRX', '4': 'JOY_VRY', '5': ''
};

const EXPECTED_PCB_DESIGNATORS = ALL_DESIGNATORS.filter((d) => !OFFBOARD.includes(d)).sort();

// Schematic net-label attribute inventory (includes off-board M_WINCH_OFF / J_BTS_MTR_OFF)
const attrs = await eda.sch_PrimitiveAttribute.getAll();
const labelCounts = {};
const KNOWN_LABELS = [
  '12V_SHORE', 'GND_SHORE', '5V_SHORE', 'ESP_SHORE_VIN', '3V3_SHORE',
  'JOY_VRY', 'JOY_VRX', 'BTN_ESTOP', 'BTN_DROP', 'BTN_HAUL', 'BTN_PAYOUT',
  'BTS_EN', 'BTS_LPWM', 'BTS_RPWM', 'WINCH_M+', 'WINCH_M-'
];
if (Array.isArray(attrs)) {
  for (const a of attrs) {
    if (a && a.key === 'Name' && typeof a.value === 'string') {
      if (KNOWN_LABELS.includes(a.value)) {
        labelCounts[a.value] = (labelCounts[a.value] || 0) + 1;
      }
    }
  }
}
const EXPECTED_LABEL_COUNTS = {
  '12V_SHORE': 6, GND_SHORE: 22, '5V_SHORE': 5, ESP_SHORE_VIN: 2,
  '3V3_SHORE': 8, JOY_VRY: 2, JOY_VRX: 2,
  BTN_ESTOP: 4, BTN_DROP: 4, BTN_HAUL: 4, BTN_PAYOUT: 4,
  BTS_EN: 3, BTS_LPWM: 2, BTS_RPWM: 2,
  'WINCH_M+': 2, 'WINCH_M-': 2
};

// Canvas annotations
const rects = await eda.sch_PrimitiveRectangle.getAll();
const texts = await eda.sch_PrimitiveText.getAll();
const rectList = Array.isArray(rects) ? rects : [];
const textList = Array.isArray(texts) ? texts : [];
const textContents = textList.map((t) => t.content);
const compPos = {};
for (const des of OFFBOARD) {
  const g = assertOk(await eda.sch_SourcePrimitiveComponent.get({ ...base, designator: des }),
    'source get pos ' + des);
  compPos[des] = { x: g.x, y: g.y };
}
const zoneRect = rectList.find((r) => r.lineType === 1 &&
  OFFBOARD.every((d) => {
    const p = compPos[d];
    return p.x >= r.topLeftX && p.x <= r.topLeftX + r.width &&
           p.y >= r.topLeftY - r.height && p.y <= r.topLeftY;
  }));

// ---------- Build PASS/FAIL audit table ----------
const auditRows = [];
function addRow(check, pass, expected, actual, detail) {
  auditRows.push({
    check,
    status: pass ? 'PASS' : 'FAIL',
    expected: expected === undefined ? '' : expected,
    actual: actual === undefined ? '' : actual,
    detail: detail || ''
  });
}
function jsonEq(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

addRow('ERC errors/fatalErrors = 0', drcErrors.length === 0,
  '0', String(drcErrors.length), JSON.stringify(drcErrors));
addRow('ERC warnings listed verbatim', true, 'documented', String(drcWarnings.length) + ' warning(s)',
  JSON.stringify(drcWarnings));
const showDandlingWarnings = drcWarnings.filter((w) => w.rule === 'SHOWDANDLING');
const nonAttrWarnings = drcWarnings.filter((w) => w.rule !== 'ATTRMATCHCODE');
addRow('ERC SHOWDANDLING warnings = 0; only benign ATTRMATCHCODE warnings remain',
  showDandlingWarnings.length === 0 && nonAttrWarnings.length === 0,
  '0 SHOWDANDLING; ATTRMATCHCODE only',
  'SHOWDANDLING=' + showDandlingWarnings.length + '; non-ATTRMATCHCODE=' + nonAttrWarnings.length,
  JSON.stringify(showDandlingWarnings));

// Board/link metadata + preserved Boat board
addRow('Project has exactly 2 boards: Board_Boat_Carrier + Board_Shore_Carrier',
  boards.length === 2 && jsonEq(boardNames, ['Board_Boat_Carrier', 'Board_Shore_Carrier']),
  '2 boards [Board_Boat_Carrier, Board_Shore_Carrier]', JSON.stringify(boardNames));
addRow('Board_Shore_Carrier linked to schematic/page/PCB',
  boardItem.schematic.uuid === schematicUuid && !!pageUuid && !!boardItem.pcb.uuid,
  'linked schematic/page/PCB',
  'sch=' + schematicName + ' page=' + pageName + ' pcb=' + pcbName);
const boat = boards.find((b) => b.name === OTHER_BOARD);
addRow('Board_Boat_Carrier remains intact with schematic/page/PCB',
  !!boat && !!boat.schematic && !!boat.schematic.uuid && !!boat.pcb && !!boat.pcb.uuid &&
  boat.schematic.page && boat.schematic.page.length === 1,
  'Board_Boat_Carrier intact',
  boat ? ('sch=' + boat.schematic.name + ' pcb=' + boat.pcb.name) : 'missing');

// PCB components list
const actualPcbDesignators = Object.keys(compByDes).sort();
addRow('JLCEDA PCB netlist contains exactly the 29 placed PCB components',
  jsonEq(actualPcbDesignators, EXPECTED_PCB_DESIGNATORS),
  EXPECTED_PCB_DESIGNATORS.length + ' designators',
  actualPcbDesignators.length + ' designators',
  'missing=' + JSON.stringify(EXPECTED_PCB_DESIGNATORS.filter((d) => !actualPcbDesignators.includes(d))) +
  ' extra=' + JSON.stringify(actualPcbDesignators.filter((d) => !EXPECTED_PCB_DESIGNATORS.includes(d))));

// Per-net exact membership
for (const net of Object.keys(EXPECTED_PCB_NETS)) {
  const exp = EXPECTED_PCB_NETS[net];
  const act = actualNets[net] || [];
  addRow('Net ' + net + ' exact pin membership', jsonEq(act, exp),
    exp.join(','), act.join(','),
    'expected ' + exp.length + ' pins; actual ' + act.length + ' pins');
}

// Explicit capacitor cross-checks
const capChecks = [
  ['C_BTS_BULK', '1', '12V_SHORE'], ['C_BTS_BULK', '2', 'GND_SHORE'],
  ['C_BTS_HF', '1', '12V_SHORE'], ['C_BTS_HF', '2', 'GND_SHORE'],
  ['C_SHORE_BULK', '1', '5V_SHORE'], ['C_SHORE_BULK', '2', 'GND_SHORE'],
  ['C_SHORE_HF', '1', '5V_SHORE'], ['C_SHORE_HF', '2', 'GND_SHORE']
];
const capMismatch = capChecks.filter(([d, p, n]) => (actualPinNet[d] || {})[p] !== n)
  .map(([d, p, n]) => d + '.' + p + ' expected=' + n + ' actual=' + ((actualPinNet[d] || {})[p] || 'NC'));
addRow('C_BTS_BULK / C_BTS_HF across 12V_SHORE/GND_SHORE at J_BTS_PWR (pin1=12V_SHORE, pin2=GND_SHORE)',
  capMismatch.filter((m) => /^C_BTS_/.test(m)).length === 0,
  'C_BTS_BULK.1=12V_SHORE,.2=GND_SHORE; C_BTS_HF.1=12V_SHORE,.2=GND_SHORE',
  capMismatch.length === 0 ? '4/4 exact' : capMismatch.join('; '),
  '12V_SHORE=' + JSON.stringify(actualNets['12V_SHORE'] || []));
addRow('C_SHORE_BULK / C_SHORE_HF across 5V_SHORE/GND_SHORE at J_BUCK_S_OUT / JP_USB_SHORE (NOT 12 V)',
  !(actualNets['12V_SHORE'] || []).some((m) => /^C_SHORE_/.test(m)) &&
  (actualPinNet['C_SHORE_BULK'] || {})['1'] === '5V_SHORE' &&
  (actualPinNet['C_SHORE_BULK'] || {})['2'] === 'GND_SHORE' &&
  (actualPinNet['C_SHORE_HF'] || {})['1'] === '5V_SHORE' &&
  (actualPinNet['C_SHORE_HF'] || {})['2'] === 'GND_SHORE',
  'C_SHORE_BULK.1=5V_SHORE,.2=GND_SHORE; C_SHORE_HF.1=5V_SHORE,.2=GND_SHORE; none on 12V_SHORE',
  capMismatch.length === 0 ? '4/4 exact' : capMismatch.join('; '),
  '5V_SHORE=' + JSON.stringify(actualNets['5V_SHORE'] || []));

// Exact all-pin -> net map for PCB components (catches NC/short errors)
let pinMapMismatches = [];
for (const des of EXPECTED_PCB_DESIGNATORS) {
  const expNets = {};
  for (const [net, members] of Object.entries(EXPECTED_PCB_NETS)) {
    for (const m of members) {
      const [d, p] = m.split('.');
      if (d === des) expNets[p] = net;
    }
  }
  const actual = actualPinNet[des] || {};
  const pins = new Set([...Object.keys(expNets), ...Object.keys(actual)]);
  for (const p of pins) {
    const e = expNets[p] || '';
    const a = actual[p] || '';
    if (e !== a) pinMapMismatches.push(des + '.' + p + ' expected=' + (e || 'NC') + ' actual=' + (a || 'NC'));
  }
}
addRow('All PCB component pins match expected net/NC map', pinMapMismatches.length === 0,
  '0 mismatches', String(pinMapMismatches.length) + ' mismatches', pinMapMismatches.join('; '));

// ESP socket exact pin maps
addRow('J_ESP_S_L exact 19-pin map (1=3V3_SHORE,5=JOY_VRY,6=JOY_VRX,7=BTN_ESTOP,9=BTN_DROP,10=BTN_HAUL,11=BTN_PAYOUT,14=GND_SHORE,19=ESP_SHORE_VIN, rest NC)',
  jsonEq(actualPinNet['J_ESP_S_L'], EXPECTED_ESP_L),
  JSON.stringify(EXPECTED_ESP_L), JSON.stringify(actualPinNet['J_ESP_S_L']));
addRow('J_ESP_S_R exact 19-pin map (1=GND_SHORE,3=BTS_EN,7=GND_SHORE,11=BTS_LPWM,12=BTS_RPWM, rest NC)',
  jsonEq(actualPinNet['J_ESP_S_R'], EXPECTED_ESP_R),
  JSON.stringify(EXPECTED_ESP_R), JSON.stringify(actualPinNet['J_ESP_S_R']));

// BTS control + joystick exact maps and strict non-negotiables
addRow('J_BTS_CTRL exact 2x4 map (1=RPWM,2=LPWM,3/4=EN,5/6=R_IS/L_IS NC,7=3V3_SHORE,8=GND_SHORE)',
  jsonEq(actualPinNet['J_BTS_CTRL'], EXPECTED_BTS_CTRL),
  JSON.stringify(EXPECTED_BTS_CTRL), JSON.stringify(actualPinNet['J_BTS_CTRL']));
addRow('J_BTS_CTRL.5/.6 NC, J_BTS_CTRL.7 strictly 3V3_SHORE, J_JOY.1=GND_SHORE, J_JOY.2 strictly 3V3_SHORE',
  !(actualPinNet['J_BTS_CTRL'] || {})['5'] && !(actualPinNet['J_BTS_CTRL'] || {})['6'] &&
  (actualPinNet['J_BTS_CTRL'] || {})['7'] === '3V3_SHORE' &&
  (actualPinNet['J_JOY'] || {})['1'] === 'GND_SHORE' &&
  (actualPinNet['J_JOY'] || {})['2'] === '3V3_SHORE',
  'BTS_CTRL.5=NC, .6=NC, .7=3V3_SHORE; JOY.1=GND_SHORE, JOY.2=3V3_SHORE',
  'BTS_CTRL.5=' + ((actualPinNet['J_BTS_CTRL'] || {})['5'] || 'NC') +
  ', .6=' + ((actualPinNet['J_BTS_CTRL'] || {})['6'] || 'NC') +
  ', .7=' + ((actualPinNet['J_BTS_CTRL'] || {})['7'] || 'NC') +
  '; JOY.1=' + ((actualPinNet['J_JOY'] || {})['1'] || 'NC') +
  ', JOY.2=' + ((actualPinNet['J_JOY'] || {})['2'] || 'NC'));
addRow('J_JOY exact 1x5 KY-023/EC-1260 map (1=GND_SHORE,2=3V3_SHORE,3=JOY_VRX,4=JOY_VRY,5=NC)',
  jsonEq(actualPinNet['J_JOY'], EXPECTED_JOY),
  JSON.stringify(EXPECTED_JOY), JSON.stringify(actualPinNet['J_JOY']));

// Strapping + flash pins untouched on ESP sockets
const strapping = [
  ['J_ESP_S_L', '13', 'IO12'], ['J_ESP_S_R', '10', 'IO5'], ['J_ESP_S_R', '14', 'IO0'],
  ['J_ESP_S_R', '15', 'IO2'], ['J_ESP_S_R', '16', 'IO15']
];
const flash = [
  ['J_ESP_S_L', '16', 'IO9/SD2'], ['J_ESP_S_L', '17', 'IO10/SD3'], ['J_ESP_S_L', '18', 'IO11/CMD'],
  ['J_ESP_S_R', '17', 'IO8/SD1'], ['J_ESP_S_R', '18', 'IO7/SD0'], ['J_ESP_S_R', '19', 'IO6/CLK']
];
const badStrapping = strapping.filter(([d, p]) => (actualPinNet[d] || {})[p]);
const badFlash = flash.filter(([d, p]) => (actualPinNet[d] || {})[p]);
addRow('Zero nets on ESP32 strapping pins (IO0,2,5,12,15)',
  badStrapping.length === 0, 'all NC',
  badStrapping.length ? JSON.stringify(badStrapping) : 'all NC');
addRow('Zero nets on ESP32 flash pins (IO6-11)',
  badFlash.length === 0, 'all NC',
  badFlash.length ? JSON.stringify(badFlash) : 'all NC');

// Switch circuits: each active-low switch + 100 nF debounce + 10k pull-up to 3V3_SHORE
const SWITCHES = [
  ['ESTOP', 'BTN_ESTOP'], ['DROP', 'BTN_DROP'], ['HAUL', 'BTN_HAUL'], ['PAYOUT', 'BTN_PAYOUT']
];
for (const [name, sig] of SWITCHES) {
  const j = 'J_SW_' + name, c = 'C_SW_' + name, r = 'R_PU_' + name;
  const ok =
    (actualPinNet[j] || {})['1'] === sig && (actualPinNet[j] || {})['2'] === 'GND_SHORE' &&
    (actualPinNet[c] || {})['1'] === sig && (actualPinNet[c] || {})['2'] === 'GND_SHORE' &&
    (actualPinNet[r] || {})['1'] === sig && (actualPinNet[r] || {})['2'] === '3V3_SHORE' &&
    (sourceProps[c] || {})['Name'] === '100nF 50V' &&
    (sourceProps[r] || {})['Name'] === '10k 1%';
  addRow('Switch ' + name + ' (' + sig + '): J_SW 1=sig/2=GND, C_SW 100nF sig/GND, R_PU 10k sig->3V3_SHORE',
    ok,
    j + '.1=' + sig + ',.2=GND_SHORE; ' + c + '.1=' + sig + ',.2=GND_SHORE; ' +
    r + '.1=' + sig + ',.2=3V3_SHORE; C=100nF 50V; R=10k 1%',
    'J=' + JSON.stringify(actualPinNet[j]) + '; C=' + JSON.stringify(actualPinNet[c]) +
    ' (' + (sourceProps[c] || {})['Name'] + '); R=' + JSON.stringify(actualPinNet[r]) +
    ' (' + (sourceProps[r] || {})['Name'] + ')');
}

// ESP_SHORE_VIN isolation path
const usbIsoOk = jsonEq([...(actualNets['ESP_SHORE_VIN'] || [])].sort(),
    ['J_ESP_S_L.19', 'JP_USB_SHORE.2'].sort()) &&
  (actualPinNet['J_ESP_S_L'] || {})['19'] === 'ESP_SHORE_VIN' &&
  (actualPinNet['JP_USB_SHORE'] || {})['2'] === 'ESP_SHORE_VIN' &&
  (actualPinNet['JP_USB_SHORE'] || {})['1'] === '5V_SHORE' &&
  (actualPinNet['J_ESP_S_L'] || {})['19'] !== '5V_SHORE';
addRow('ESP_SHORE_VIN reaches 5V_SHORE only via JP_USB_SHORE (pin1=5V_SHORE, pin2=ESP_SHORE_VIN; ESP pin19 not 5V)',
  usbIsoOk, 'JP_USB_SHORE bridges 5V_SHORE -> ESP_SHORE_VIN; no direct 5V on ESP pin19',
  'ESP_SHORE_VIN pins=' + JSON.stringify(actualNets['ESP_SHORE_VIN'] || []) +
  '; ESP19=' + ((actualPinNet['J_ESP_S_L'] || {})['19'] || 'NC'));

// Single ground / no foreign ground nets
const allActualNetNames = Object.keys(actualNets).sort();
const groundNets = allActualNetNames.filter((n) => /GND/i.test(n));
addRow('Single carrier ground GND_SHORE (no GND_BOAT/GND/PGND/etc)',
  jsonEq(groundNets, ['GND_SHORE']),
  "['GND_SHORE']", JSON.stringify(groundNets));
addRow('No unexpected PCB nets (exact 14-net set)',
  jsonEq(allActualNetNames, Object.keys(EXPECTED_PCB_NETS).sort()),
  JSON.stringify(Object.keys(EXPECTED_PCB_NETS).sort()), JSON.stringify(allActualNetNames));

// Board isolation: no Boat net names in Board 2 schematic or PCB netlist
const boatNameHits = [...new Set([
  ...Object.keys(labelCounts).filter((n) => /BOAT|VBAT/.test(n)),
  ...allActualNetNames.filter((n) => /BOAT|VBAT/.test(n))
])];
addRow('Board 2 isolated: zero Board 1 (BOAT/VBAT) net names on schematic or PCB netlist',
  boatNameHits.length === 0, '0 hits', JSON.stringify(boatNameHits));

// Off-board DNP / Exclude from PCB properties
const offboardPropErrors = [];
for (const des of OFFBOARD) {
  const p = sourceProps[des] || {};
  if (p['DNP'] !== 'yes') offboardPropErrors.push(des + ': DNP=' + p['DNP']);
  if (p['Convert to PCB'] !== 'no') offboardPropErrors.push(des + ': Convert to PCB=' + p['Convert to PCB']);
  if (p['Add into BOM'] !== 'yes') offboardPropErrors.push(des + ': Add into BOM=' + p['Add into BOM']);
}
addRow('Off-board M_WINCH_OFF + J_BTS_MTR_OFF proxy have DNP=yes, Convert to PCB=no, Add into BOM=yes',
  offboardPropErrors.length === 0, 'DNP=yes, Convert to PCB=no, Add into BOM=yes',
  offboardPropErrors.length === 0 ? 'OK' : offboardPropErrors.join('; '));
const leakedOffboard = OFFBOARD.filter((d) => actualPcbDesignators.includes(d));
addRow('M_WINCH_OFF + J_BTS_MTR_OFF are excluded from PCB JLCEDA netlist',
  leakedOffboard.length === 0,
  'both absent from PCB netlist',
  leakedOffboard.length ? 'present (BAD): ' + leakedOffboard.join(', ') : 'both absent');

// Off-board zone dashed rectangle + label
addRow('Off-board winch zone is a dashed rectangle enclosing M_WINCH_OFF + J_BTS_MTR_OFF',
  !!zoneRect, 'dashed (lineType=1) box around both off-board items',
  zoneRect ? ('rect ' + zoneRect.topLeftX + ',' + zoneRect.topLeftY + ' ' + zoneRect.width + 'x' + zoneRect.height + ' lineType=' + zoneRect.lineType) : 'not found');
addRow('Off-board winch zone label exact text present',
  textContents.includes('OFF-BOARD WINCH MOTOR HARNESS (DNP / Exclude from PCB)'),
  'OFF-BOARD WINCH MOTOR HARNESS (DNP / Exclude from PCB)',
  'present=' + textContents.includes('OFF-BOARD WINCH MOTOR HARNESS (DNP / Exclude from PCB)'));
addRow('Off-board winch zone DNP/Exclude + BTS motor-harness/proxy notes present',
  textContents.some((t) => /DNP=yes, Convert to PCB=no/.test(t)) &&
  textContents.some((t) => /M_WINCH_OFF: 12 V winch motor leads/.test(t)) &&
  textContents.some((t) => /J_BTS_MTR_OFF: paired off-board M\+\/M- proxy/.test(t)),
  'DNP/exclude + off-board motor + paired proxy notes', 'checked');
addRow('LM2596 module dashed box + label present',
  rectList.some((r) => r.lineType === 1 && r.topLeftX === 600 && r.width === 250) &&
  textContents.some((t) => /LM2596 5V BUCK MODULE/.test(t)),
  'dashed box + LM2596 label', 'checked');

// Schematic net label inventory (all 31 components incl. off-board)
const labelMismatch = [];
for (const net of Object.keys(EXPECTED_LABEL_COUNTS)) {
  if ((labelCounts[net] || 0) !== EXPECTED_LABEL_COUNTS[net]) {
    labelMismatch.push(net + ': expected ' + EXPECTED_LABEL_COUNTS[net] + ' got ' + (labelCounts[net] || 0));
  }
}
const expectedLabelTotal = Object.values(EXPECTED_LABEL_COUNTS).reduce((a, b) => a + b, 0);
addRow('Schematic net-label inventory matches all ' + expectedLabelTotal + ' pin labels (incl. off-board M_WINCH_OFF + J_BTS_MTR_OFF)',
  labelMismatch.length === 0, JSON.stringify(EXPECTED_LABEL_COUNTS),
  JSON.stringify(labelCounts), labelMismatch.join('; '));

// Expected component values/content sanity
const expectedValues = {
  C_BTS_BULK: '1000uF 25V', C_BTS_HF: '100nF 50V',
  C_SHORE_BULK: '1000uF 25V', C_SHORE_HF: '100nF 50V',
  C_SW_ESTOP: '100nF 50V', C_SW_DROP: '100nF 50V', C_SW_HAUL: '100nF 50V', C_SW_PAYOUT: '100nF 50V',
  R_PU_ESTOP: '10k 1%', R_PU_DROP: '10k 1%', R_PU_HAUL: '10k 1%', R_PU_PAYOUT: '10k 1%',
  JP_USB_SHORE: '5V_SHORE / ESP_SHORE_VIN',
  J_BTS_MTR_OFF: 'BTS7960 M+/M- PROXY 2P'
};
const valErrors = Object.entries(expectedValues).filter(([d, v]) => (sourceProps[d] || {})['Name'] !== v)
  .map(([d, v]) => d + ': expected ' + v + ' got ' + (sourceProps[d] || {})['Name']);
addRow('Key component values present (1000uF 25V bulk, 100nF HF, 10k pull-ups, jumper)',
  valErrors.length === 0, JSON.stringify(expectedValues), valErrors.length ? valErrors.join('; ') : 'all match');

// Locked LCSC parts verification
const expectedLcsc = {
  M_WINCH_OFF: 'C474952', J_BTS_MTR_OFF: 'C474952', J_SHORE_12V: 'C474952', J_BTS_PWR: 'C474952',
  J_BUCK_S_IN: 'C474952', J_BUCK_S_OUT: 'C474952',
  J_SW_ESTOP: 'C492401', J_SW_DROP: 'C492401', J_SW_HAUL: 'C492401', J_SW_PAYOUT: 'C492401',
  TP_12V_S: 'C9900015875', TP_5V_S: 'C9900015875', TP_3V3_S: 'C9900015875', TP_GND_S: 'C9900015875',
  JP_USB_SHORE: 'C492401', J_JOY: 'C492404', J_BTS_CTRL: 'C58363',
  J_ESP_S_L: 'C19268712', J_ESP_S_R: 'C19268712',
  C_BTS_BULK: 'C407888', C_SHORE_BULK: 'C407888',
  C_BTS_HF: 'C14663', C_SHORE_HF: 'C14663',
  C_SW_ESTOP: 'C14663', C_SW_DROP: 'C14663', C_SW_HAUL: 'C14663', C_SW_PAYOUT: 'C14663',
  R_PU_ESTOP: 'C98220', R_PU_DROP: 'C98220', R_PU_HAUL: 'C98220', R_PU_PAYOUT: 'C98220'
};
const lcscErrors = Object.entries(expectedLcsc)
  .filter(([d, c]) => (sourceProps[d] || {})['Supplier Part'] !== c)
  .map(([d, c]) => d + ': expected ' + c + ' got ' + (sourceProps[d] || {})['Supplier Part']);
const expectedLcscCount = Object.keys(expectedLcsc).length;
addRow('All locked LCSC Supplier Part IDs match (J_BTS_CTRL=C58363, J_JOY=C492404, bulk=C407888, 10k=C98220)',
  lcscErrors.length === 0, expectedLcscCount + '/' + expectedLcscCount + ' locked LCSC parts',
  lcscErrors.length === 0 ? expectedLcscCount + '/' + expectedLcscCount + ' match' : lcscErrors.join('; '));

// ---------- Export schematic PNG ----------
const exportResults = {};
const pngFile = await eda.sch_ManufactureData.getPngFile('ShoreLasso_Board_Shore_Carrier_Schematic', { width: 3200 });
if (!pngFile) throw new Error('getPngFile returned empty');
const pngPath = EXPORT_DIR + '/Board_Shore_Carrier_Schematic.png';
const pngSaved = await eda.sys_FileSystem.saveFileToFileSystem(pngPath, pngFile);
exportResults.png = { path: pngPath, saved: pngSaved, fileName: pngFile.name, size: pngFile.size };

// ---------- Export schematic PDF ----------
let pdfFile = null;
let pdfError = null;
try {
  pdfFile = await eda.sch_ManufactureData.getExportDocumentFile(
    'ShoreLasso_Board_Shore_Carrier_Schematic', 'PDF',
    { theme: 'Default', exportWithinFrameOnly: false }, 'Current Schematic Page'
  );
} catch (e) {
  pdfError = String(e);
}
if (!pdfFile) {
  try {
    pdfFile = await eda.sch_ManufactureData.getExportDocumentFile(
      'ShoreLasso_Board_Shore_Carrier_Schematic', 'PDF', undefined, 'Current Schematic Page'
    );
  } catch (e) {
    pdfError = (pdfError ? pdfError + ' | ' : '') + String(e);
  }
}
let pdfSaved = false;
if (pdfFile) {
  const pdfPath = EXPORT_DIR + '/Board_Shore_Carrier_Schematic.pdf';
  pdfSaved = await eda.sys_FileSystem.saveFileToFileSystem(pdfPath, pdfFile);
  exportResults.pdf = { path: pdfPath, saved: pdfSaved, fileName: pdfFile.name, size: pdfFile.size, error: pdfError };
} else {
  exportResults.pdf = { saved: false, error: pdfError };
}

// ---------- Export netlist (Protel2 .net + JLCEDA JSON) ----------
const netFile = await eda.sch_ManufactureData.getNetlistFile('ShoreLasso_Board_Shore_Carrier_Netlist', 'Protel2');
if (!netFile) throw new Error('getNetlistFile(Protel2) returned empty');
const netPath = EXPORT_DIR + '/Board_Shore_Carrier_Netlist.net';
const netSaved = await eda.sys_FileSystem.saveFileToFileSystem(netPath, netFile);
exportResults.netlist = { path: netPath, saved: netSaved, fileName: netFile.name, size: netFile.size };

const jlcPath = EXPORT_DIR + '/Board_Shore_Carrier_Netlist_JLCEDA.json';
const jlcBlob = new Blob([jlcText], { type: 'application/json' });
const jlcSaved = await eda.sys_FileSystem.saveFileToFileSystem(jlcPath, jlcBlob);
exportResults.netlistJlc = { path: jlcPath, saved: jlcSaved, size: jlcText.length };

// ---------- Export CSV BOM with DNP / Exclude from PCB marks ----------
const bomFile = await eda.sch_ManufactureData.getBomFile('ShoreLasso_Board_Shore_Carrier_BOM', 'csv');
if (!bomFile) throw new Error('getBomFile returned empty');
const bomText = await bomFile.text();
const rawLines = bomText.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.length > 0);
if (rawLines.length < 2) throw new Error('BOM CSV unexpectedly empty');
const rawHeader = rawLines[0].split('\t');
const desIdx = rawHeader.indexOf('Designator');
if (desIdx < 0) throw new Error('BOM missing Designator column: ' + rawHeader.join(','));
const newHeader = [...rawHeader, 'DNP', 'Exclude from PCB'];
function csvCell(v) {
  const s = String(v == null ? '' : v);
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
const bomRowsOut = [newHeader.map(csvCell).join(',')];
const bomDnpMarked = {};
const bomExcludedMarked = {};
for (let i = 1; i < rawLines.length; i++) {
  const cols = rawLines[i].split('\t');
  while (cols.length < rawHeader.length) cols.push('');
  const desList = (cols[desIdx] || '').split(',').map((s) => s.trim()).filter(Boolean);
  let anyDnp = false, allDnp = desList.length > 0, anyExcl = false, allExcl = desList.length > 0;
  for (const d of desList) {
    const p = sourceProps[d] || {};
    const isDnp = p['DNP'] === 'yes';
    const isExcl = p['Convert to PCB'] === 'no';
    if (isDnp) { anyDnp = true; bomDnpMarked[d] = true; } else { allDnp = false; }
    if (isExcl) { anyExcl = true; bomExcludedMarked[d] = true; } else { allExcl = false; }
  }
  const dnpCell = allDnp ? 'YES' : (anyDnp ? 'MIXED' : 'NO');
  const exclCell = allExcl ? 'YES' : (anyExcl ? 'MIXED' : 'NO');
  const outCols = [...cols, dnpCell, exclCell];
  bomRowsOut.push(outCols.map(csvCell).join(','));
}
const bomCsv = bomRowsOut.join('\r\n') + '\r\n';
const bomPath = EXPORT_DIR + '/Board_Shore_Carrier_BOM.csv';
const bomBlob = new Blob([bomCsv], { type: 'text/csv;charset=utf-8' });
const bomSaved = await eda.sys_FileSystem.saveFileToFileSystem(bomPath, bomBlob);
exportResults.bom = { path: bomPath, saved: bomSaved, size: bomCsv.length, rows: rawLines.length - 1 };

// Verify BOM DNP marks cover M_WINCH_OFF + J_BTS_MTR_OFF and exclude marks
const missingDnpMarks = DNP_ALL.filter((d) => !bomDnpMarked[d]);
const missingExclMarks = OFFBOARD.filter((d) => !bomExcludedMarked[d]);
addRow('CSV BOM has DNP + Exclude from PCB columns; marks M_WINCH_OFF + J_BTS_MTR_OFF DNP=YES and Exclude=YES',
  missingDnpMarks.length === 0 && missingExclMarks.length === 0 &&
  newHeader.includes('DNP') && newHeader.includes('Exclude from PCB') && !!exportResults.bom.saved,
  'M_WINCH_OFF + J_BTS_MTR_OFF: DNP=YES, Exclude=YES',
  'marked DNP=' + Object.keys(bomDnpMarked).sort().join(',') +
  '; Exclude=' + Object.keys(bomExcludedMarked).sort().join(','),
  'missingDNP=' + JSON.stringify(missingDnpMarks) + ' missingExcl=' + JSON.stringify(missingExclMarks));

// Export results gate
addRow('Exports saved: PNG, PDF, Netlist, Netlist_JLCEDA, CSV BOM',
  exportResults.png && exportResults.png.saved &&
  exportResults.pdf && exportResults.pdf.saved &&
  exportResults.netlist && exportResults.netlist.saved &&
  exportResults.netlistJlc && exportResults.netlistJlc.saved &&
  exportResults.bom && exportResults.bom.saved,
  'all saved=true',
  JSON.stringify({
    png: exportResults.png && exportResults.png.saved,
    pdf: exportResults.pdf && exportResults.pdf.saved,
    netlist: exportResults.netlist && exportResults.netlist.saved,
    netlistJlc: exportResults.netlistJlc && exportResults.netlistJlc.saved,
    bom: exportResults.bom && exportResults.bom.saved
  }));

const overall = auditRows.every((r) => r.status === 'PASS') ? 'PASS' : 'FAIL';
const audit = {
  board: TARGET_BOARD,
  projectId,
  schematicName,
  schematicUuid,
  pageName,
  pageUuid,
  pcbName,
  pcbUuid,
  boardCount: boards.length,
  boardNames,
  erc: {
    errorCount: drcErrors.length,
    warningCount: drcWarnings.length,
    errors: drcErrors,
    warnings: drcWarnings
  },
  overall,
  rows: auditRows,
  exports: exportResults
};

// Save audit JSON snapshot (best-effort)
try {
  const auditPath = EXPORT_DIR + '/Board_Shore_Carrier_Audit.json';
  const auditBlob = new Blob([JSON.stringify(audit, null, 2)], { type: 'application/json' });
  await eda.sys_FileSystem.saveFileToFileSystem(auditPath, auditBlob);
  audit.auditJsonPath = auditPath;
} catch (_) { /* ignore if directory API not available */ }

return audit;
