// 02_boat_carrier.js — Build Board_Boat_Carrier (Air-Scout carrier) in EasyEDA Pro.
// Re-runnable: rebuilds only Board_Boat_Carrier's linked schematic/PCB pair from scratch;
// leaves Board_Shore_Carrier untouched. Uses only easyeda-pro public APIs.
//
// Invoke:
//   ELECTRON_DISABLE_SANDBOX=1 easyeda-pro invoke --session <id> --code-file scripts/02_boat_carrier.js

const TARGET_PROJECT_NAME = 'ShoreLasso_Carrier_v1';
const TARGET_FRIENDLY = 'ShoreLasso Carrier v1';
const TARGET_BOARD = 'Board_Boat_Carrier';
const LIB_UUID = '0819f05c4eef4c71ace90d822a990e87';

function assertOk(res, label) {
  if (!res || res.ok !== true) {
    throw new Error(label + ' failed: ' + JSON.stringify(res));
  }
  return res.value;
}
function assertConsistent(res, label) {
  if (!res || res.ok !== true || res.timeout === true) {
    throw new Error(label + ' failed: ' + JSON.stringify(res));
  }
  return res;
}

// ---------- Locate project ----------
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
if (!projectId) throw new Error('Project not found; run 01_init_project.js first');
if (!(await eda.dmt_Project.openProject(projectId))) throw new Error('openProject failed');
if (!(await eda.dmt_Project.waitForReady(projectId))) throw new Error('project not ready');

// ---------- Clean & recreate only Board_Boat_Carrier ----------
const beforeInfo = await eda.dmt_Project.getCurrentProjectInfo();
if (!beforeInfo || !Array.isArray(beforeInfo.data)) throw new Error('getCurrentProjectInfo(before) failed');
const beforeBoard = beforeInfo.data.find((x) => x.itemType === 'Board' && x.name === TARGET_BOARD);
const oldPageUuids = [];
if (beforeBoard && beforeBoard.schematic && beforeBoard.schematic.page) {
  for (const p of beforeBoard.schematic.page) oldPageUuids.push(p.uuid);
}
for (const pageUuid of oldPageUuids) {
  for (const tabId of [pageUuid + '@' + projectId, pageUuid]) {
    try { await eda.dmt_EditorControl.closeDocument(tabId); } catch (_) { /* ignore */ }
  }
}

let boards = await eda.dmt_Board.getAllBoardsInfo();
if (!Array.isArray(boards)) throw new Error('getAllBoardsInfo(before) failed');
if (boards.some((b) => b.name === TARGET_BOARD)) {
  const del = await eda.dmt_Board.deleteBoard(TARGET_BOARD);
  if (del !== true) throw new Error('deleteBoard(' + TARGET_BOARD + ') returned ' + JSON.stringify(del));
  if (!(await eda.dmt_Project.waitForReady(projectId))) throw new Error('project not ready after deleteBoard');
}

// Remove orphan schematics/PCBs left behind by prior board deletions.
let projInfo = await eda.dmt_Project.getCurrentProjectInfo();
boards = await eda.dmt_Board.getAllBoardsInfo();
const linkedSch = new Set(boards.map((b) => b.schematic && b.schematic.uuid).filter(Boolean));
const linkedPcb = new Set(boards.map((b) => b.pcb && b.pcb.uuid).filter(Boolean));
const orphanSch = projInfo.data.filter((x) => x.itemType === 'Schematic' && !linkedSch.has(x.uuid));
const orphanPcb = projInfo.data.filter((x) => x.itemType === 'PCB' && !linkedPcb.has(x.uuid));
for (const s of orphanSch) {
  const r = await eda.dmt_Schematic.deleteSchematic(s.uuid);
  if (r !== true) throw new Error('deleteSchematic orphan failed: ' + JSON.stringify({ s, r }));
}
for (const p of orphanPcb) {
  const r = await eda.dmt_Pcb.deletePcb(p.uuid);
  if (r !== true) throw new Error('deletePcb orphan failed: ' + JSON.stringify({ p, r }));
}
if (!(await eda.dmt_Project.waitForReady(projectId))) throw new Error('project not ready after orphan cleanup');

// Create fresh board and rename.
let createdName = await eda.dmt_Board.createBoard();
if (!createdName) throw new Error('createBoard returned empty');
if (!(await eda.dmt_Project.waitForReady(projectId))) throw new Error('project not ready after createBoard');
if (createdName !== TARGET_BOARD) {
  const renamed = await eda.dmt_Board.modifyBoardName(createdName, TARGET_BOARD);
  if (!renamed) throw new Error('modifyBoardName failed: ' + createdName + ' -> ' + TARGET_BOARD);
  if (!(await eda.dmt_Project.waitForReady(projectId))) throw new Error('project not ready after rename');
}

projInfo = await eda.dmt_Project.getCurrentProjectInfo();
boards = await eda.dmt_Board.getAllBoardsInfo();
if (boards.length !== 2) throw new Error('Expected exactly 2 boards; found ' + boards.length);
const boardItem = projInfo.data.find((x) => x.itemType === 'Board' && x.name === TARGET_BOARD);
if (!boardItem) throw new Error('Board item missing after creation: ' + TARGET_BOARD);
if (!boardItem.schematic || !boardItem.schematic.page || boardItem.schematic.page.length !== 1) {
  throw new Error('Expected one schematic page: ' + JSON.stringify(boardItem.schematic));
}
const schematicName = boardItem.schematic.name;
const schematicUuid = boardItem.schematic.uuid;
const pageName = boardItem.schematic.page[0].name;
const pageUuid = boardItem.schematic.page[0].uuid;
const pcbName = boardItem.pcb.name;
const pcbUuid = boardItem.pcb.uuid;

const base = { projectId, schematicName, pageName };

// Open + activate the page so canvas-styled annotations (bold text, dashed boxes) work.
const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
if (!tabId) throw new Error('openDocument failed: ' + pageUuid);
if (!(await eda.dmt_EditorControl.activateDocument(tabId))) throw new Error('activateDocument failed');
if (!(await eda.dmt_EditorControl.waitForDocumentReady(tabId, 60000))) throw new Error('waitForDocumentReady failed');

// ---------- Locked library parts ----------
const PARTS = {
  TERM2:  { name: 'KF128-5.08-2P-AA' },
  TERM3:  { name: 'KF128-5.08-3P-AA' },
  TP:     { name: '5010-Testpointred' },
  HDR2:   { name: 'PZ254V-11-02P' },
  HDR3:   { name: 'PZ254V-11-03P_C492402' },
  HDR19F: { name: 'XDM254-1-19-Z-8.5-G0' },
  BULK:   { name: 'EEUFR1E102' },
  C100N:  { name: 'CC0603KRX7R9BB104' },
  R100K:  { name: 'RC0603FR-07100KL' },
  R27K:   { name: 'RC0603FR-0727KL' },
  R330:   { name: 'RC0603FR-07330RL' },
  LVL:    { name: 'SN74AHCT1G125DBVR' }
};

function espPins(overrides) {
  const pins = {};
  for (let n = 1; n <= 19; n++) pins[String(n)] = 'NC';
  for (const [k, v] of Object.entries(overrides)) pins[String(k)] = v;
  return pins;
}

// ---------- Board 1 specification ----------
const COMPONENTS = [
  // ---- Off-board 14 AWG harness zone (DNP / Exclude from PCB) ----
  { designator: 'J_BATT_OFF', part: 'TERM2', x: 170, y: 700,
    value: 'OFF-BOARD BATT 2P', dnp: true, excludePcb: true,
    pins: { '1': 'VBAT_RAW', '2': 'GND_BOAT' } },
  { designator: 'F1_OFF', part: 'TERM2', x: 170, y: 610,
    value: 'OFF-BOARD 15A FUSE 2P', dnp: true, excludePcb: true,
    pins: { '1': 'VBAT_RAW', '2': 'VBAT_FUSED' } },
  { designator: 'SW_ESTOP_OFF', part: 'TERM3', x: 170, y: 500,
    value: 'OFF-BOARD SWITCH 3P', dnp: true, excludePcb: true,
    pins: { '1': 'VBAT_FUSED', '2': 'VBAT_BUS', '3': 'NC' } },
  { designator: 'J_ESC_L_PWR_OFF', part: 'TERM2', x: 170, y: 400,
    value: 'OFF-BOARD ESC-L PWR 2P', dnp: true, excludePcb: true,
    pins: { '1': 'VBAT_BUS', '2': 'GND_BOAT' } },
  { designator: 'J_ESC_R_PWR_OFF', part: 'TERM2', x: 170, y: 315,
    value: 'OFF-BOARD ESC-R PWR 2P', dnp: true, excludePcb: true,
    pins: { '1': 'VBAT_BUS', '2': 'GND_BOAT' } },

  // ---- Carrier power, bulk/HF decoupling, USB-flash isolation jumper ----
  { designator: 'J_BOAT_PWR_IN', part: 'TERM2', x: 450, y: 715,
    value: 'VBAT_BUS / GND_BOAT 2P', dnp: false, excludePcb: false,
    pins: { '1': 'VBAT_BUS', '2': 'GND_BOAT' } },
  { designator: 'C_BOAT_BULK', part: 'BULK', x: 610, y: 720,
    value: '1000uF 25V', dnp: false, excludePcb: false,
    pins: { '1': '5V_BOAT', '2': 'GND_BOAT' } },
  { designator: 'C_BOAT_HF', part: 'C100N', x: 610, y: 655,
    value: '100nF 50V', dnp: false, excludePcb: false,
    pins: { '1': '5V_BOAT', '2': 'GND_BOAT' } },
  { designator: 'JP_USB_BOAT', part: 'HDR2', x: 470, y: 585,
    value: '5V_BOAT / ESP_BOAT_VIN', dnp: false, excludePcb: false,
    pins: { '1': '5V_BOAT', '2': 'ESP_BOAT_VIN' } },

  // ---- LM2596 5 V buck module landing terminals (dashed module box) ----
  { designator: 'J_BUCK_B_IN', part: 'TERM2', x: 830, y: 710,
    value: 'BUCK IN+ / IN-', dnp: false, excludePcb: false,
    pins: { '1': 'VBAT_BUS', '2': 'GND_BOAT' } },
  { designator: 'J_BUCK_B_OUT', part: 'TERM2', x: 830, y: 635,
    value: 'BUCK OUT+ / OUT- 5V', dnp: false, excludePcb: false,
    pins: { '1': '5V_BOAT', '2': 'GND_BOAT' } },

  // ---- 3S voltage divider / ADC1 filter ----
  { designator: 'R_DIV_TOP', part: 'R100K', x: 400, y: 505,
    value: '100k 1%', dnp: false, excludePcb: false,
    pins: { '1': 'VBAT_BUS', '2': 'VSENSE_3S' } },
  { designator: 'R_DIV_BOT', part: 'R27K', x: 400, y: 445,
    value: '27k 1%', dnp: false, excludePcb: false,
    pins: { '1': 'VSENSE_3S', '2': 'GND_BOAT' } },
  { designator: 'C_DIV_FILT', part: 'C100N', x: 400, y: 385,
    value: '100nF 50V', dnp: false, excludePcb: false,
    pins: { '1': 'VSENSE_3S', '2': 'GND_BOAT' } },

  // ---- ESP32-WROOM-32 38-pin DevKit sockets (two 1x19 female headers) ----
  { designator: 'J_ESP_B_L', part: 'HDR19F', x: 610, y: 430,
    value: 'ESP32 1x19F LEFT', dnp: false, excludePcb: false,
    pins: espPins({ 5: 'VSENSE_3S', 14: 'GND_BOAT', 19: 'ESP_BOAT_VIN' }) },
  { designator: 'J_ESP_B_R', part: 'HDR19F', x: 870, y: 430,
    value: 'ESP32 1x19F RIGHT', dnp: false, excludePcb: false,
    pins: espPins({
      1: 'GND_BOAT',
      2: 'LED_SIG_3V3',
      6: 'SERVO_DROP_SIG',
      7: 'GND_BOAT',
      8: 'ESC_R_SIG',
      9: 'ESC_L_SIG'
    }) },

  // ---- ESC signal headers (BEC red wire intentionally NC) ----
  { designator: 'J_ESC_L_SIG', part: 'HDR3', x: 410, y: 290,
    value: 'ESC-L SIG / NC / GND', dnp: false, excludePcb: false,
    pins: { '1': 'ESC_L_SIG', '2': 'NC', '3': 'GND_BOAT' } },
  { designator: 'J_ESC_R_SIG', part: 'HDR3', x: 410, y: 230,
    value: 'ESC-R SIG / NC / GND', dnp: false, excludePcb: false,
    pins: { '1': 'ESC_R_SIG', '2': 'NC', '3': 'GND_BOAT' } },

  // ---- Servo header ----
  { designator: 'J_SERVO_DROP', part: 'HDR3', x: 720, y: 245,
    value: 'SERVO SIG / 5V / GND', dnp: false, excludePcb: false,
    pins: { '1': 'SERVO_DROP_SIG', '2': '5V_BOAT', '3': 'GND_BOAT' } },

  // ---- 3.3 V -> 5 V LED level shifter + LED header ----
  { designator: 'U_LED_LVL', part: 'LVL', x: 1030, y: 470,
    value: 'SN74AHCT1G125DBVR', dnp: false, excludePcb: false,
    pins: {
      '1': 'GND_BOAT',       // OE#
      '2': 'LED_SIG_3V3',    // A
      '3': 'GND_BOAT',       // GND
      '4': 'LED_SIG_5V',     // Y
      '5': '5V_BOAT'         // VCC
    } },
  { designator: 'C_LVL', part: 'C100N', x: 1030, y: 405,
    value: '100nF 50V', dnp: false, excludePcb: false,
    pins: { '1': '5V_BOAT', '2': 'GND_BOAT' } },
  { designator: 'JP_LED_BYPASS', part: 'HDR2', x: 1030, y: 350,
    value: 'BYPASS 3V3->5V DNP', dnp: true, excludePcb: false,
    pins: { '1': 'LED_SIG_3V3', '2': 'LED_SIG_5V' } },
  { designator: 'R_LED_SER', part: 'R330', x: 1030, y: 295,
    value: '330R 1%', dnp: false, excludePcb: false,
    pins: { '1': 'LED_SIG_5V', '2': 'LED_DIN' } },
  { designator: 'J_LED_BOAT', part: 'HDR3', x: 1055, y: 245,
    value: '5V LED 5V/DIN/GND', dnp: false, excludePcb: false,
    pins: { '1': '5V_BOAT', '2': 'LED_DIN', '3': 'GND_BOAT' } },

  // ---- Test points ----
  { designator: 'TP_VBAT', part: 'TP', x: 380, y: 170,
    value: 'TP VBAT_BUS', dnp: false, excludePcb: false,
    pins: { '1': 'VBAT_BUS' } },
  { designator: 'TP_5V_B', part: 'TP', x: 380, y: 130,
    value: 'TP 5V_BOAT', dnp: false, excludePcb: false,
    pins: { '1': '5V_BOAT' } },
  { designator: 'TP_VSENSE', part: 'TP', x: 380, y: 90,
    value: 'TP VSENSE_3S', dnp: false, excludePcb: false,
    pins: { '1': 'VSENSE_3S' } },
  { designator: 'TP_GND_B', part: 'TP', x: 380, y: 50,
    value: 'TP GND_BOAT', dnp: false, excludePcb: false,
    pins: { '1': 'GND_BOAT' } }
];

const RESERVED_PROP_KEYS = new Set([
  'Symbol', 'SymbolName', 'Device', 'DeviceName', 'Devices',
  'Footprint', 'FootprintName', 'Footprints', 'Unique ID'
]);

// ---------- Place components, set properties, connect pins / NC ----------
const placed = [];
const netLabelResults = [];

for (const spec of COMPONENTS) {
  const part = PARTS[spec.part];
  if (!part) throw new Error('Unknown part key: ' + spec.part);

  const addRes = await eda.sch_SourcePrimitiveComponent.add({
    ...base,
    libraryUuid: LIB_UUID,
    name: part.name,
    x: spec.x,
    y: spec.y,
    designator: spec.designator,
    rotation: 0
  });
  const added = assertOk(addRes, 'component.add ' + spec.designator);
  const primitiveId = added.primitiveId;
  if (!primitiveId) throw new Error('No primitiveId for ' + spec.designator);

  const got = assertOk(await eda.sch_SourcePrimitiveComponent.get({ ...base, primitiveId }),
    'component.get ' + spec.designator);

  // Business property override (whole-table write, preserving library metadata)
  const newProps = {};
  for (const [k, v] of Object.entries(got.properties || {})) {
    if (RESERVED_PROP_KEYS.has(k)) continue;
    newProps[k] = v;
  }
  if (spec.value) newProps['Name'] = spec.value;
  if (spec.dnp) newProps['DNP'] = 'yes';
  if (spec.excludePcb) newProps['Convert to PCB'] = 'no';
  if (spec.dnp && !spec.excludePcb) {
    // DNP but PCB footprint is still allowed (e.g. optional bypass jumper).
    if (!('Convert to PCB' in newProps)) newProps['Convert to PCB'] = 'yes';
  }
  newProps['Designator'] = spec.designator;

  const upd = await eda.sch_SourcePrimitiveComponent.update({
    ...base,
    primitiveId,
    properties: newProps
  });
  assertOk(upd, 'component.update ' + spec.designator);

  // Pin geometry -> net labels / no-connect markers
  const geomArr = assertOk(await eda.sch_SourcePin.getGeometry({ ...base, primitiveId }),
    'pin.getGeometry ' + spec.designator);
  if (!Array.isArray(geomArr)) throw new Error('Pin geometry not array for ' + spec.designator);
  const geomByPin = {};
  for (const g of geomArr) geomByPin[String(g.pinNumber)] = g;

  const expectedPins = Object.keys(spec.pins).map(String).sort();
  const actualPins = Object.keys(geomByPin).sort();
  if (JSON.stringify(expectedPins) !== JSON.stringify(actualPins)) {
    throw new Error('Pin map mismatch for ' + spec.designator +
      ' expected=' + JSON.stringify(expectedPins) + ' actual=' + JSON.stringify(actualPins));
  }

  let ncCount = 0;
  let labelCount = 0;
  for (const pinNumber of expectedPins) {
    const target = spec.pins[pinNumber];
    const pin = geomByPin[pinNumber];
    if (target === 'NC') {
      const r = await eda.sch_SourcePin.setNoConnect({
        ...base,
        primitiveId,
        pinId: pin.pinId,
        noConnect: true
      });
      assertOk(r, 'setNoConnect ' + spec.designator + '.' + pinNumber);
      ncCount++;
    } else {
      const rotation = pin.side === 'right' ? 0 : 180;
      const r = await eda.sch_SourcePrimitiveAttribute.addNetLabel({
        ...base,
        net: target,
        x: pin.x,
        y: pin.y,
        rotation
      });
      const v = assertOk(r, 'addNetLabel ' + spec.designator + '.' + pinNumber + ' -> ' + target);
      netLabelResults.push({
        designator: spec.designator, pin: pinNumber, net: target,
        primitiveId: v.primitiveId, x: pin.x, y: pin.y, rotation
      });
      labelCount++;
    }
  }

  placed.push({
    designator: spec.designator,
    part: part.name,
    primitiveId,
    x: spec.x,
    y: spec.y,
    value: spec.value || '',
    dnp: !!spec.dnp,
    excludePcb: !!spec.excludePcb,
    pinCount: actualPins.length,
    connectedPins: labelCount,
    ncPins: ncCount
  });
}

// Wait for source writes to settle before canvas annotations.
let consistent1 = assertConsistent(await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 }),
  'waitForAllDocsConsistent(source)');
await new Promise((r) => setTimeout(r, 800));

// ---------- Styled annotations: dashed boxes, bold notes, captions ----------
const rects = [];
const texts = [];

async function addDashedRect(topLeftX, topLeftY, width, height, color) {
  const rect = await eda.sch_PrimitiveRectangle.create(
    topLeftX, topLeftY, width, height,
    0, 0, color, 'none', 2, 1 // lineType 1 = DASHED
  );
  rects.push({ id: rect.getState_PrimitiveId(), topLeftX, topLeftY, width, height });
}

async function addText(x, y, content, opts = {}) {
  const {
    color = '#202020',
    fontSize = 7,
    bold = false,
    fontName = 'Arial',
    rotation = 0,
    alignMode = 1
  } = opts;
  const t = await eda.sch_PrimitiveText.create(
    x, y, content, rotation, color, fontName, fontSize, bold, false, false, alignMode
  );
  texts.push({ id: t.getState_PrimitiveId(), x, y, content, fontSize, bold });
}

// Off-board harness zone (dashed red box + bold label + notes)
await addDashedRect(25, 775, 275, 550, '#C00000');
await addText(35, 765, 'OFF-BOARD 14 AWG HARNESS (DNP / Exclude from PCB)', {
  color: '#C00000', fontSize: 7, bold: true
});
await addText(38, 292, 'All items in this box: DNP / Exclude from PCB', {
  color: '#C00000', fontSize: 6.5, bold: true
});
await addText(38, 280, 'F1_OFF: 15 A inline fuse (off-board)', { fontSize: 6.5 });
await addText(38, 268, 'SW_ESTOP_OFF: 15 A rocker switch; pin3 NC', { fontSize: 6.5 });
await addText(38, 256, 'Star-splice: battery-/ESC-/GND_BOAT meet', { fontSize: 6.5 });
await addText(38, 244, 'at one battery-negative star point (14 AWG only).', { fontSize: 6.5 });

// LM2596 module box (dashed blue box)
await addDashedRect(720, 785, 310, 215, '#0040C0');
await addText(730, 773, 'LM2596 5V BUCK MODULE (off-the-shelf breakout)', {
  color: '#0040C0', fontSize: 7.5, bold: true
});
await addText(730, 610, 'J_BUCK_B_IN: IN+ / IN-', { fontSize: 6.5 });
await addText(730, 598, 'J_BUCK_B_OUT: OUT+ / OUT- (5.00 V set)', { fontSize: 6.5 });

// Global headings / captions
await addText(315, 807, 'Board_Boat_Carrier — Air-Scout Carrier (Rev v1)', {
  fontSize: 11, bold: true, color: '#101010'
});
await addText(315, 792,
  'Board 1 of 2 | Single ground: GND_BOAT | Electrically isolated from Board_Shore_Carrier', {
    fontSize: 7, color: '#303030'
});
await addText(315, 770, 'BOAT CARRIER POWER (3S LiPo VBAT_BUS)', {
  fontSize: 8, bold: true, color: '#0040C0'
});
await addText(315, 756, 'C_BOAT_BULK / C_BOAT_HF: 5V_BOAT anti-brownout (MG90S servo + ESP32)', {
  fontSize: 6.5, color: '#303030'
});
await addText(315, 558, 'JP_USB_BOAT: remove shunt when flashing ESP32 over USB', {
  fontSize: 6.5, color: '#303030'
});
await addText(315, 530, '3S VOLTAGE DIVIDER (VBAT_BUS -> VSENSE_3S / IO34 ADC1)', {
  fontSize: 7.5, bold: true, color: '#0040C0'
});
await addText(315, 365, '100k/27k divider: 12.6 V -> 2.68 V max; C_DIV_FILT 100nF', {
  fontSize: 6.5, color: '#303030'
});
await addText(315, 195, 'TEST POINTS', {
  fontSize: 7.5, bold: true, color: '#0040C0'
});

await addText(500, 545, 'J_ESP_B_L — ESP32 38-pin LEFT socket (1x19F)', {
  fontSize: 7, bold: true, color: '#0040C0'
});
await addText(740, 545, 'J_ESP_B_R — ESP32 38-pin RIGHT socket (1x19F)', {
  fontSize: 7, bold: true, color: '#0040C0'
});
await addText(480, 322, 'J_ESP_B_L used: 5=VSENSE_3S(IO34), 14=GND_BOAT, 19=ESP_BOAT_VIN;', {
  fontSize: 6.5, color: '#303030'
});
await addText(480, 310, 'J_ESP_B_R used: 1=GND, 2=LED_SIG_3V3(IO23), 6=SERVO(IO21), 7=GND, 8=ESC_R(IO19), 9=ESC_L(IO18).', {
  fontSize: 6.5, color: '#303030'
});
await addText(480, 298, 'All other socket pins are NC (strapping IO12 and flash pins 16-18 left untouched).', {
  fontSize: 6.5, color: '#303030'
});

await addText(432, 286, 'BEC red wire NC / do not connect', {
  fontSize: 7.5, bold: true, color: '#C00000'
});
await addText(432, 226, 'BEC red wire NC / do not connect', {
  fontSize: 7.5, bold: true, color: '#C00000'
});
await addText(900, 528, 'U_LED_LVL SN74AHCT1G125 (3V3 -> 5V level shift)', {
  fontSize: 7, bold: true, color: '#0040C0'
});
await addText(990, 325, 'JP_LED_BYPASS: DNP (default open)', {
  fontSize: 6.5, color: '#C00000'
});
await addText(860, 212, 'J_LED_BOAT: 1=5V_BOAT, 2=LED_DIN, 3=GND_BOAT (5V LED / WS2812B)', {
  fontSize: 6.5, color: '#303030'
});

// Canopy / envelope note block (top right)
await addText(1040, 770, 'CANOPY ENVELOPE', {
  fontSize: 7.5, bold: true, color: '#0040C0'
});
await addText(1040, 755, 'PCB <= 75 x 55 mm', { fontSize: 6.5 });
await addText(1040, 742, 'GND_BOAT: single ground,', { fontSize: 6.5 });
await addText(1040, 729, 'no net-tie to other board.', { fontSize: 6.5 });
await addText(1040, 716, 'High-current propulsion', { fontSize: 6.5 });
await addText(1040, 703, 'stays off-board 14 AWG.', { fontSize: 6.5 });

// Explicit build-time assertion: boat bulk/HF caps must sit on 5V_BOAT/GND_BOAT
const pinNetMap = {};
for (const r of netLabelResults) pinNetMap[r.designator + '.' + r.pin] = r.net;
const CAP_ASSERTIONS = [
  ['C_BOAT_BULK.1', '5V_BOAT'],
  ['C_BOAT_BULK.2', 'GND_BOAT'],
  ['C_BOAT_HF.1', '5V_BOAT'],
  ['C_BOAT_HF.2', 'GND_BOAT']
];
for (const [key, expectedNet] of CAP_ASSERTIONS) {
  if (pinNetMap[key] !== expectedNet) {
    throw new Error('CAP ASSERTION FAILED: ' + key + ' expected ' + expectedNet +
      ' got ' + String(pinNetMap[key]));
  }
}

// Final settle + persist
let consistent2 = assertConsistent(await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 }),
  'waitForAllDocsConsistent(final)');
await new Promise((r) => setTimeout(r, 800));
let consistent3 = assertConsistent(await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 }),
  'waitForAllDocsConsistent(final2)');
const persist = assertOk(await eda.sch_SourceDocument.waitForPersistReady({
  projectId, timeoutMs: 60000
}), 'waitForPersistReady');

// Source readback summary
const readback = [];
for (const p of placed) {
  const g = assertOk(await eda.sch_SourcePrimitiveComponent.get({ ...base, primitiveId: p.primitiveId }),
    'readback component ' + p.designator);
  readback.push({
    designator: g.designator,
    primitiveId: g.primitiveId,
    x: g.x,
    y: g.y,
    Name: g.properties && g.properties['Name'],
    DNP: g.properties && g.properties['DNP'],
    AddIntoBom: g.properties && g.properties['Add into BOM'],
    ConvertToPcb: g.properties && g.properties['Convert to PCB']
  });
}

return {
  projectId,
  board: TARGET_BOARD,
  schematicName,
  schematicUuid,
  pageName,
  pageUuid,
  pcbName,
  pcbUuid,
  boardCount: boards.length,
  componentCount: placed.length,
  placed,
  netLabelCount: netLabelResults.length,
  rectangles: rects,
  textCount: texts.length,
  texts,
  netLabelResults,
  consistent1,
  consistent2,
  consistent3,
  persist,
  readback
};
