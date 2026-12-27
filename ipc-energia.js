// Handlers de energia: planos de energia do Windows (listar/importar).
const { ipcMain, dialog } = require('electron');
const { runCmd, runExecFile, getMainWindow } = require('./ipc-context');

ipcMain.handle('get-power-plans', async () => {
  const res = await runCmd('powercfg /list');
  const plans = [];
  for (const line of (res.stdout || '').split(/\r?\n/)) {
    const m = line.match(/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\s+\((.+?)\)(\s*\*)?/);
    if (m) plans.push({ guid: m[1], name: m[2], active: Boolean(m[3]) });
  }
  return plans;
});

ipcMain.handle('import-pow-plan', async () => {
  const r = await dialog.showOpenDialog(getMainWindow(), {
    title: 'Importar Plano de Energia (.pow)',
    filters: [{ name: 'Plano de Energia', extensions: ['pow'] }],
    properties: ['openFile']
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  return await runExecFile('powercfg.exe', ['/import', r.filePaths[0]]);
});
