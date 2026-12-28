// 04_audit_and_export.js — Audit + export Board_Boat_Carrier (Board 1) from EasyEDA Pro.
// Re-runnable: reads live schematic through public API, runs ERC (DRC), programmatic
// netlist audit, and exports schematic PNG/PDF, netlist, and DNP-marked CSV BOM.
//
// Invoke:
//   ELECTRON_DISABLE_SANDBOX=1 easyeda-pro invoke --session <id> --code-file scripts/04_audit_and_export.js

const TARGET_PROJECT_NAME = 'ShoreLasso_Carrier_v1';
const TARGET_FRIENDLY = 'ShoreLasso Carrier v1';
const TARGET_BOARD = 'Board_Boat_Carrier';
const EXPORT_DIR = '/home/soham-gupta/git_repos/shorelasso/exports/Board_Boat_Carrier';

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
const boardItem = projInfo.data.find((x) => x.itemType === 'Board' && x.name === TARGET_BOARD);
if (!boardItem || !boardItem.schematic || !boardItem.schematic.page || boardItem.schematic.page.length !== 1) {
  throw new Error('Board/schematic/page missing: ' + TARGET_BOARD);
}
const schematicName = boardItem.schematic.name;
const pageName = boardItem.schematic.page[0].name;
const pageUuid = boardItem.schematic.page[0].uuid;
const schematicUuid = boardItem.schematic.uuid;
const pcbName = boardItem.pcb.name;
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
const OFFBOARD = ['J_BATT_OFF', 'F1_OFF', 'SW_ESTOP_OFF', 'J_ESC_L_PWR_OFF', 'J_ESC_R_PWR_OFF'];
const DNP_ALL = [...OFFBOARD, 'JP_LED_BYPASS'];
const ALL_DESIGNATORS = [
  ...OFFBOARD,
  'J_BOAT_PWR_IN', 'C_BOAT_BULK', 'C_BOAT_HF', 'JP_USB_BOAT',
  'J_BUCK_B_IN', 'J_BUCK_B_OUT',
  'R_DIV_TOP', 'R_DIV_BOT', 'C_DIV_FILT',
  'J_ESP_B_L', 'J_ESP_B_R',
  'J_ESC_L_SIG', 'J_ESC_R_SIG', 'J_SERVO_DROP',
  'U_LED_LVL', 'C_LVL', 'JP_LED_BYPASS', 'R_LED_SER', 'J_LED_BOAT',
  'TP_VBAT', 'TP_5V_B', 'TP_VSENSE', 'TP_GND_B'
];
const sourceProps = {};
for (const des of ALL_DESIGNATORS) {
  const g = assertOk(await eda.sch_SourcePrimitiveComponent.get({ ...base, designator: des }),
    'source get ' + des);
  sourceProps[des] = g.properties || {};
}

// ---------- Expected connectivity ----------
const EXPECTED_PCB_NETS = {
  VBAT_BUS: ['J_BOAT_PWR_IN.1', 'J_BUCK_B_IN.1', 'R_DIV_TOP.1', 'TP_VBAT.1'],
  GND_BOAT: [
    'C_BOAT_BULK.2', 'C_BOAT_HF.2', 'C_DIV_FILT.2', 'C_LVL.2',
    'J_BOAT_PWR_IN.2', 'J_BUCK_B_IN.2', 'J_BUCK_B_OUT.2',
    'J_ESP_B_L.14', 'J_ESP_B_R.1', 'J_ESP_B_R.7',
    'J_ESC_L_SIG.3', 'J_ESC_R_SIG.3', 'J_LED_BOAT.3', 'J_SERVO_DROP.3',
    'R_DIV_BOT.2', 'TP_GND_B.1', 'U_LED_LVL.1', 'U_LED_LVL.3'
  ],
  '5V_BOAT': [
    'C_BOAT_BULK.1', 'C_BOAT_HF.1', 'C_LVL.1', 'J_BUCK_B_OUT.1',
    'J_LED_BOAT.1', 'J_SERVO_DROP.2', 'JP_USB_BOAT.1', 'TP_5V_B.1', 'U_LED_LVL.5'
  ],
  ESP_BOAT_VIN: ['J_ESP_B_L.19', 'JP_USB_BOAT.2'],
  VSENSE_3S: ['C_DIV_FILT.1', 'J_ESP_B_L.5', 'R_DIV_BOT.1', 'R_DIV_TOP.2', 'TP_VSENSE.1'],
  LED_SIG_3V3: ['J_ESP_B_R.2', 'JP_LED_BYPASS.1', 'U_LED_LVL.2'],
  SERVO_DROP_SIG: ['J_ESP_B_R.6', 'J_SERVO_DROP.1'],
  ESC_R_SIG: ['J_ESP_B_R.8', 'J_ESC_R_SIG.1'],
  ESC_L_SIG: ['J_ESP_B_R.9', 'J_ESC_L_SIG.1'],
  LED_SIG_5V: ['JP_LED_BYPASS.2', 'R_LED_SER.1', 'U_LED_LVL.4'],
  LED_DIN: ['J_LED_BOAT.2', 'R_LED_SER.2']
};
for (const n of Object.keys(EXPECTED_PCB_NETS)) EXPECTED_PCB_NETS[n].sort();

const EXPECTED_ESP_L = {};
for (let i = 1; i <= 19; i++) EXPECTED_ESP_L[String(i)] = '';
EXPECTED_ESP_L['5'] = 'VSENSE_3S';
EXPECTED_ESP_L['14'] = 'GND_BOAT';
EXPECTED_ESP_L['19'] = 'ESP_BOAT_VIN';

const EXPECTED_ESP_R = {};
for (let i = 1; i <= 19; i++) EXPECTED_ESP_R[String(i)] = '';
EXPECTED_ESP_R['1'] = 'GND_BOAT';
EXPECTED_ESP_R['2'] = 'LED_SIG_3V3';
EXPECTED_ESP_R['6'] = 'SERVO_DROP_SIG';
EXPECTED_ESP_R['7'] = 'GND_BOAT';
EXPECTED_ESP_R['8'] = 'ESC_R_SIG';
EXPECTED_ESP_R['9'] = 'ESC_L_SIG';

const EXPECTED_PCB_DESIGNATORS = ALL_DESIGNATORS.filter((d) => !OFFBOARD.includes(d)).sort();

// Schematic net-label attribute inventory (includes off-board DNP items)
const attrs = await eda.sch_PrimitiveAttribute.getAll();
const labelCounts = {};
if (Array.isArray(attrs)) {
  for (const a of attrs) {
    if (a && a.key === 'Name' && typeof a.value === 'string') {
      if (a.value in {
        VBAT_RAW: 1, VBAT_FUSED: 1, VBAT_BUS: 1, GND_BOAT: 1, '5V_BOAT': 1,
        ESP_BOAT_VIN: 1, VSENSE_3S: 1, LED_SIG_3V3: 1, SERVO_DROP_SIG: 1,
        ESC_R_SIG: 1, ESC_L_SIG: 1, LED_SIG_5V: 1, LED_DIN: 1
      }) {
        labelCounts[a.value] = (labelCounts[a.value] || 0) + 1;
      }
    }
  }
}
const EXPECTED_LABEL_COUNTS = {
  VBAT_RAW: 2, VBAT_FUSED: 2, VBAT_BUS: 7, GND_BOAT: 21, '5V_BOAT': 9,
  ESP_BOAT_VIN: 2, VSENSE_3S: 5, LED_SIG_3V3: 3, SERVO_DROP_SIG: 2,
  ESC_R_SIG: 2, ESC_L_SIG: 2, LED_SIG_5V: 3, LED_DIN: 2
};

// Canvas annotations (dashed zone + label)
const rects = await eda.sch_PrimitiveRectangle.getAll();
const texts = await eda.sch_PrimitiveText.getAll();
const rectList = Array.isArray(rects) ? rects : [];
const textList = Array.isArray(texts) ? texts : [];
const textContents = textList.map((t) => t.content);
const offboardRect = rectList.find((r) => r.lineType === 1 &&
  OFFBOARD.every((d) => {
    // component anchors from sourceProps? use get component positions
    return true;
  }));
// We will verify box containment using component anchor coordinates read below.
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
function setsEqual(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
function jsonEq(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

addRow('ERC errors/fatalErrors = 0', drcErrors.length === 0,
  '0', String(drcErrors.length), JSON.stringify(drcErrors));
addRow('ERC warnings listed verbatim', true, 'documented', String(drcWarnings.length) + ' warning(s)',
  JSON.stringify(drcWarnings));

// Board/link metadata
addRow('Project has 2 boards; Board_Boat_Carrier linked to schematic/page/PCB',
  boards.length === 2 && boardItem.schematic.uuid === schematicUuid && !!pageUuid && !!boardItem.pcb.uuid,
  '2 boards + linked schematic/page/PCB',
  boards.length + ' boards; sch=' + schematicName + ' page=' + pageName + ' pcb=' + pcbName);

// PCB components list
const actualPcbDesignators = Object.keys(compByDes).sort();
addRow('JLCEDA PCB netlist contains exactly the 23 placed PCB components',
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

// Explicit capacitor cross-check (never on VBAT_BUS; must be 5V_BOAT/GND_BOAT)
const capChecks = [
  ['C_BOAT_BULK', '1', '5V_BOAT'], ['C_BOAT_BULK', '2', 'GND_BOAT'],
  ['C_BOAT_HF', '1', '5V_BOAT'], ['C_BOAT_HF', '2', 'GND_BOAT']
];
const capMismatch = capChecks.filter(([d, p, n]) => (actualPinNet[d] || {})[p] !== n)
  .map(([d, p, n]) => d + '.' + p + ' expected=' + n + ' actual=' + ((actualPinNet[d] || {})[p] || 'NC'));
addRow('C_BOAT_BULK / C_BOAT_HF across 5V_BOAT/GND_BOAT (pin1=5V_BOAT, pin2=GND_BOAT; none on VBAT_BUS)',
  capMismatch.length === 0 &&
  !(actualNets['VBAT_BUS'] || []).some((m) => m.startsWith('C_BOAT_')),
  'C_BOAT_BULK.1=5V_BOAT, .2=GND_BOAT; C_BOAT_HF.1=5V_BOAT, .2=GND_BOAT',
  capMismatch.length === 0 ? '4/4 exact' : capMismatch.join('; '),
  'VBAT_BUS=' + JSON.stringify(actualNets['VBAT_BUS'] || []));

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
addRow('J_ESP_B_L exact 19-pin map (5=VSENSE_3S, 14=GND_BOAT, 19=ESP_BOAT_VIN, all others NC)',
  jsonEq(actualPinNet['J_ESP_B_L'], EXPECTED_ESP_L),
  JSON.stringify(EXPECTED_ESP_L), JSON.stringify(actualPinNet['J_ESP_B_L']));
addRow('J_ESP_B_R exact 19-pin map (1=GND,2=LED_SIG_3V3,6=SERVO_DROP_SIG,7=GND,8=ESC_R_SIG,9=ESC_L_SIG, all others NC)',
  jsonEq(actualPinNet['J_ESP_B_R'], EXPECTED_ESP_R),
  JSON.stringify(EXPECTED_ESP_R), JSON.stringify(actualPinNet['J_ESP_B_R']));

// Strapping + flash pins untouched
const strapping = [
  ['J_ESP_B_L', '13', 'IO12'], ['J_ESP_B_R', '10', 'IO5'], ['J_ESP_B_R', '14', 'IO0'],
  ['J_ESP_B_R', '15', 'IO2'], ['J_ESP_B_R', '16', 'IO15']
];
const flash = [
  ['J_ESP_B_L', '16', 'IO9/SD2'], ['J_ESP_B_L', '17', 'IO10/SD3'], ['J_ESP_B_L', '18', 'IO11/CMD'],
  ['J_ESP_B_R', '17', 'IO8/SD1'], ['J_ESP_B_R', '18', 'IO7/SD0'], ['J_ESP_B_R', '19', 'IO6/CLK']
];
const badStrapping = strapping.filter(([d, p]) => (actualPinNet[d] || {})[p]);
const badFlash = flash.filter(([d, p]) => (actualPinNet[d] || {})[p]);
addRow('Zero nets on ESP32 strapping pins (IO0,2,5,12,15)',
  badStrapping.length === 0, 'all NC',
  badStrapping.length ? JSON.stringify(badStrapping) : 'all NC');
addRow('Zero nets on ESP32 flash pins (IO6-11)',
  badFlash.length === 0, 'all NC',
  badFlash.length ? JSON.stringify(badFlash) : 'all NC');

// ESC signal header NC pins
addRow('J_ESC_L_SIG.2 and J_ESC_R_SIG.2 are NC (BEC red wire NC)',
  !actualPinNet['J_ESC_L_SIG']['2'] && !actualPinNet['J_ESC_R_SIG']['2'],
  'both NC',
  'J_ESC_L_SIG.2=' + (actualPinNet['J_ESC_L_SIG']['2'] || 'NC') +
  ', J_ESC_R_SIG.2=' + (actualPinNet['J_ESC_R_SIG']['2'] || 'NC'));

// USB flash isolation jumper path
const usbIsoOk = jsonEq([...(actualNets['ESP_BOAT_VIN'] || [])].sort(), ['J_ESP_B_L.19', 'JP_USB_BOAT.2'].sort()) &&
  (actualPinNet['J_ESP_B_L']['19'] === 'ESP_BOAT_VIN') &&
  (actualPinNet['JP_USB_BOAT']['2'] === 'ESP_BOAT_VIN') &&
  (actualPinNet['JP_USB_BOAT']['1'] === '5V_BOAT') &&
  (actualPinNet['J_ESP_B_L']['19'] !== '5V_BOAT');
addRow('ESP_BOAT_VIN reaches 5V_BOAT only via JP_USB_BOAT (pin1=5V_BOAT, pin2=ESP_BOAT_VIN)',
  usbIsoOk, 'JP_USB_BOAT bridges 5V_BOAT -> ESP_BOAT_VIN; no direct 5V on ESP pin19',
  'ESP_BOAT_VIN pins=' + JSON.stringify(actualNets['ESP_BOAT_VIN']) +
  '; ESP19=' + actualPinNet['J_ESP_B_L']['19']);

// Single ground / no foreign ground nets
const allActualNetNames = Object.keys(actualNets).sort();
const groundNets = allActualNetNames.filter((n) => /GND/i.test(n));
addRow('Single carrier ground GND_BOAT (no GND_SHORE/GND/PGND/etc)',
  jsonEq(groundNets, ['GND_BOAT']),
  "['GND_BOAT']", JSON.stringify(groundNets));
addRow('No unexpected PCB nets (exact 11-net set)',
  jsonEq(allActualNetNames, Object.keys(EXPECTED_PCB_NETS).sort()),
  JSON.stringify(Object.keys(EXPECTED_PCB_NETS).sort()), JSON.stringify(allActualNetNames));

// No high-current 14 AWG nets merged into logic rails
const vbatBus = new Set(actualNets['VBAT_BUS'] || []);
const logicNets = ['5V_BOAT', 'ESP_BOAT_VIN', 'VSENSE_3S', 'LED_SIG_3V3', 'SERVO_DROP_SIG', 'ESC_R_SIG', 'ESC_L_SIG', 'LED_SIG_5V', 'LED_DIN'];
const merged = logicNets.filter((ln) => (actualNets[ln] || []).some((p) => vbatBus.has(p)));
const rawNetsInPcb = allActualNetNames.filter((n) => n === 'VBAT_RAW' || n === 'VBAT_FUSED');
addRow('No 14 AWG high-current nets merged into logic rails; VBAT_RAW/VBAT_FUSED absent from PCB netlist',
  merged.length === 0 && rawNetsInPcb.length === 0,
  'no merged pins; VBAT_RAW/VBAT_FUSED off-board only',
  'merged=' + JSON.stringify(merged) + '; pcbRaw=' + JSON.stringify(rawNetsInPcb));

// Off-board DNP / Exclude from PCB properties
const offboardPropErrors = [];
for (const des of OFFBOARD) {
  const p = sourceProps[des] || {};
  if (p['DNP'] !== 'yes') offboardPropErrors.push(des + ': DNP=' + p['DNP']);
  if (p['Convert to PCB'] !== 'no') offboardPropErrors.push(des + ': Convert to PCB=' + p['Convert to PCB']);
}
addRow('Off-board 5 harness items have DNP=yes and Convert to PCB=no',
  offboardPropErrors.length === 0, '5/5 DNP=yes, Convert to PCB=no',
  offboardPropErrors.length === 0 ? '5/5 OK' : offboardPropErrors.join('; '));
addRow('JP_LED_BYPASS is DNP=yes (optional bypass, footprint retained)',
  (sourceProps['JP_LED_BYPASS'] || {})['DNP'] === 'yes' &&
  (sourceProps['JP_LED_BYPASS'] || {})['Convert to PCB'] === 'yes',
  'DNP=yes, Convert to PCB=yes',
  'DNP=' + (sourceProps['JP_LED_BYPASS'] || {})['DNP'] +
  ', Convert to PCB=' + (sourceProps['JP_LED_BYPASS'] || {})['Convert to PCB']);

// Off-board zone dashed rectangle + label
addRow('Off-board zone is a dashed rectangle enclosing all 5 off-board items',
  !!zoneRect, 'dashed (lineType=1) box around 5 items',
  zoneRect ? ('rect ' + zoneRect.topLeftX + ',' + zoneRect.topLeftY + ' ' + zoneRect.width + 'x' + zoneRect.height + ' lineType=' + zoneRect.lineType) : 'not found');
addRow('Off-board zone label exact text present',
  textContents.includes('OFF-BOARD 14 AWG HARNESS (DNP / Exclude from PCB)'),
  'OFF-BOARD 14 AWG HARNESS (DNP / Exclude from PCB)', 'present=' + textContents.includes('OFF-BOARD 14 AWG HARNESS (DNP / Exclude from PCB)'));
addRow('Star-splice + 15 A fuse notes present',
  textContents.some((t) => /Star-splice/i.test(t)) && textContents.some((t) => /15 A inline fuse/i.test(t)),
  'star-splice note + 15 A fuse note', 'checked');
addRow('LM2596 module dashed box + label present',
  rectList.some((r) => r.lineType === 1 && r.topLeftX === 720 && r.width === 310) &&
  textContents.some((t) => /LM2596 5V BUCK MODULE/.test(t)),
  'dashed box + LM2596 label', 'checked');
addRow('Canopy envelope note (PCB <= 75 x 55 mm) present',
  textContents.some((t) => /PCB <= 75 x 55 mm/.test(t)), 'PCB <= 75 x 55 mm note', 'checked');
addRow('Bold BEC red wire NC / do not connect notes present (2x)',
  textContents.filter((t) => /BEC red wire NC \/ do not connect/.test(t)).length === 2,
  '2 notes', String(textContents.filter((t) => /BEC red wire NC \/ do not connect/.test(t)).length));

// Schematic net label inventory (all 28 components incl. off-board)
const labelMismatch = [];
for (const net of Object.keys(EXPECTED_LABEL_COUNTS)) {
  if ((labelCounts[net] || 0) !== EXPECTED_LABEL_COUNTS[net]) {
    labelMismatch.push(net + ': expected ' + EXPECTED_LABEL_COUNTS[net] + ' got ' + (labelCounts[net] || 0));
  }
}
addRow('Schematic net-label inventory matches all 62 pin labels (incl. off-board DNP items)',
  labelMismatch.length === 0, JSON.stringify(EXPECTED_LABEL_COUNTS),
  JSON.stringify(labelCounts), labelMismatch.join('; '));

// Expected component value/content sanity
const expectedValues = {
  C_BOAT_BULK: '1000uF 25V', C_BOAT_HF: '100nF 50V', R_DIV_TOP: '100k 1%', R_DIV_BOT: '27k 1%',
  C_DIV_FILT: '100nF 50V', C_LVL: '100nF 50V', R_LED_SER: '330R 1%', U_LED_LVL: 'SN74AHCT1G125DBVR',
  JP_LED_BYPASS: 'BYPASS 3V3->5V DNP'
};
const valErrors = Object.entries(expectedValues).filter(([d, v]) => (sourceProps[d] || {})['Name'] !== v)
  .map(([d, v]) => d + ': expected ' + v + ' got ' + (sourceProps[d] || {})['Name']);
addRow('Key component values present (caps/resistors/level-shifter/DNP bypass)',
  valErrors.length === 0, JSON.stringify(expectedValues), valErrors.length ? valErrors.join('; ') : 'all match');

// ---------- Export schematic PNG ----------
const exportResults = {};
const pngFile = await eda.sch_ManufactureData.getPngFile('ShoreLasso_Board_Boat_Carrier_Schematic', { width: 3200 });
if (!pngFile) throw new Error('getPngFile returned empty');
const pngPath = EXPORT_DIR + '/Board_Boat_Carrier_Schematic.png';
const pngSaved = await eda.sys_FileSystem.saveFileToFileSystem(pngPath, pngFile);
exportResults.png = { path: pngPath, saved: pngSaved, fileName: pngFile.name, size: pngFile.size };

// ---------- Export schematic PDF ----------
let pdfFile = null;
let pdfError = null;
try {
  pdfFile = await eda.sch_ManufactureData.getExportDocumentFile(
    'ShoreLasso_Board_Boat_Carrier_Schematic', 'PDF',
    { theme: 'Default', exportWithinFrameOnly: false }, 'Current Schematic Page'
  );
} catch (e) {
  pdfError = String(e);
}
if (!pdfFile) {
  try {
    pdfFile = await eda.sch_ManufactureData.getExportDocumentFile(
      'ShoreLasso_Board_Boat_Carrier_Schematic', 'PDF', undefined, 'Current Schematic Page'
    );
  } catch (e) {
    pdfError = (pdfError ? pdfError + ' | ' : '') + String(e);
  }
}
let pdfSaved = false;
if (pdfFile) {
  const pdfPath = EXPORT_DIR + '/Board_Boat_Carrier_Schematic.pdf';
  pdfSaved = await eda.sys_FileSystem.saveFileToFileSystem(pdfPath, pdfFile);
  exportResults.pdf = { path: pdfPath, saved: pdfSaved, fileName: pdfFile.name, size: pdfFile.size, error: pdfError };
} else {
  exportResults.pdf = { saved: false, error: pdfError };
}

// ---------- Export netlist (Protel2 .net + JLCEDA JSON) ----------
const netFile = await eda.sch_ManufactureData.getNetlistFile('ShoreLasso_Board_Boat_Carrier_Netlist', 'Protel2');
if (!netFile) throw new Error('getNetlistFile(Protel2) returned empty');
const netPath = EXPORT_DIR + '/Board_Boat_Carrier_Netlist.net';
const netSaved = await eda.sys_FileSystem.saveFileToFileSystem(netPath, netFile);
exportResults.netlist = { path: netPath, saved: netSaved, fileName: netFile.name, size: netFile.size };

const jlcPath = EXPORT_DIR + '/Board_Boat_Carrier_Netlist_JLCEDA.json';
const jlcBlob = new Blob([jlcText], { type: 'application/json' });
const jlcSaved = await eda.sys_FileSystem.saveFileToFileSystem(jlcPath, jlcBlob);
exportResults.netlistJlc = { path: jlcPath, saved: jlcSaved, size: jlcText.length };

// ---------- Export CSV BOM with DNP / Exclude from PCB marks ----------
const bomFile = await eda.sch_ManufactureData.getBomFile('ShoreLasso_Board_Boat_Carrier_BOM', 'csv');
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
  // If a grouped row mixes DNP and non-DNP, mark DNP explicitly; current BOM has no mixed rows.
  const dnpCell = allDnp ? 'YES' : (anyDnp ? 'MIXED' : 'NO');
  const exclCell = allExcl ? 'YES' : (anyExcl ? 'MIXED' : 'NO');
  const outCols = [...cols, dnpCell, exclCell];
  bomRowsOut.push(outCols.map(csvCell).join(','));
}
const bomCsv = bomRowsOut.join('\r\n') + '\r\n';
const bomPath = EXPORT_DIR + '/Board_Boat_Carrier_BOM.csv';
const bomBlob = new Blob([bomCsv], { type: 'text/csv;charset=utf-8' });
const bomSaved = await eda.sys_FileSystem.saveFileToFileSystem(bomPath, bomBlob);
exportResults.bom = { path: bomPath, saved: bomSaved, size: bomCsv.length, rows: rawLines.length - 1 };

// Verify BOM DNP marks cover all 6 DNP designators and all 5 off-board excludes
const missingDnpMarks = DNP_ALL.filter((d) => !bomDnpMarked[d]);
const missingExclMarks = OFFBOARD.filter((d) => !bomExcludedMarked[d]);
addRow('CSV BOM marks all DNP components (5 off-board + JP_LED_BYPASS) with DNP=YES',
  missingDnpMarks.length === 0 && !!exportResults.bom.saved,
  DNP_ALL.join(','), 'marked=' + Object.keys(bomDnpMarked).sort().join(','),
  'missing=' + JSON.stringify(missingDnpMarks));
addRow('CSV BOM marks all 5 off-board items Exclude from PCB=YES',
  missingExclMarks.length === 0 && !!exportResults.bom.saved,
  OFFBOARD.join(','), 'marked=' + Object.keys(bomExcludedMarked).sort().join(','),
  'missing=' + JSON.stringify(missingExclMarks));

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
  boardCount: boards.length,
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
  const auditPath = EXPORT_DIR + '/Board_Boat_Carrier_Audit.json';
  const auditBlob = new Blob([JSON.stringify(audit, null, 2)], { type: 'application/json' });
  await eda.sys_FileSystem.saveFileToFileSystem(auditPath, auditBlob);
  audit.auditJsonPath = auditPath;
} catch (_) { /* ignore if directory API not available */ }

return audit;
