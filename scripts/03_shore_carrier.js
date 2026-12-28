// 03_shore_carrier.js — Build Board_Shore_Carrier (Dry Shore / Winch carrier) in EasyEDA Pro.
// Re-runnable: deletes/recreates only Board_Shore_Carrier and its linked schematic/PCB pair;
// leaves Board_Boat_Carrier untouched. Uses only easyeda-pro public APIs.
//
// Invoke:
//   ELECTRON_DISABLE_SANDBOX=1 easyeda-pro invoke --session <id> --code-file scripts/03_shore_carrier.js

const TARGET_PROJECT_NAME = 'ShoreLasso_Carrier_v1';
const TARGET_FRIENDLY = 'ShoreLasso Carrier v1';
const TARGET_BOARD = 'Board_Shore_Carrier';
const BOAT_BOARD = 'Board_Boat_Carrier';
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

// Snapshot Board_Boat_Carrier linkage so we can prove it was not touched.
let beforeBoards = await eda.dmt_Board.getAllBoardsInfo();
if (!Array.isArray(beforeBoards)) throw new Error('getAllBoardsInfo(before) failed');
const beforeBoat = beforeBoards.find((b) => b.name === BOAT_BOARD);
if (!beforeBoat) throw new Error('Board_Boat_Carrier missing before Board 2 build');
const boatSnapshotBefore = {
  name: beforeBoat.name,
  schematicName: beforeBoat.schematic && beforeBoat.schematic.name,
  schematicUuid: beforeBoat.schematic && beforeBoat.schematic.uuid,
  pageUuid: beforeBoat.schematic && beforeBoat.schematic.page && beforeBoat.schematic.page[0] && beforeBoat.schematic.page[0].uuid,
  pcbName: beforeBoat.pcb && beforeBoat.pcb.name,
  pcbUuid: beforeBoat.pcb && beforeBoat.pcb.uuid
};

// ---------- Clean & recreate only Board_Shore_Carrier ----------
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

// Remove orphan schematics/PCBs left behind by the target board deletion only.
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

// Verify Board_Boat_Carrier linkage is byte-for-byte unchanged after Board 2 rebuild.
const boatAfter = boards.find((b) => b.name === BOAT_BOARD);
const boatSnapshotAfter = boatAfter ? {
  name: boatAfter.name,
  schematicName: boatAfter.schematic && boatAfter.schematic.name,
  schematicUuid: boatAfter.schematic && boatAfter.schematic.uuid,
  pageUuid: boatAfter.schematic && boatAfter.schematic.page && boatAfter.schematic.page[0] && boatAfter.schematic.page[0].uuid,
  pcbName: boatAfter.pcb && boatAfter.pcb.name,
  pcbUuid: boatAfter.pcb && boatAfter.pcb.uuid
} : null;
if (JSON.stringify(boatSnapshotBefore) !== JSON.stringify(boatSnapshotAfter)) {
  throw new Error('Board_Boat_Carrier was modified while rebuilding Board 2! before=' +
    JSON.stringify(boatSnapshotBefore) + ' after=' + JSON.stringify(boatSnapshotAfter));
}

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
  TERM2: { name: 'KF128-5.08-2P-AA' },
  TP:    { name: '5010-Testpointred' },
  HDR2:  { name: 'PZ254V-11-02P' },
  HDR5:  { name: 'PZ254V-11-05P' },
  HDR8:  { name: '直排针2X4P 2.54mm' },
  HDR19F:{ name: 'XDM254-1-19-Z-8.5-G0' },
  BULK:  { name: 'EEUFR1E102' },
  C100N: { name: 'CC0603KRX7R9BB104' },
  R10K:  { name: 'RC0603FR-0710KL' }
};

function espPins(overrides) {
  const pins = {};
  for (let n = 1; n <= 19; n++) pins[String(n)] = 'NC';
  for (const [k, v] of Object.entries(overrides)) pins[String(k)] = v;
  return pins;
}

// ---------- Board 2 specification ----------
const COMPONENTS = [
  // ---- Off-board winch motor harness (DNP / Exclude from PCB) ----
  { designator: 'M_WINCH_OFF', part: 'TERM2', x: 165, y: 520,
    value: 'OFF-BOARD WINCH MOTOR 2P', dnp: true, excludePcb: true,
    pins: { '1': 'WINCH_M+', '2': 'WINCH_M-' } },
  { designator: 'J_BTS_MTR_OFF', part: 'TERM2', x: 165, y: 300,
    value: 'BTS7960 M+/M- PROXY 2P', dnp: true, excludePcb: true,
    pins: { '1': 'WINCH_M+', '2': 'WINCH_M-' } },

  // ---- 12 V shore power input, BTS7960 power feed, bulk/HF caps ----
  { designator: 'J_SHORE_12V', part: 'TERM2', x: 370, y: 720,
    value: '12V_SHORE / GND_SHORE 2P', dnp: false, excludePcb: false,
    pins: { '1': '12V_SHORE', '2': 'GND_SHORE' } },
  { designator: 'C_BTS_BULK', part: 'BULK', x: 520, y: 720,
    value: '1000uF 25V', dnp: false, excludePcb: false,
    pins: { '1': '12V_SHORE', '2': 'GND_SHORE' } },
  { designator: 'C_BTS_HF', part: 'C100N', x: 520, y: 655,
    value: '100nF 50V', dnp: false, excludePcb: false,
    pins: { '1': '12V_SHORE', '2': 'GND_SHORE' } },
  { designator: 'J_BTS_PWR', part: 'TERM2', x: 680, y: 720,
    value: 'BTS7960 12V / GND 2P', dnp: false, excludePcb: false,
    pins: { '1': '12V_SHORE', '2': 'GND_SHORE' } },

  // ---- LM2596 12 V -> 5 V buck module landing terminals (dashed module box) ----
  { designator: 'J_BUCK_S_IN', part: 'TERM2', x: 730, y: 650,
    value: 'BUCK IN+ / IN- 12V', dnp: false, excludePcb: false,
    pins: { '1': '12V_SHORE', '2': 'GND_SHORE' } },
  { designator: 'J_BUCK_S_OUT', part: 'TERM2', x: 730, y: 580,
    value: 'BUCK OUT+ / OUT- 5V', dnp: false, excludePcb: false,
    pins: { '1': '5V_SHORE', '2': 'GND_SHORE' } },

  // ---- 5 V rail bulk/HF decoupling (at buck output / USB jumper, NOT 12 V) ----
  { designator: 'C_SHORE_BULK', part: 'BULK', x: 900, y: 640,
    value: '1000uF 25V', dnp: false, excludePcb: false,
    pins: { '1': '5V_SHORE', '2': 'GND_SHORE' } },
  { designator: 'C_SHORE_HF', part: 'C100N', x: 900, y: 585,
    value: '100nF 50V', dnp: false, excludePcb: false,
    pins: { '1': '5V_SHORE', '2': 'GND_SHORE' } },
  { designator: 'JP_USB_SHORE', part: 'HDR2', x: 900, y: 520,
    value: '5V_SHORE / ESP_SHORE_VIN', dnp: false, excludePcb: false,
    pins: { '1': '5V_SHORE', '2': 'ESP_SHORE_VIN' } },

  // ---- ESP32-WROOM-32 38-pin DevKit sockets (two 1x19 female headers) ----
  { designator: 'J_ESP_S_L', part: 'HDR19F', x: 600, y: 430,
    value: 'ESP32 1x19F LEFT', dnp: false, excludePcb: false,
    pins: espPins({
      1: '3V3_SHORE',
      5: 'JOY_VRY',
      6: 'JOY_VRX',
      7: 'BTN_ESTOP',
      9: 'BTN_DROP',
      10: 'BTN_HAUL',
      11: 'BTN_PAYOUT',
      14: 'GND_SHORE',
      19: 'ESP_SHORE_VIN'
    }) },
  { designator: 'J_ESP_S_R', part: 'HDR19F', x: 860, y: 430,
    value: 'ESP32 1x19F RIGHT', dnp: false, excludePcb: false,
    pins: espPins({
      1: 'GND_SHORE',
      3: 'BTS_EN',
      7: 'GND_SHORE',
      11: 'BTS_LPWM',
      12: 'BTS_RPWM'
    }) },

  // ---- KY-023 / EC-1260 PS2 joystick header (3.3 V only, silkscreen pinout) ----
  { designator: 'J_JOY', part: 'HDR5', x: 1060, y: 720,
    value: 'KY-023/EC-1260 JOY GND / 3V3 / VRX / VRY / NC', dnp: false, excludePcb: false,
    pins: { '1': 'GND_SHORE', '2': '3V3_SHORE', '3': 'JOY_VRX', '4': 'JOY_VRY', '5': 'NC' } },

  // ---- BTS7960 control header (2x4): pins 5/6 IS NC, pin7 VCC=3V3_SHORE ----
  { designator: 'J_BTS_CTRL', part: 'HDR8', x: 1060, y: 480,
    value: 'BTS7960 CTRL 2x4 RPWM/LPWM/EN/VCC/GND', dnp: false, excludePcb: false,
    pins: {
      '1': 'BTS_RPWM',
      '2': 'BTS_LPWM',
      '3': 'BTS_EN',
      '4': 'BTS_EN',
      '5': 'NC',          // R_IS not used
      '6': 'NC',          // L_IS not used
      '7': '3V3_SHORE',   // VCC strictly 3.3 V
      '8': 'GND_SHORE'
    } },

  // ---- Active-low switches: 100 nF debounce + 10 kOhm pull-up to 3V3_SHORE ----
  { designator: 'J_SW_ESTOP', part: 'HDR2', x: 320, y: 280,
    value: 'SW ESTOP 2P', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_ESTOP', '2': 'GND_SHORE' } },
  { designator: 'C_SW_ESTOP', part: 'C100N', x: 320, y: 225,
    value: '100nF 50V', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_ESTOP', '2': 'GND_SHORE' } },
  { designator: 'R_PU_ESTOP', part: 'R10K', x: 320, y: 170,
    value: '10k 1%', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_ESTOP', '2': '3V3_SHORE' } },

  { designator: 'J_SW_DROP', part: 'HDR2', x: 500, y: 280,
    value: 'SW DROP 2P', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_DROP', '2': 'GND_SHORE' } },
  { designator: 'C_SW_DROP', part: 'C100N', x: 500, y: 225,
    value: '100nF 50V', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_DROP', '2': 'GND_SHORE' } },
  { designator: 'R_PU_DROP', part: 'R10K', x: 500, y: 170,
    value: '10k 1%', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_DROP', '2': '3V3_SHORE' } },

  { designator: 'J_SW_HAUL', part: 'HDR2', x: 680, y: 280,
    value: 'SW HAUL 2P', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_HAUL', '2': 'GND_SHORE' } },
  { designator: 'C_SW_HAUL', part: 'C100N', x: 680, y: 225,
    value: '100nF 50V', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_HAUL', '2': 'GND_SHORE' } },
  { designator: 'R_PU_HAUL', part: 'R10K', x: 680, y: 170,
    value: '10k 1%', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_HAUL', '2': '3V3_SHORE' } },

  { designator: 'J_SW_PAYOUT', part: 'HDR2', x: 860, y: 280,
    value: 'SW PAYOUT 2P', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_PAYOUT', '2': 'GND_SHORE' } },
  { designator: 'C_SW_PAYOUT', part: 'C100N', x: 860, y: 225,
    value: '100nF 50V', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_PAYOUT', '2': 'GND_SHORE' } },
  { designator: 'R_PU_PAYOUT', part: 'R10K', x: 860, y: 170,
    value: '10k 1%', dnp: false, excludePcb: false,
    pins: { '1': 'BTN_PAYOUT', '2': '3V3_SHORE' } },

  // ---- Test points ----
  { designator: 'TP_12V_S', part: 'TP', x: 320, y: 70,
    value: 'TP 12V_SHORE', dnp: false, excludePcb: false,
    pins: { '1': '12V_SHORE' } },
  { designator: 'TP_5V_S', part: 'TP', x: 450, y: 70,
    value: 'TP 5V_SHORE', dnp: false, excludePcb: false,
    pins: { '1': '5V_SHORE' } },
  { designator: 'TP_3V3_S', part: 'TP', x: 580, y: 70,
    value: 'TP 3V3_SHORE', dnp: false, excludePcb: false,
    pins: { '1': '3V3_SHORE' } },
  { designator: 'TP_GND_S', part: 'TP', x: 710, y: 70,
    value: 'TP GND_SHORE', dnp: false, excludePcb: false,
    pins: { '1': 'GND_SHORE' } }
];

const RESERVED_PROP_KEYS = new Set([
  'Symbol', 'SymbolName', 'Device', 'DeviceName', 'Devices',
  'Footprint', 'FootprintName', 'Footprints', 'Unique ID'
]);

// ---------- Place components, set properties, connect pins / NC ----------
const placed = [];
const netLabelResults = [];
const ncResults = [];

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
      ncResults.push({ designator: spec.designator, pin: pinNumber, primitiveId, pinId: pin.pinId });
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

// ---------- Build-time explicit assertions ----------
const pinNetMap = {};
for (const r of netLabelResults) pinNetMap[r.designator + '.' + r.pin] = r.net;
const ncSet = new Set(ncResults.map((r) => r.designator + '.' + r.pin));
const BUILD_ASSERTIONS = [
  ['C_BTS_BULK.1', '12V_SHORE'], ['C_BTS_BULK.2', 'GND_SHORE'],
  ['C_BTS_HF.1', '12V_SHORE'], ['C_BTS_HF.2', 'GND_SHORE'],
  ['C_SHORE_BULK.1', '5V_SHORE'], ['C_SHORE_BULK.2', 'GND_SHORE'],
  ['C_SHORE_HF.1', '5V_SHORE'], ['C_SHORE_HF.2', 'GND_SHORE'],
  ['J_BTS_CTRL.5', 'NC'], ['J_BTS_CTRL.6', 'NC'],
  ['J_BTS_CTRL.7', '3V3_SHORE'],
  ['J_JOY.1', 'GND_SHORE'], ['J_JOY.2', '3V3_SHORE'],
  ['J_JOY.3', 'JOY_VRX'], ['J_JOY.4', 'JOY_VRY'], ['J_JOY.5', 'NC'],
  ['J_BTS_CTRL.1', 'BTS_RPWM'], ['J_BTS_CTRL.2', 'BTS_LPWM'],
  ['J_BTS_CTRL.3', 'BTS_EN'], ['J_BTS_CTRL.4', 'BTS_EN'],
  ['J_BTS_CTRL.8', 'GND_SHORE'],
  ['M_WINCH_OFF.1', 'WINCH_M+'], ['M_WINCH_OFF.2', 'WINCH_M-'],
  ['J_BTS_MTR_OFF.1', 'WINCH_M+'], ['J_BTS_MTR_OFF.2', 'WINCH_M-']
];
for (const [key, expected] of BUILD_ASSERTIONS) {
  if (expected === 'NC') {
    if (!ncSet.has(key)) throw new Error('BUILD ASSERTION FAILED: ' + key + ' expected NC but not marked NC');
  } else if (pinNetMap[key] !== expected) {
    throw new Error('BUILD ASSERTION FAILED: ' + key + ' expected ' + expected +
      ' got ' + String(pinNetMap[key]));
  }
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

// Off-board winch motor zone (dashed red box + bold label + notes)
await addDashedRect(25, 775, 240, 560, '#C00000');
await addText(35, 765, 'OFF-BOARD WINCH MOTOR HARNESS (DNP / Exclude from PCB)', {
  color: '#C00000', fontSize: 7, bold: true
});
await addText(35, 470, 'M_WINCH_OFF: 12 V winch motor leads (off-board)', {
  color: '#C00000', fontSize: 6.5, bold: true
});
await addText(35, 456, 'DNP=yes, Convert to PCB=no', { fontSize: 6.5 });
await addText(35, 442, 'Motor connects to BTS7960 module M+/M-', { fontSize: 6.5 });
await addText(35, 428, 'terminals off-board (not on carrier PCB).', { fontSize: 6.5 });
await addText(35, 414, 'Winch power/control enters carrier only', { fontSize: 6.5 });
await addText(35, 400, 'through J_BTS_PWR and J_BTS_CTRL.', { fontSize: 6.5 });
await addText(35, 386, 'Never route motor phase current on PCB.', { fontSize: 6.5 });
await addText(35, 372, 'J_BTS_MTR_OFF: paired off-board M+/M- proxy (DNP / Exclude)', {
  color: '#C00000', fontSize: 6.0
});

// LM2596 module box (dashed blue box)
await addDashedRect(600, 690, 250, 190, '#0040C0');
await addText(610, 680, 'LM2596 5V BUCK MODULE (12V->5V breakout)', {
  color: '#0040C0', fontSize: 7, bold: true
});
await addText(610, 535, 'J_BUCK_S_IN: IN+ / IN- (12V_SHORE / GND_SHORE)', { fontSize: 6.3 });
await addText(610, 522, 'J_BUCK_S_OUT: OUT+ / OUT- (5V_SHORE / GND_SHORE)', { fontSize: 6.3 });

// Global headings / captions
await addText(315, 807, 'Board_Shore_Carrier — Dry Shore / Winch Carrier (Rev v1)', {
  fontSize: 11, bold: true, color: '#101010'
});
await addText(315, 792,
  'Board 2 of 2 | Single ground: GND_SHORE | Electrically isolated from Board_Boat_Carrier', {
    fontSize: 7, color: '#303030'
  });
await addText(315, 770, 'SHORE CARRIER POWER (12 V adapter -> LM2596 5 V -> ESP32 3V3)', {
  fontSize: 8, bold: true, color: '#0040C0'
});
await addText(315, 756, 'C_BTS_BULK/C_BTS_HF: 12V_SHORE at J_BTS_PWR; C_SHORE_BULK/C_SHORE_HF: 5V_SHORE at J_BUCK_S_OUT (NOT 12 V)', {
  fontSize: 6.3, color: '#303030'
});

// ESP sockets captions
await addText(490, 548, 'J_ESP_S_L — ESP32 38-pin LEFT socket (1x19F)', {
  fontSize: 7, bold: true, color: '#0040C0'
});
await addText(750, 548, 'J_ESP_S_R — ESP32 38-pin RIGHT socket (1x19F)', {
  fontSize: 7, bold: true, color: '#0040C0'
});
await addText(480, 322, 'J_ESP_S_L used: 1=3V3_SHORE, 5=JOY_VRY, 6=JOY_VRX, 7=BTN_ESTOP, 9=BTN_DROP, 10=BTN_HAUL, 11=BTN_PAYOUT, 14=GND_SHORE, 19=ESP_SHORE_VIN;', {
  fontSize: 6.0, color: '#303030'
});
await addText(480, 310, 'J_ESP_S_R used: 1=GND_SHORE, 3=BTS_EN, 7=GND_SHORE, 11=BTS_LPWM, 12=BTS_RPWM; all other pins NC (strapping/flash untouched).', {
  fontSize: 6.0, color: '#303030'
});

// Joystick + BTS control captions
await addText(950, 775, 'J_JOY — KY-023 / EC-1260 PS2 JOYSTICK (3.3 V ONLY)', {
  fontSize: 7, bold: true, color: '#0040C0'
});
await addText(950, 762, 'pin1=GND_SHORE, pin2=3V3_SHORE, pin3=JOY_VRX, pin4=JOY_VRY, pin5=NC', {
  fontSize: 6.0, color: '#303030'
});
await addText(940, 550, 'J_BTS_CTRL — BTS7960 2x4 CTRL (VCC=3.3 V)', {
  fontSize: 7, bold: true, color: '#0040C0'
});
await addText(940, 538, '1=RPWM, 2=LPWM, 3/4=EN tied, 5/6=R_IS/L_IS NC, 7=3V3_SHORE, 8=GND_SHORE', {
  fontSize: 5.9, color: '#303030'
});

// 5V cap / USB isolation note
await addText(900, 680, '5V_SHORE caps at J_BUCK_S_OUT / JP_USB_SHORE (never 12 V)', {
  fontSize: 6.2, color: '#0040C0'
});
await addText(900, 470, 'JP_USB_SHORE: remove shunt when flashing ESP32 over USB', {
  fontSize: 6.2, color: '#303030'
});

// Switch section caption
await addText(280, 340, 'ACTIVE-LOW SWITCH INPUTS (100 nF debounce + 10 kOhm pull-up to 3V3_SHORE)', {
  fontSize: 7, bold: true, color: '#0040C0'
});

// Test points caption
await addText(300, 112, 'TEST POINTS', {
  fontSize: 7, bold: true, color: '#0040C0'
});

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
    ConvertToPcb: g.properties && g.properties['Convert to PCB'],
    SupplierPart: g.properties && g.properties['Supplier Part']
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
  boatSnapshotBefore,
  boatSnapshotAfter,
  componentCount: placed.length,
  placed,
  netLabelCount: netLabelResults.length,
  ncCount: ncResults.length,
  buildAssertions: BUILD_ASSERTIONS,
  rectangles: rects,
  textCount: texts.length,
  texts,
  netLabelResults,
  ncResults,
  consistent1,
  consistent2,
  consistent3,
  persist,
  readback
};
