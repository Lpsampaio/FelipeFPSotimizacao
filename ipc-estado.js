// Handlers de estado persistido: preferências, histórico, backups de
// ajustes, correções e jogos salvos (arquivo único em userData).
const { ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { readAppState, writeAppState, appStatePath, getMainWindow } = require('./ipc-context');

ipcMain.handle('get-app-state', () => readAppState());

ipcMain.handle('save-app-preferences', (event, preferences) => {
  const state = readAppState();
  state.preferences = { ...state.preferences, ...(preferences || {}) };
  writeAppState(state);
  return state.preferences;
});

ipcMain.handle('save-hardware-state', (event, hardware) => {
  const state = readAppState();
  state.hardware = hardware || null;
  state.hardwareUpdatedAt = new Date().toISOString();
  writeAppState(state);
  return state.hardware;
});

ipcMain.handle('record-operation', (event, operation) => {
  const state = readAppState();
  state.operationHistory.unshift({
    id: operation?.id || Date.now().toString(),
    module: operation?.module || 'Sistema',
    action: operation?.action || 'Operação',
    success: Boolean(operation?.success),
    createdAt: operation?.createdAt || new Date().toISOString()
  });
  state.operationHistory = state.operationHistory.slice(0, 100);
  writeAppState(state);
  return state.operationHistory;
});

ipcMain.handle('clear-operation-history', () => {
  const state = readAppState();
  state.operationHistory = [];
  writeAppState(state);
  return [];
});

ipcMain.handle('export-app-preferences', async () => {
  const state = readAppState();
  const result = await dialog.showSaveDialog(getMainWindow(), {
    title: 'Exportar preferências do FelipeFPS',
    defaultPath: 'felipefps-preferencias.json',
    filters: [{ name: 'Configuração JSON', extensions: ['json'] }]
  });
  if (result.canceled || !result.filePath) return { ok: false, canceled: true };
  const exportState = {
    app: 'FelipeFPS',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    preferences: state.preferences || {}
  };
  fs.writeFileSync(result.filePath, JSON.stringify(exportState, null, 2), 'utf8');
  return { ok: true, filePath: result.filePath };
});

ipcMain.handle('import-app-preferences', async () => {
  const result = await dialog.showOpenDialog(getMainWindow(), {
    title: 'Importar preferências do FelipeFPS',
    filters: [{ name: 'Configuração JSON', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (result.canceled || !result.filePaths.length) return { ok: false, canceled: true };
  try {
    const imported = JSON.parse(fs.readFileSync(result.filePaths[0], 'utf8'));
    if (imported.app && imported.app !== 'FelipeFPS') {
      return { ok: false, error: 'Arquivo não pertence ao FelipeFPS.' };
    }
    if (!imported.preferences || typeof imported.preferences !== 'object') {
      return { ok: false, error: 'Arquivo não contém preferências válidas.' };
    }
    const state = readAppState();
    state.preferences = { ...state.preferences, ...imported.preferences };
    writeAppState(state);
    return { ok: true, preferences: state.preferences };
  } catch {
    return { ok: false, error: 'O arquivo não é uma configuração JSON válida.' };
  }
});

ipcMain.handle('reset-app-preferences', () => {
  const state = readAppState();
  state.preferences = {
    glassOpacity: '0.84',
    navPosition: 'top',
    compactMode: false,
    lastPage: 'inicio'
  };
  writeAppState(state);
  return state.preferences;
});

ipcMain.handle('open-app-state-folder', () => {
  shell.showItemInFolder(appStatePath);
  return { ok: true, path: appStatePath };
});

ipcMain.handle('save-oneclick-state', (event, oneClickState) => {
  const state = readAppState();
  state.oneClick = oneClickState || null;
  writeAppState(state);
  return state.oneClick;
});

ipcMain.handle('save-tweak-states', (event, tweaks) => {
  const state = readAppState();
  state.tweaks = tweaks && typeof tweaks === 'object' ? tweaks : {};
  writeAppState(state);
  return state.tweaks;
});

function normalizeTweakStates(tweaks) {
  if (!tweaks || typeof tweaks !== 'object' || Array.isArray(tweaks)) {
    return { ok: false, error: 'Estados de ajustes inválidos.' };
  }
  const entries = Object.entries(tweaks)
    .filter(([id, enabled]) => /^[a-z0-9-]+$/i.test(id) && typeof enabled === 'boolean')
    .slice(0, 500);
  if (!entries.length) return { ok: false, error: 'Nenhum estado de ajuste válido para salvar.' };
  return { ok: true, tweaks: Object.fromEntries(entries) };
}

ipcMain.handle('save-tweak-backup', (event, tweaks) => {
  const normalized = normalizeTweakStates(tweaks);
  if (!normalized.ok) return normalized;

  const state = readAppState();
  state.tweakBackups = Array.isArray(state.tweakBackups) ? state.tweakBackups : [];
  const backup = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    tweaks: normalized.tweaks
  };
  state.tweakBackups.unshift(backup);
  state.tweakBackups = state.tweakBackups.slice(0, 20);
  writeAppState(state);
  return { ok: true, backup };
});

ipcMain.handle('ensure-initial-tweak-backup', (event, tweaks) => {
  const state = readAppState();
  const current = state.initialTweakBackup;
  if (
    current &&
    typeof current.id === 'string' &&
    /^[0-9a-f-]{36}$/i.test(current.id) &&
    typeof current.createdAt === 'string' &&
    current.tweaks &&
    typeof current.tweaks === 'object' &&
    !Array.isArray(current.tweaks)
  ) {
    return { ok: true, backup: current, created: false };
  }
  const normalized = normalizeTweakStates(tweaks);
  if (!normalized.ok) return normalized;
  const backup = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    tweaks: normalized.tweaks
  };
  state.initialTweakBackup = backup;
  writeAppState(state);
  return { ok: true, backup, created: true };
});

ipcMain.handle('get-initial-tweak-backup', () => {
  const backup = readAppState().initialTweakBackup;
  return backup &&
    typeof backup.id === 'string' &&
    /^[0-9a-f-]{36}$/i.test(backup.id) &&
    typeof backup.createdAt === 'string' &&
    backup.tweaks &&
    typeof backup.tweaks === 'object' &&
    !Array.isArray(backup.tweaks)
    ? backup
    : null;
});

ipcMain.handle('get-tweak-backups', () => {
  const state = readAppState();
  return Array.isArray(state.tweakBackups)
    ? state.tweakBackups.filter(backup =>
      backup &&
      typeof backup.id === 'string' &&
      /^[0-9a-f-]{36}$/i.test(backup.id) &&
      typeof backup.createdAt === 'string' &&
      backup.tweaks &&
      typeof backup.tweaks === 'object' &&
      !Array.isArray(backup.tweaks)
    )
    : [];
});

ipcMain.handle('clear-tweak-backups', () => {
  const state = readAppState();
  state.tweakBackups = [];
  writeAppState(state);
  return { ok: true };
});

ipcMain.handle('open-system-protection', async () => {
  const windowsDirectory = process.env.WINDIR || 'C:\\Windows';
  const protectionApp = path.join(windowsDirectory, 'System32', 'SystemPropertiesProtection.exe');
  const error = await shell.openPath(protectionApp);
  return error ? { ok: false, error } : { ok: true };
});

ipcMain.handle('save-correction-history', (event, correction) => {
  const state = readAppState();
  state.corrections = Array.isArray(state.corrections) ? state.corrections : [];
  state.corrections.unshift({
    id: correction?.id || Date.now().toString(),
    title: correction?.title || 'Correção',
    category: correction?.category || 'Sistema',
    success: Boolean(correction?.success),
    createdAt: correction?.createdAt || new Date().toISOString()
  });
  state.corrections = state.corrections.slice(0, 100);
  writeAppState(state);
  return state.corrections;
});

ipcMain.handle('get-correction-history', () => {
  const state = readAppState();
  return Array.isArray(state.corrections) ? state.corrections : [];
});

ipcMain.handle('save-game-state', (event, gameState) => {
  const state = readAppState();
  state.games = {
    library: Array.isArray(gameState?.library) ? gameState.library : [],
    preferences: gameState?.preferences && typeof gameState.preferences === 'object' ? gameState.preferences : {},
    trackedExecutables: Array.isArray(gameState?.trackedExecutables) ? gameState.trackedExecutables : [],
    updatedAt: new Date().toISOString()
  };
  writeAppState(state);
  return state.games;
});
