// 01_init_project.js - create/open ShoreLasso_Carrier_v1 (.eprj3) and ensure two boards exist.
// Safe to re-run: resolves existing project/boards by name and does not duplicate them.
const TARGET_PROJECT_NAME = 'ShoreLasso_Carrier_v1';
const TARGET_FRIENDLY = 'ShoreLasso Carrier v1';
const TARGET_BOARDS = ['Board_Boat_Carrier', 'Board_Shore_Carrier'];

let projectId = null;
const allUuids = await eda.dmt_Project.getAllProjectsUuid();
for (const u of allUuids) {
  const info = await eda.dmt_Project.getProjectInfo(u);
  if (info && (info.name === TARGET_PROJECT_NAME || info.friendlyName === TARGET_FRIENDLY)) {
    projectId = info.uuid || u;
    break;
  }
}

if (!projectId) {
  projectId = await eda.dmt_Project.createProject(
    TARGET_FRIENDLY,
    TARGET_PROJECT_NAME,
    undefined,
    undefined,
    'ShoreLasso two-board carrier electronics (Boat + Shore)',
    undefined,
    'eprj3'
  );
  if (!projectId) throw new Error('createProject returned undefined');
}

const opened = await eda.dmt_Project.openProject(projectId);
if (!opened) throw new Error('openProject failed for ' + projectId);
if (!(await eda.dmt_Project.waitForReady(projectId))) throw new Error('project not ready after open');

// Ensure each target board exists; createBoard() with no args creates a linked schematic+PCB pair.
for (const target of TARGET_BOARDS) {
  let boards = await eda.dmt_Board.getAllBoardsInfo();
  let existing = boards.find((b) => b.name === target);
  if (existing) continue;

  const createdName = await eda.dmt_Board.createBoard();
  if (!createdName) throw new Error('createBoard returned undefined for ' + target);
  if (!(await eda.dmt_Project.waitForReady(projectId))) throw new Error('project not ready after createBoard');

  if (createdName !== target) {
    const renamed = await eda.dmt_Board.modifyBoardName(createdName, target);
    if (!renamed) throw new Error(`modifyBoardName failed: ${createdName} -> ${target}`);
    if (!(await eda.dmt_Project.waitForReady(projectId))) throw new Error('project not ready after rename');
  }
}

if (!(await eda.dmt_Project.waitForReady(projectId))) throw new Error('project not ready before readback');
const boards = await eda.dmt_Board.getAllBoardsInfo();
const report = {
  projectId,
  project: await eda.dmt_Project.getCurrentProjectInfo(),
  boards: []
};

for (const target of TARGET_BOARDS) {
  const b = boards.find((x) => x.name === target);
  if (!b) throw new Error('Missing required board: ' + target);
  if (!b.schematic || !b.schematic.uuid) throw new Error('Board missing linked schematic: ' + target);
  if (!b.pcb || !b.pcb.uuid) throw new Error('Board missing linked PCB: ' + target);
  const sch = await eda.dmt_Schematic.getSchematicInfo(b.schematic.uuid);
  const pcb = await eda.dmt_Pcb.getPcbInfo(b.pcb.uuid);
  report.boards.push({
    name: b.name,
    parentProjectUuid: b.parentProjectUuid,
    schematic: { uuid: b.schematic.uuid, name: b.schematic.name, info: sch },
    pcb: { uuid: b.pcb.uuid, name: b.pcb.name, info: pcb }
  });
}

if (boards.length !== 2) {
  report.warning = 'Expected exactly 2 boards; found ' + boards.length;
}
report.ok = report.boards.length === 2 && report.boards.every((b) => b.schematic.info && b.schematic.info.page && b.schematic.info.page.length > 0);
if (!report.ok) throw new Error('Project board verification failed: ' + JSON.stringify(report));
return report;
