// 06_restore_boat_annotations.js — Restore Board_Boat_Carrier canvas annotations (dashed zones,
// notes, captions) on the existing Board_Boat_Carrier page WITHOUT rebuilding components or
// touching Board_Shore_Carrier. Explicitly saves the schematic document to disk.
//
// Invoke:
//   ELECTRON_DISABLE_SANDBOX=1 easyeda-pro invoke --session <id> --code-file scripts/06_restore_boat_annotations.js

const TARGET_PROJECT_NAME = 'ShoreLasso_Carrier_v1';
const TARGET_FRIENDLY = 'ShoreLasso Carrier v1';
const TARGET_BOARD = 'Board_Boat_Carrier';

function assertOk(res, label) {
  if (!res || res.ok !== true) throw new Error(label + ' failed: ' + JSON.stringify(res));
  return res.value;
}
function assertConsistent(res, label) {
  if (!res || res.ok !== true || res.timeout === true) {
    throw new Error(label + ' failed: ' + JSON.stringify(res));
  }
  return res;
}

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
    if (info && (info.name === TARGET_PROJECT_NAME || info.friendlyName === TARGET_FRIENDLY ||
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
const boardItem = projInfo.data.find((x) => x.itemType === 'Board' && x.name === TARGET_BOARD);
if (!boardItem || !boardItem.schematic || !boardItem.schematic.page || boardItem.schematic.page.length !== 1) {
  throw new Error('Board_Boat_Carrier missing or invalid');
}
const pageUuid = boardItem.schematic.page[0].uuid;
const tabId = await eda.dmt_EditorControl.openDocument(pageUuid);
if (!tabId) throw new Error('openDocument failed');
if (!(await eda.dmt_EditorControl.activateDocument(tabId))) throw new Error('activateDocument failed');
if (!(await eda.dmt_EditorControl.waitForDocumentReady(tabId, 60000))) throw new Error('waitForDocumentReady failed');
assertConsistent(await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 }), 'consistent-pre');
await new Promise((r) => setTimeout(r, 1200));

const existingRects = await eda.sch_PrimitiveRectangle.getAll();
const existingTexts = await eda.sch_PrimitiveText.getAll();
const preRectCount = Array.isArray(existingRects) ? existingRects.length : 0;
const preTextCount = Array.isArray(existingTexts) ? existingTexts.length : 0;
if (preRectCount > 0 || preTextCount > 0) {
  return {
    skipped: true,
    reason: 'Board_Boat_Carrier already has annotations',
    preRectCount, preTextCount,
    existingTextContents: (existingTexts || []).map((t) => t.content)
  };
}

const rects = [];
const texts = [];
async function addDashedRect(topLeftX, topLeftY, width, height, color) {
  const rect = await eda.sch_PrimitiveRectangle.create(
    topLeftX, topLeftY, width, height,
    0, 0, color, 'none', 2, 1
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

// Wait for canvas to settle, explicitly save schematic document, then wait/persist.
await new Promise((r) => setTimeout(r, 800));
assertConsistent(await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 }), 'consistent-post');
const saved = await eda.sch_Document.save();
const persist = assertOk(await eda.sch_SourceDocument.waitForPersistReady({ projectId, timeoutMs: 60000 }),
  'waitForPersistReady');
await new Promise((r) => setTimeout(r, 800));
assertConsistent(await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 }), 'consistent-final');
const afterRects = await eda.sch_PrimitiveRectangle.getAll();
const afterTexts = await eda.sch_PrimitiveText.getAll();
return {
  skipped: false,
  board: TARGET_BOARD,
  pageUuid,
  preRectCount,
  preTextCount,
  addedRects: rects.length,
  addedTexts: texts.length,
  saved,
  persist,
  afterRectCount: Array.isArray(afterRects) ? afterRects.length : -1,
  afterTextCount: Array.isArray(afterTexts) ? afterTexts.length : -1,
  afterTextContents: (Array.isArray(afterTexts) ? afterTexts : []).map((t) => t.content)
};
