const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const { exec, execFile, spawn } = require('child_process');
const os = require('os');
const fs = require('fs');
const net = require('net');
const dns = require('dns');
const crypto = require('crypto');
const vm = require('vm');
const { average, scoreFromDuration, variationPercent, benchmarkPhaseProgress } = require('./benchmark-utils');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 840,
    minWidth: 1150,
    minHeight: 720,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    backgroundMaterial: 'acrylic',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('index.html');
}

app.whenReady().then(() => {
  createWindow();
  startFastSensors();
});
app.on('before-quit', stopFastSensors);
app.on('window-all-closed', () => {
  stopFastSensors();
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.on('win-min', () => mainWindow?.minimize());
ipcMain.on('win-max', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize();
  else mainWindow?.maximize();
});
ipcMain.on('win-close', () => mainWindow?.close());

function runCmd(cmd) {
  return new Promise((resolve) => {
    exec(cmd, { windowsHide: true, timeout: 10 * 60 * 1000, maxBuffer: 1024 * 1024 * 25 }, (error, stdout, stderr) => {
      resolve({
        ok: !error,
        stdout: (stdout || '').trim(),
        stderr: (error?.code === 'ETIMEDOUT'
          ? 'Tempo limite excedido após 10 minutos.'
          : (stderr || '').trim())
      });
    });
  });
}

function runExecFile(file, args = []) {
  return new Promise((resolve) => {
    execFile(file, args, { windowsHide: true, timeout: 10 * 60 * 1000, maxBuffer: 1024 * 1024 * 25 }, (error, stdout, stderr) => {
      resolve({
        ok: !error,
        stdout: (stdout || '').trim(),
        stderr: (error?.code === 'ETIMEDOUT'
          ? 'Tempo limite excedido após 10 minutos.'
          : (stderr || '').trim())
      });
    });
  });
}

function runPowerShellScript(script) {
  const scriptWithQuietProgress = "$ProgressPreference = 'SilentlyContinue'\n" + script;
  const encoded = Buffer.from(scriptWithQuietProgress, 'utf16le').toString('base64');
  return runExecFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded]);
}

ipcMain.handle('get-elevation-status', async () => {
  const res = await runCmd('powershell -NoProfile -Command "$identity=[Security.Principal.WindowsIdentity]::GetCurrent(); $principal=New-Object Security.Principal.WindowsPrincipal($identity); [PSCustomObject]@{administrator=$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator);username=$identity.Name} | ConvertTo-Json -Compress"');
  try {
    return JSON.parse(res.stdout || '{}');
  } catch {
    return { administrator: false, username: os.userInfo().username };
  }
});

const appStatePath = path.join(app.getPath('userData'), 'felipefps-state.json');

function readAppState() {
  const defaults = {
    preferences: {
      glassOpacity: '0.84',
      navPosition: 'top',
      compactMode: false,
      lastPage: 'inicio'
    },
    operationHistory: [],
    hardware: null,
    tweaks: {},
    games: {
      library: [],
      preferences: {},
      trackedExecutables: [],
      updatedAt: null
    }
  };
  try {
    if (!fs.existsSync(appStatePath)) return defaults;
    const saved = JSON.parse(fs.readFileSync(appStatePath, 'utf8'));
    return {
      ...defaults,
      ...saved,
      preferences: { ...defaults.preferences, ...(saved.preferences || {}) },
      operationHistory: Array.isArray(saved.operationHistory) ? saved.operationHistory : [],
      tweaks: saved.tweaks && typeof saved.tweaks === 'object' && !Array.isArray(saved.tweaks) ? saved.tweaks : {},
      games: {
        ...defaults.games,
        ...(saved.games && typeof saved.games === 'object' && !Array.isArray(saved.games) ? saved.games : {})
      }
    };
  } catch {
    return defaults;
  }
}

function writeAppState(state) {
  fs.mkdirSync(path.dirname(appStatePath), { recursive: true });
  fs.writeFileSync(appStatePath, JSON.stringify(state, null, 2), 'utf8');
}

ipcMain.handle('run-real-benchmark', async (event, gpuRoundMs) => {
  const roundCount = 3;
  const validGpuRounds = Array.isArray(gpuRoundMs) &&
    gpuRoundMs.length === roundCount &&
    gpuRoundMs.every(value => Number.isFinite(value) && value > 0 && value <= 60000);
  if (gpuRoundMs != null && !validGpuRounds) {
    throw new Error('As medições de GPU recebidas são inválidas.');
  }
  const gpuMeasurements = validGpuRounds ? gpuRoundMs : [];
  const cpuMeasurements = [];
  const memoryMeasurements = [];
  const diskMeasurements = [];
  const diskWriteMeasurements = [];
  const diskReadMeasurements = [];
  let memoryChecksum = 0;
  const sendProgress = (stage, round, percentage) => {
    if (!event.sender.isDestroyed()) {
      event.sender.send('benchmark-progress', { stage, round, totalRounds: roundCount, percentage });
    }
  };
  for (let round = 0; round < roundCount; round++) {
    sendProgress('CPU', round + 1, benchmarkPhaseProgress(round, 0, roundCount));
    const cpuStart = process.hrtime.bigint();
    let cpuValue = 0;
    for (let i = 0; i < 900000; i++) {
      cpuValue = (cpuValue + i * 17) % 1000000007;
    }
    cpuMeasurements.push(Number(process.hrtime.bigint() - cpuStart) / 1e6);

    sendProgress('memória', round + 1, benchmarkPhaseProgress(round, 1, roundCount));
    const memoryStart = process.hrtime.bigint();
    const blocks = [];
    for (let i = 0; i < 120; i++) {
      const block = Buffer.allocUnsafe(1024 * 1024);
      block.fill((i + round) % 251);
      blocks.push(block);
    }
    for (const block of blocks) {
      memoryChecksum = (memoryChecksum + block[0] + block[block.length - 1]) % 1000000007;
    }
    memoryMeasurements.push(Number(process.hrtime.bigint() - memoryStart) / 1e6);
    blocks.length = 0;

    sendProgress('armazenamento', round + 1, benchmarkPhaseProgress(round, 2, roundCount));
    const diskDir = app.getPath('temp');
    const diskFile = path.join(diskDir, 'felipefps-benchmark-' + Date.now() + '-' + round + '.bin');
    const payload = Buffer.alloc(8 * 1024 * 1024, 127);
    const diskStart = process.hrtime.bigint();
    try {
      fs.writeFileSync(diskFile, payload);
      const writeMs = Number(process.hrtime.bigint() - diskStart) / 1e6;
      diskWriteMeasurements.push(writeMs > 0 ? 8 / (writeMs / 1000) : null);

      const readStart = process.hrtime.bigint();
      fs.readFileSync(diskFile);
      const readMs = Number(process.hrtime.bigint() - readStart) / 1e6;
      diskReadMeasurements.push(readMs > 0 ? 8 / (readMs / 1000) : null);
    } finally {
      if (fs.existsSync(diskFile)) fs.unlinkSync(diskFile);
    }
    diskMeasurements.push(Number(process.hrtime.bigint() - diskStart) / 1e6);
  }

  const metrics = await getMetricsSnapshot();
  const cpuMs = average(cpuMeasurements);
  const memoryMs = average(memoryMeasurements);
  const gpuMs = average(gpuMeasurements);
  const diskMs = average(diskMeasurements);
  const cpuScore = scoreFromDuration(cpuMs, 100000);
  const memoryScore = scoreFromDuration(memoryMs, 50000);
  const gpuScore = scoreFromDuration(gpuMs, 100000);
  const diskScore = scoreFromDuration(diskMs, 1000);
  const scoreParts = [cpuScore, gpuScore, memoryScore].filter(Number.isFinite);
  const variation = average([
    variationPercent(cpuMeasurements),
    variationPercent(gpuMeasurements),
    variationPercent(memoryMeasurements)
  ]);

  const state = readAppState();
  state.benchmarks = Array.isArray(state.benchmarks) ? state.benchmarks : [];
  const result = {
    label: 'v2 • ' + new Date().toLocaleString('pt-BR') + ' • Teste ' + (state.benchmarks.length + 1),
    createdAt: new Date().toISOString(),
    kind: 'real',
    benchmarkVersion: 2,
    roundCount,
    cpuRoundMs: cpuMeasurements.map(value => Number(value.toFixed(2))),
    gpuRoundMs: gpuMeasurements.map(value => Number(value.toFixed(2))),
    memoryRoundMs: memoryMeasurements.map(value => Number(value.toFixed(2))),
    cpuMs: cpuMs == null ? null : Number(cpuMs.toFixed(2)),
    cpuScore,
    gpuMs: gpuMs == null ? null : Number(gpuMs.toFixed(2)),
    gpuScore,
    memoryMs: memoryMs == null ? null : Number(memoryMs.toFixed(2)),
    memoryScore,
    memoryChecksum,
    diskMs: diskMs == null ? null : Number(diskMs.toFixed(2)),
    diskWriteMBs: average(diskWriteMeasurements),
    diskReadMBs: average(diskReadMeasurements),
    diskScore,
    variationPct: variation,
    gpuAvailable: validGpuRounds,
    ramPct: metrics.ramPct,
    cpuUsage: metrics.cpu,
    gpuUsage: metrics.gpu,
    total: scoreParts.length ? Math.round(average(scoreParts)) : null
  };

  state.benchmarks.unshift(result);
  state.benchmarks = state.benchmarks.slice(0, 20);
  writeAppState(state);
  return result;
});

ipcMain.handle('get-benchmark-history', () => {
  const state = readAppState();
  return Array.isArray(state.benchmarks) ? state.benchmarks : [];
});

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
  const result = await dialog.showSaveDialog(mainWindow, {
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
  const result = await dialog.showOpenDialog(mainWindow, {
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

const allowedUninstallCommands = new Set();
let cachedCatalogCommands = null;

function getAllowedCatalogCommands() {
  if (cachedCatalogCommands) return cachedCatalogCommands;
  const commands = new Set([
    'ipconfig /flushdns',
    'sfc /scannow',
    'DISM /Online /Cleanup-Image /RestoreHealth',
    'DISM /Online /Cleanup-Image /RestoreHealth && sfc /scannow',
    'netsh winsock reset && netsh int ip reset',
    'net stop spooler && del /q /f "%systemroot%\\System32\\spool\\PRINTERS\\*.*" && net start spooler',
    'powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61'
  ]);
  const ctx = vm.createContext({ window: {}, iconSvg: () => '' });
  for (const file of ['tela-otimizacao.js', 'tela-analise-correcoes.js']) {
    try {
      const fullPath = path.join(__dirname, file);
      if (fs.existsSync(fullPath)) {
        vm.runInContext(fs.readFileSync(fullPath, 'utf8'), ctx);
      }
    } catch {}
  }
  for (const tw of (ctx.window.TweaksDB || [])) {
    if (tw.onCmd) commands.add(String(tw.onCmd).trim());
    if (tw.offCmd) commands.add(String(tw.offCmd).trim());
  }
  for (const corr of (ctx.window.CorrecoesDB || [])) {
    if (corr.cmd) commands.add(String(corr.cmd).trim());
  }
  cachedCatalogCommands = commands;
  return commands;
}

ipcMain.handle('exec-command', async (event, command) => {
  if (typeof command !== 'string' || !command.trim()) {
    return { ok: false, stdout: '', stderr: 'Comando vazio ou inválido.' };
  }
  if (command.length > 16000) {
    return { ok: false, stdout: '', stderr: 'Comando excede o limite permitido.' };
  }
  const trimmed = command.trim();

  if (trimmed === 'taskmgr.exe') {
    const child = spawn('taskmgr.exe', [], { detached: true, windowsHide: false, stdio: 'ignore' });
    child.unref();
    return { ok: true, stdout: '', stderr: '' };
  }

  const powerSetActive = trimmed.match(/^powercfg \/setactive ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
  if (powerSetActive) {
    return await runExecFile('powercfg.exe', ['/setactive', powerSetActive[1]]);
  }

  const defragMatch = trimmed.match(/^defrag ([A-Z]:) \/O$/i);
  if (defragMatch) {
    return await runExecFile('defrag.exe', [defragMatch[1].toUpperCase(), '/O']);
  }

  const scStateMatch = trimmed.match(/^sc (start|stop) "([A-Za-z0-9_.\-$ ]{1,128})"$/);
  if (scStateMatch) {
    return await runExecFile('sc.exe', [scStateMatch[1], scStateMatch[2]]);
  }

  const scConfigMatch = trimmed.match(/^sc config "([A-Za-z0-9_.\-$ ]{1,128})" start= (auto|demand|disabled)$/);
  if (scConfigMatch) {
    return await runExecFile('sc.exe', ['config', scConfigMatch[1], 'start=', scConfigMatch[2]]);
  }

  const checkpointMatch = trimmed.match(/^powershell -NoProfile -Command "Checkpoint-Computer -Description '(FelipeFPS_1Click_Backup|FelipeFPS_Backup)' -RestorePointType 'MODIFY_SETTINGS'"$/);
  if (checkpointMatch) {
    return await runPowerShellScript(`Checkpoint-Computer -Description '${checkpointMatch[1]}' -RestorePointType 'MODIFY_SETTINGS' -ErrorAction Stop`);
  }

  const restoreMatch = trimmed.match(/^powershell -NoProfile -Command "Restore-Computer -RestorePoint (\d+) -Confirm:\$false -ErrorAction Stop"$/);
  if (restoreMatch) {
    const seq = Number(restoreMatch[1]);
    if (!Number.isSafeInteger(seq) || seq <= 0) {
      return { ok: false, stdout: '', stderr: 'Ponto de restauração inválido.' };
    }
    return await runPowerShellScript(`Restore-Computer -RestorePoint ${seq} -Confirm:$false -ErrorAction Stop`);
  }

  if (getAllowedCatalogCommands().has(trimmed) || allowedUninstallCommands.has(trimmed)) {
    return await runCmd(trimmed);
  }

  return { ok: false, stdout: '', stderr: 'Comando não autorizado.' };
});

ipcMain.handle('open-windows-settings', async (event, uri) => {
  const allowedSettings = new Set(['ms-settings:display', 'ms-settings:display-advancedgraphics']);
  if (typeof uri !== 'string' || !allowedSettings.has(uri)) {
    return { ok: false, error: 'Atalho de configuração não permitido.' };
  }
  try {
    await shell.openExternal(uri);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error?.message || 'Não foi possível abrir as configurações.' };
  }
});

ipcMain.handle('apply-live-boost', async (event, request) => {
  const pid = Number(request?.pid);
  const boostPriority = Boolean(request?.boostPriority);
  const flushDns = Boolean(request?.flushDns);
  const actions = [];

  if (boostPriority && Number.isSafeInteger(pid) && pid > 0) {
    const prioRes = await runPowerShellScript(`
$ErrorActionPreference = 'Stop'
$proc = Get-Process -Id ${pid} -ErrorAction Stop
$proc.PriorityClass = 'High'
`);
    if (!prioRes.ok) {
      return { ok: false, error: prioRes.stderr || 'Não foi possível elevar a prioridade do processo.' };
    }
    actions.push('prioridade alta no jogo');
  }

  if (flushDns) {
    const dnsRes = await runExecFile('ipconfig.exe', ['/flushdns']);
    if (!dnsRes.ok) {
      return { ok: false, error: dnsRes.stderr || 'Não foi possível limpar o cache DNS.' };
    }
    actions.push('cache DNS limpo');
  }

  return { ok: true, actions };
});

ipcMain.handle('get-hardware', async () => {
  const cpuRes = await runCmd('powershell -NoProfile -Command "(Get-CimInstance Win32_Processor | Select-Object -First 1).Name"');
  const totalRam = (os.totalmem() / (1024 ** 3)).toFixed(0);
  const gpuRes = await runCmd('powershell -NoProfile -Command "Get-CimInstance Win32_VideoController | Where-Object {$_.Name -notlike \'*Basic*\'} | Select-Object -First 1 Name,CurrentRefreshRate,MaxRefreshRate,CurrentHorizontalResolution,CurrentVerticalResolution | ConvertTo-Json -Compress"');
  const osRes = await runCmd('powershell -NoProfile -Command "(Get-CimInstance Win32_OperatingSystem).Caption"');
  const biosRes = await runCmd('powershell -NoProfile -Command "(Get-CimInstance Win32_BIOS | Select-Object -First 1).SMBIOSBIOSVersion"');
  const boardRes = await runCmd('powershell -NoProfile -Command "(Get-CimInstance Win32_BaseBoard | Select-Object -First 1).Manufacturer + \' \' + (Get-CimInstance Win32_BaseBoard | Select-Object -First 1).Product"');
  const uptimeHours = Math.round((os.uptime() / 3600) * 10) / 10;
  let gpuInfo = {};
  try { gpuInfo = JSON.parse(gpuRes.stdout || '{}') || {}; } catch {}
  const resolution = gpuInfo.CurrentHorizontalResolution && gpuInfo.CurrentVerticalResolution
    ? `${gpuInfo.CurrentHorizontalResolution}x${gpuInfo.CurrentVerticalResolution}`
    : null;
  return {
    cpu: (cpuRes.stdout || os.cpus()[0]?.model || 'Processador').trim(),
    gpu: (gpuInfo.Name || 'Placa de Vídeo').trim(),
    refreshRate: Number.isFinite(Number(gpuInfo.CurrentRefreshRate)) && Number(gpuInfo.CurrentRefreshRate) > 0
      ? Number(gpuInfo.CurrentRefreshRate) : null,
    maxRefreshRate: Number.isFinite(Number(gpuInfo.MaxRefreshRate)) && Number(gpuInfo.MaxRefreshRate) > 0
      ? Number(gpuInfo.MaxRefreshRate) : null,
    resolution,
    ram: totalRam,
    os: (osRes.stdout || 'Windows').trim(),
    hostname: os.hostname(),
    bios: (biosRes.stdout || 'Não informado').trim(),
    motherboard: (boardRes.stdout || 'Não informada').trim(),
    uptimeHours: Number.isFinite(uptimeHours) ? uptimeHours : null
  };
});

ipcMain.handle('get-diagnostic-inventory', async () => {
  const script = '$cpu=Get-CimInstance Win32_Processor | Select-Object -First 1 Name,MaxClockSpeed,NumberOfCores,NumberOfLogicalProcessors,L2CacheSize,L3CacheSize; $bios=Get-CimInstance Win32_BIOS | Select-Object -First 1 Manufacturer,SMBIOSBIOSVersion,ReleaseDate; $board=Get-CimInstance Win32_BaseBoard | Select-Object -First 1 Manufacturer,Product,SerialNumber; $memory=Get-CimInstance Win32_PhysicalMemory | Select-Object Manufacturer,PartNumber,Capacity,Speed; $gpu=Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion,DriverDate; $disk=Get-CimInstance Win32_DiskDrive | Select-Object Model,SerialNumber,InterfaceType,Size,MediaType,Status,HealthStatus; $os=Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,BuildNumber,OSArchitecture,LastBootUpTime; [PSCustomObject]@{cpu=$cpu;bios=$bios;board=$board;memory=$memory;gpu=$gpu;disk=$disk;os=$os} | ConvertTo-Json -Compress -Depth 5';
  const res = await runCmd('powershell -NoProfile -Command "' + script.replace(/"/g, '\\"').replace(/\r?\n/g, ';') + '"');
  try {
    const parsed = JSON.parse(res.stdout || '{}');
    return parsed;
  } catch {
    return {};
  }
});

ipcMain.handle('get-disk-diagnostics', async () => {
  return await getDiskSnapshot();
});

async function getRealWindowsCpuPct() {
  const res = await runCmd('powershell -NoProfile -Command "[math]::Round((Get-Counter \'\\Processor Information(_Total)\\% Processor Utility\').CounterSamples[0].CookedValue)"');
  const val = parseInt((res.stdout || '').trim(), 10);
  if (!isNaN(val)) return Math.max(1, Math.min(100, val));
  return 15;
}

async function getRealWindowsGpuPct() {
  const res = await runCmd('powershell -NoProfile -Command "$s=(Get-Counter \'\\GPU Engine(*)\\Utilization Percentage\' -ErrorAction SilentlyContinue).CounterSamples; if($s){[math]::Round((($s | Measure-Object -Property CookedValue -Maximum).Maximum),0)}"');
  const val = parseInt((res.stdout || '').trim(), 10);
  if (!isNaN(val)) return Math.max(0, Math.min(100, val));
  return null;
}

async function getMetricsSnapshot() {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const ramPct = Math.round(((totalMem - freeMem) / totalMem) * 100);
  const cpu = await getRealWindowsCpuPct();
  const gpu = await getRealWindowsGpuPct();
  return { ramPct, cpu, gpu };
}

async function getDiskSnapshot() {
  const script = '$volumes=Get-Volume -ErrorAction SilentlyContinue | Where-Object {$_.DriveLetter -and $_.Size -gt 0} | ForEach-Object { $size=[double]$_.Size; $free=[double]$_.SizeRemaining; [PSCustomObject]@{DeviceID=(($_.DriveLetter)+":");VolumeName=$_.FileSystemLabel;FileSystem=$_.FileSystem;UsedGB=[math]::Round(($size-$free)/1GB,1);TotalGB=[math]::Round($size/1GB,1);FreeGB=[math]::Round($free/1GB,1);Pct=if($size -gt 0){[math]::Round((($size-$free)/$size)*100)}else{$null}} }; $physical=Get-CimInstance Win32_DiskDrive | Select-Object Model,InterfaceType,@{Name="SizeGB";Expression={if($_.Size -and $_.Size -gt 0){[math]::Round($_.Size/1GB,1)}else{$null}}},Status,MediaType; [PSCustomObject]@{volumes=$volumes;physical=$physical} | ConvertTo-Json -Compress -Depth 5';
  const res = await runCmd('powershell -NoProfile -Command "' + script.replace(/"/g, '\\"') + '"');
  try {
    const parsed = JSON.parse(res.stdout || '{}');
    const volumes = parsed.volumes ? (Array.isArray(parsed.volumes) ? parsed.volumes : [parsed.volumes]) : [];
    const physical = parsed.physical ? (Array.isArray(parsed.physical) ? parsed.physical : [parsed.physical]) : [];
    return {
      volumes: volumes.map(v => ({
        ...v,
        UsedGB: v.UsedGB > 0 ? v.UsedGB : (v.Pct == null ? null : v.UsedGB),
        FreeGB: v.FreeGB >= 0 ? v.FreeGB : null,
        TotalGB: v.TotalGB > 0 ? v.TotalGB : null,
        Pct: v.Pct != null ? v.Pct : null,
        SizeGB: v.TotalGB
      })),
      physical
    };
  } catch {
    return { volumes: [], physical: [] };
  }
}

let cachedDiskSnapshot = null;
let cachedDiskSnapshotAt = 0;
const DISK_CACHE_TTL_MS = 15000;

async function getCachedDiskSnapshot() {
  const now = Date.now();
  if (cachedDiskSnapshot && (now - cachedDiskSnapshotAt) < DISK_CACHE_TTL_MS) {
    return cachedDiskSnapshot;
  }
  cachedDiskSnapshot = await getDiskSnapshot();
  cachedDiskSnapshotAt = Date.now();
  return cachedDiskSnapshot;
}

ipcMain.handle('get-running-procs', async () => {
  const res = await runCmd('tasklist /FO CSV /NH');
  const names = [];
  for (const line of (res.stdout || '').split(/\r?\n/)) {
    const m = line.match(/^"([^"]+)"/);
    if (m) names.push(m[1].replace(/\.exe$/i, ''));
  }
  return Array.from(new Set(names));
});

ipcMain.handle('get-live-game-status', async (event, tracked) => {
  const res = await runCmd('powershell -NoProfile -Command "$p=Get-CimInstance Win32_Process | Where-Object {$_.ExecutablePath}; $p | Select-Object Name,ProcessId,ExecutablePath | ConvertTo-Json -Compress"');
  let processes = [];
  try {
    const parsed = JSON.parse(res.stdout || '[]');
    processes = Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return { detected: null, processes: [] };
  }

  const names = Array.isArray(tracked) ? tracked : [];
  const knownGames = {
    'PUBG: BATTLEGROUNDS': ['TslGame'],
    'Counter-Strike 2': ['cs2'],
    'VALORANT': ['VALORANT-Win64-Shipping'],
    'Fortnite': ['FortniteClient-Win64-Shipping']
  };
  for (const [gameName, executables] of Object.entries(knownGames)) {
    for (const executable of executables) {
      const hit = processes.find(p =>
        (p.Name || '').replace(/\.exe$/i, '').toLowerCase() === executable.toLowerCase()
      );
      if (hit) return { detected: gameName, executable: executable, processId: hit.ProcessId, processes };
    }
  }

  for (const name of names) {
    const clean = String(name).replace(/\.exe$/i, '').trim();
    const hit = processes.find(p =>
      (p.Name || '').replace(/\.exe$/i, '').toLowerCase() === clean.toLowerCase()
    );
    if (hit) return { detected: clean, executable: clean, processId: hit.ProcessId, processes };
  }
  return { detected: null, processes };
});

ipcMain.handle('get-installed-games', async () => {
  const games = [];
  const seen = new Set();
  const addGame = (name, store, executable = '', installLocation = '') => {
    const cleanName = (name || '').trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!seen.has(key)) {
      seen.add(key);
      games.push({ name: cleanName, store, executable, installLocation });
    }
  };

  const steamRoots = [
    'C:\\Program Files (x86)\\Steam',
    'C:\\Program Files\\Steam',
    path.join(process.env.LOCALAPPDATA || '', 'Steam'),
    'F:\\Steam'
  ];
  const steamReg = await runCmd('powershell -NoProfile -Command "$out=@(); @(\'HKCU:\\SOFTWARE\\Valve\\Steam\',\'HKLM:\\SOFTWARE\\WOW6432Node\\Valve\\Steam\',\'HKLM:\\SOFTWARE\\Valve\\Steam\') | ForEach-Object { if(Test-Path $_){ $p=Get-ItemProperty $_ -ErrorAction SilentlyContinue; if($p.SteamPath){$out += $p.SteamPath}; if($p.InstallPath){$out += $p.InstallPath} } }; $out | Select-Object -Unique | ConvertTo-Json -Compress"');
  try {
    const parsed = JSON.parse(steamReg.stdout || '[]');
    for (const root of (Array.isArray(parsed) ? parsed : [parsed])) if (root) steamRoots.push(root);
  } catch {}

  for (const steamRoot of Array.from(new Set(steamRoots))) {
    if (!steamRoot || !fs.existsSync(steamRoot)) continue;
    const libraries = [steamRoot];
    const libraryFile = path.join(steamRoot, 'config', 'libraryfolders.vdf');
    if (fs.existsSync(libraryFile)) {
      try {
        const text = fs.readFileSync(libraryFile, 'utf8');
        for (const match of text.matchAll(/"path"\s+"([^"]+)"/gi)) {
          if (match[1]) libraries.push(match[1].replace(/\\\\/g, '\\'));
        }
      } catch {}
    }
    for (const library of Array.from(new Set(libraries))) {
      const manifestDir = path.join(library, 'steamapps');
      if (!fs.existsSync(manifestDir)) continue;
      try {
        for (const file of fs.readdirSync(manifestDir)) {
          if (!/^appmanifest_\d+\.acf$/i.test(file)) continue;
          const text = fs.readFileSync(path.join(manifestDir, file), 'utf8');
          const name = text.match(/"name"\s+"([^"]+)"/i)?.[1];
          const appId = text.match(/"appid"\s+"([^"]+)"/i)?.[1];
          if (name && !/redistribut|dedicated server|software development kit|common redistribut/i.test(name)) {
            addGame(name, 'Steam', appId ? 'steam://rungameid/' + appId : '', manifestDir);
          }
        }
      } catch {}
    }
  }

  const epicManifest = path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
  if (fs.existsSync(epicManifest)) {
    try {
      for (const file of fs.readdirSync(epicManifest)) {
        if (!file.toLowerCase().endsWith('.item')) continue;
        try {
          const manifest = JSON.parse(fs.readFileSync(path.join(epicManifest, file), 'utf8'));
          if (manifest.DisplayName) {
            const executable = manifest.InstallLocation && manifest.LaunchExecutable
              ? path.join(manifest.InstallLocation, manifest.LaunchExecutable)
              : '';
            addGame(manifest.DisplayName, 'Epic', executable, manifest.InstallLocation || '');
          }
        } catch {}
      }
    } catch {}
  }

  const gogRes = await runCmd('powershell -NoProfile -Command "@(\'HKLM:\\SOFTWARE\\WOW6432Node\\GOG.com\\Games\',\'HKLM:\\SOFTWARE\\GOG.com\\Games\') | Where-Object { Test-Path $_ } | ForEach-Object { Get-ChildItem $_ -ErrorAction SilentlyContinue | ForEach-Object { $p=Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue; [PSCustomObject]@{name=if($p.gamename){$p.gamename}else{$_.PSChildName};executable=$p.PATH;location=$p.Path} } } | ConvertTo-Json -Compress"');
  try {
    const parsed = JSON.parse(gogRes.stdout || '[]');
    for (const g of (Array.isArray(parsed) ? parsed : [parsed])) addGame(g.name, 'GOG', g.executable || '', g.location || '');
  } catch {}

  const riotInstalls = path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'Riot Games', 'RiotClientInstalls.json');
  if (fs.existsSync(riotInstalls)) {
    try {
      const riot = JSON.parse(fs.readFileSync(riotInstalls, 'utf8'));
      const assoc = riot?.associated_client && typeof riot.associated_client === 'object' ? riot.associated_client : {};
      for (const [installDir, clientExe] of Object.entries(assoc)) {
        const cleanDir = String(installDir || '').replace(/[\\/]+$/, '');
        const gameName = path.basename(cleanDir);
        if (gameName) addGame(gameName, 'Riot', typeof clientExe === 'string' ? clientExe : '', cleanDir);
      }
    } catch {}
  }

  const ubisoftRes = await runPowerShellScript(`
$roots = @('HKLM:\\SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher\\Installs', 'HKLM:\\SOFTWARE\\Ubisoft\\Launcher\\Installs')
$items = foreach ($root in $roots) {
  if (Test-Path $root) {
    Get-ChildItem $root -ErrorAction SilentlyContinue | ForEach-Object {
      $p = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue
      if ($p.InstallDir) {
        [PSCustomObject]@{ name = Split-Path ($p.InstallDir.TrimEnd('\\','/')) -Leaf; location = $p.InstallDir }
      }
    }
  }
}
$items | ConvertTo-Json -Compress
`);
  if (ubisoftRes.ok && ubisoftRes.stdout) {
    try {
      const parsed = JSON.parse(ubisoftRes.stdout);
      for (const u of (Array.isArray(parsed) ? parsed : [parsed])) addGame(u.name, 'Ubisoft', '', u.location || '');
    } catch {}
  }

  return games.sort((a, b) => a.store.localeCompare(b.store) || a.name.localeCompare(b.name));
});

ipcMain.handle('launch-installed-game', async (event, game) => {
  if (!game) return { ok: false };
  if (typeof game.executable === 'string' && game.executable.trim()) {
    if (/^steam:\/\/rungameid\/\d+$/i.test(game.executable.trim())) {
      const match = game.executable.trim().match(/rungameid\/(\d+)/i);
      if (!match) return { ok: false };

      const steamRoots = [
        'C:\\Program Files (x86)\\Steam',
        'C:\\Program Files\\Steam',
        path.join(process.env.LOCALAPPDATA || '', 'Steam'),
        'F:\\Steam'
      ];
      const steamReg = await runCmd('powershell -NoProfile -Command "@(\'HKCU:\\SOFTWARE\\Valve\\Steam\',\'HKLM:\\SOFTWARE\\WOW6432Node\\Valve\\Steam\',\'HKLM:\\SOFTWARE\\Valve\\Steam\') | ForEach-Object { if(Test-Path $_){ $p=Get-ItemProperty $_ -ErrorAction SilentlyContinue; if($p.SteamPath){$p.SteamPath}; if($p.InstallPath){$p.InstallPath} } } | Select-Object -Unique | ConvertTo-Json -Compress"');
      try {
        const parsed = JSON.parse(steamReg.stdout || '[]');
        for (const root of (Array.isArray(parsed) ? parsed : [parsed])) if (root) steamRoots.push(root);
      } catch {}

      for (const root of Array.from(new Set(steamRoots))) {
        const steamExe = path.join(root, 'Steam.exe');
        if (fs.existsSync(steamExe)) {
          const child = spawn(steamExe, ['-applaunch', match[1]], {
            detached: true,
            windowsHide: false,
            stdio: 'ignore'
          });
          child.unref();
          return { ok: true };
        }
      }
      return { ok: false };
    }
    const exeExt = path.extname(game.executable).toLowerCase();
    if (['.exe', '.lnk', '.url'].includes(exeExt) && fs.existsSync(game.executable)) {
      const result = await shell.openPath(game.executable);
      return { ok: !result };
    }
  }
  if (typeof game.installLocation === 'string' && game.installLocation && fs.existsSync(game.installLocation)) {
    await shell.openPath(game.installLocation);
    return { ok: true };
  }
  return { ok: false };
});

ipcMain.handle('scan-cleanup', async () => {
  const localApp = process.env.LOCALAPPDATA || '';
  const targets = [
    { id: 'win-temp', cat: 'temporarios', name: 'Arquivos temporários do Windows', desc: 'Arquivos temporários e logs de sessão do usuário.', path: process.env.TEMP },
    { id: 'sys-temp', cat: 'temporarios', name: 'Arquivos temporários do Sistema', desc: 'Temporários globais em C:\\Windows\\Temp.', path: 'C:\\Windows\\Temp' },
    { id: 'wer', cat: 'temporarios', name: 'Relatórios de falhas e erros do Windows', desc: 'Arquivos de despejo e relatórios de diagnóstico.', path: path.join(localApp, 'Microsoft\\Windows\\WER') },
    { id: 'chrome', cat: 'navegadores', name: 'Google Chrome - Cache', desc: 'Somente cache da web (histórico e senhas mantidos).', path: path.join(localApp, 'Google\\Chrome\\User Data\\Default\\Cache') },
    { id: 'edge', cat: 'navegadores', name: 'Microsoft Edge - Cache', desc: 'Cache de páginas e mídia do navegador Edge.', path: path.join(localApp, 'Microsoft\\Edge\\User Data\\Default\\Cache') },
    { id: 'vscode', cat: 'aplicativos', name: 'Visual Studio Code - Cache', desc: 'Cache de interface e extensões.', path: path.join(process.env.APPDATA || '', 'Code\\Cache') },
    { id: 'prefetch', cat: 'sistema', name: 'Cache Prefetch do Windows', desc: 'Dados antigos de pré-carregamento.', path: 'C:\\Windows\\Prefetch' },
    { id: 'dx-cache', cat: 'graficos', name: 'Gráficos de Jogos - DirectX Shader Cache', desc: 'Shaders compilados de jogos DirectX.', path: path.join(localApp, 'D3DSCache') },
    { id: 'amd-cache', cat: 'graficos', name: 'Gráficos de Jogos - AMD Shader Cache', desc: 'Cache de shaders da placa de vídeo AMD.', path: path.join(localApp, 'AMD\\DxCache') }
  ];

  return targets.map(t => {
    let sizeBytes = 0;
    let fileCount = 0;
    try {
      if (t.path && fs.existsSync(t.path)) {
        const scan = (dir, depth = 0) => {
          if (depth > 4) return;
          try {
            for (const name of fs.readdirSync(dir)) {
              try {
                const full = path.join(dir, name);
                const st = fs.statSync(full);
                if (st.isDirectory()) scan(full, depth + 1);
                else if (st.isFile()) { sizeBytes += st.size; fileCount++; }
              } catch {}
            }
          } catch {}
        };
        scan(t.path);
      }
    } catch {}
    return { ...t, sizeMB: (sizeBytes / (1024 * 1024)).toFixed(1), fileCount };
  });
});

ipcMain.handle('clean-target', async (event, folderPath) => {
  if (!folderPath) return { ok: false, stderr: 'Nenhuma pasta informada.' };
  const localApp = process.env.LOCALAPPDATA || '';
  const allowedRoots = [
    process.env.TEMP,
    'C:\\Windows\\Temp',
    path.join(localApp, 'Microsoft\\Windows\\WER'),
    path.join(localApp, 'Google\\Chrome\\User Data\\Default\\Cache'),
    path.join(localApp, 'Microsoft\\Edge\\User Data\\Default\\Cache'),
    path.join(process.env.APPDATA || '', 'Code\\Cache'),
    'C:\\Windows\\Prefetch',
    path.join(localApp, 'D3DSCache'),
    path.join(localApp, 'AMD\\DxCache')
  ].filter(Boolean).map(p => path.resolve(p).toLowerCase());
  const resolved = path.resolve(folderPath).toLowerCase();
  if (!allowedRoots.includes(resolved)) return { ok: false, stderr: 'Pasta fora da lista segura de limpeza.' };
  if (!fs.existsSync(folderPath)) return { ok: true };
  const escapedPath = "'" + folderPath.replace(/'/g, "''") + "'";
  return await runPowerShellScript(`Get-ChildItem -LiteralPath ${escapedPath} -Recurse -Force -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue`);
});

ipcMain.handle('get-services', async () => {
  const res = await runCmd(`powershell -NoProfile -Command "Get-Service | Sort-Object DisplayName | Select-Object Name, DisplayName, @{Name='Status';Expression={$_.Status.ToString()}}, @{Name='StartType';Expression={$_.StartType.ToString()}} | ConvertTo-Json -Compress"`);
  try { return JSON.parse(res.stdout || '[]'); } catch { return []; }
});

ipcMain.handle('get-startup', async () => {
  const script = String.raw`
$items = @(Get-CimInstance Win32_StartupCommand -ErrorAction SilentlyContinue)
$result = foreach ($item in $items) {
  $location = [string]$item.Location
  $approvalPath = $null
  if ($location -match '^(?i)HKU\\(?<sid>S-1-[^\\]+)\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run$') {
    $approvalPath = "Registry::HKEY_USERS\$($Matches.sid)\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run"
  } elseif ($location -match '^(?i)HKU\\(?<sid>S-1-[^\\]+)\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run$') {
    $approvalPath = "Registry::HKEY_USERS\$($Matches.sid)\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run32"
  } elseif ($location -match '^(?i)HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run$') {
    $approvalPath = 'Registry::HKEY_LOCAL_MACHINE\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run'
  } elseif ($location -match '^(?i)HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run$') {
    $approvalPath = 'Registry::HKEY_LOCAL_MACHINE\Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run32'
  }
  $enabled = $true
  if ($approvalPath -and (Test-Path -LiteralPath $approvalPath)) {
    $approvalValue = (Get-Item -LiteralPath $approvalPath).GetValue([string]$item.Name, $null)
    if ($approvalValue -and $approvalValue.Length -gt 0) {
      $enabled = $approvalValue[0] -ne 3 -and $approvalValue[0] -ne 6
    }
  }
  [PSCustomObject]@{
    Name = [string]$item.Name
    Command = [string]$item.Command
    Location = $location
    Enabled = [bool]$enabled
    CanToggle = [bool]$approvalPath
    ApprovalPath = $approvalPath
  }
}
$result | ConvertTo-Json -Compress -Depth 3
`;
  const res = await runPowerShellScript(script);
  if (!res.ok) {
    return { ok: false, error: res.stderr || 'Não foi possível consultar os itens de inicialização.' };
  }
  if (!res.stdout) return [];
  try {
    const data = JSON.parse(res.stdout);
    return Array.isArray(data) ? data : [data];
  } catch (error) {
    return { ok: false, error: 'A resposta dos itens de inicialização era inválida: ' + error.message };
  }
});

ipcMain.handle('set-startup-app-enabled', async (event, request) => {
  const { name, approvalPath, enabled } = request || {};
  const fixedApprovalPaths = new Set([
    'Registry::HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run',
    'Registry::HKEY_LOCAL_MACHINE\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run32'
  ]);
  const isCurrentUserApprovalPath = typeof approvalPath === 'string' &&
    /^Registry::HKEY_USERS\\S-1-\d+(?:-\d+)+\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run(?:32)?$/i.test(approvalPath);
  if (typeof name !== 'string' || !name.trim() || name.length > 256 ||
      typeof enabled !== 'boolean' ||
      (!fixedApprovalPaths.has(approvalPath) && !isCurrentUserApprovalPath)) {
    return { ok: false, stderr: 'Item de inicialização inválido ou sem suporte.' };
  }

  const escapePowerShellLiteral = value => "'" + value.replace(/'/g, "''") + "'";
  const script = String.raw`
$name = ${escapePowerShellLiteral(name)}
$approvalPath = ${escapePowerShellLiteral(approvalPath)}
$itemExists = @(Get-CimInstance Win32_StartupCommand -ErrorAction SilentlyContinue | Where-Object { $_.Name -ceq $name }).Count -gt 0
if (-not $itemExists) { throw 'O item de inicialização não existe mais.' }
if (-not (Test-Path -LiteralPath $approvalPath)) { New-Item -Path $approvalPath -Force | Out-Null }
$state = [byte[]]@(${enabled ? '2' : '3'}, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
New-ItemProperty -LiteralPath $approvalPath -Name $name -PropertyType Binary -Value $state -Force | Out-Null
`;
  return await runPowerShellScript(script);
});

ipcMain.handle('get-apps', async () => {
  const script = [
    '$storeApps = foreach ($p in (Get-AppxPackage -AllUsers -ErrorAction SilentlyContinue | Where-Object { $_.IsFramework -eq $false -and $_.NonRemovable -eq $false })) {',
    '[PSCustomObject]@{',
    '  Name=[string]$p.Name',
    '  Publisher=[string]$p.Publisher',
    '  Version=[string]$p.Version',
    '  Kind="store"',
    '  PackageFullName=[string]$p.PackageFullName',
    '  RemoveCommand=("powershell.exe -NoProfile -Command " + [char]34 + "Remove-AppxPackage -Package " + [char]39 + [string]$p.PackageFullName + [char]39 + " -ErrorAction Stop" + [char]34)',
    '}',
    '}',
    '$roots = @("HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*", "HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*", "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*")',
    '$desktopApps = foreach ($item in (Get-ItemProperty $roots -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -and $_.SystemComponent -ne 1 })) {',
    '$remove = if ($item.QuietUninstallString) { $item.QuietUninstallString } elseif ($item.UninstallString) { $item.UninstallString } else { $null }',
    'if ($remove) {',
    '[PSCustomObject]@{',
    '  Name=[string]$item.DisplayName',
    '  Publisher=[string]$item.Publisher',
    '  Version=[string]$item.DisplayVersion',
    '  Kind="desktop"',
    '  PackageFullName=[string]$item.PSChildName',
    '  RemoveCommand=[string]$remove',
    '}',
    '}',
    '}',
    '$combined = @($storeApps) + @($desktopApps)',
    '$combined = $combined | Sort-Object Kind,Name -Unique',
    '$combined | ConvertTo-Json -Compress -Depth 4'
  ].join('\n');
  const res = await runPowerShellScript(script);
  try {
    const data = JSON.parse(res.stdout || '[]');
    const apps = Array.isArray(data) ? data : [data];
    allowedUninstallCommands.clear();
    for (const item of apps) {
      if (typeof item?.RemoveCommand === 'string' && item.RemoveCommand.trim()) {
        allowedUninstallCommands.add(item.RemoveCommand.trim());
      }
    }
    return apps;
  } catch { return []; }
});

function isValidScheduledTaskPath(taskPath) {
  return typeof taskPath === 'string' &&
    taskPath.length > 1 &&
    taskPath.length <= 512 &&
    taskPath.startsWith('\\') &&
    !/[\u0000-\u001f]/.test(taskPath) &&
    taskPath.split('\\').filter(Boolean).length >= 2;
}

ipcMain.handle('get-scheduled-task-status', async (event, taskPaths) => {
  if (!Array.isArray(taskPaths) || taskPaths.length < 1 || taskPaths.length > 250 ||
    taskPaths.some(taskPath => !isValidScheduledTaskPath(taskPath))) {
    return { ok: false, tasks: [], error: 'A lista de tarefas solicitada é inválida.' };
  }

  const pathsJson = JSON.stringify(taskPaths).replace(/'/g, "''");
  const script = `
$ErrorActionPreference = 'Stop'
$paths = ConvertFrom-Json -InputObject '${pathsJson}'
$results = foreach ($fullPath in $paths) {
  $separator = $fullPath.LastIndexOf('\\')
  $taskFolder = $fullPath.Substring(0, $separator + 1)
  $taskName = $fullPath.Substring($separator + 1)
  $task = Get-ScheduledTask -TaskName $taskName -TaskPath $taskFolder -ErrorAction SilentlyContinue
  if ($null -eq $task) {
    [PSCustomObject]@{ path = $fullPath; exists = $false; enabled = $false; state = 'Missing' }
  } else {
    $state = $task.State.ToString()
    [PSCustomObject]@{ path = $fullPath; exists = $true; enabled = ($state -ne 'Disabled'); state = $state }
  }
}
$results | ConvertTo-Json -Compress
`;
  const result = await runPowerShellScript(script);
  if (!result.ok) {
    return { ok: false, tasks: [], error: result.stderr || 'Não foi possível consultar o Agendador de Tarefas.' };
  }

  try {
    const parsed = JSON.parse(result.stdout || '[]');
    return { ok: true, tasks: Array.isArray(parsed) ? parsed : [parsed] };
  } catch (error) {
    console.error('Falha ao interpretar o status das tarefas agendadas:', error);
    return { ok: false, tasks: [], error: 'O Windows retornou dados inválidos para as tarefas agendadas.' };
  }
});

ipcMain.handle('set-scheduled-task', async (event, request) => {
  if (!request || !isValidScheduledTaskPath(request.path) || typeof request.enabled !== 'boolean') {
    return { ok: false, stderr: 'A tarefa ou o estado solicitado é inválido.' };
  }

  const requestJson = JSON.stringify({ path: request.path, enabled: request.enabled }).replace(/'/g, "''");
  const script = `
$ErrorActionPreference = 'Stop'
$request = ConvertFrom-Json -InputObject '${requestJson}'
$separator = $request.path.LastIndexOf('\\')
$taskFolder = $request.path.Substring(0, $separator + 1)
$taskName = $request.path.Substring($separator + 1)
try {
  $task = Get-ScheduledTask -TaskName $taskName -TaskPath $taskFolder -ErrorAction Stop
  if ($request.enabled) {
    Enable-ScheduledTask -InputObject $task -ErrorAction Stop | Out-Null
  } else {
    Disable-ScheduledTask -InputObject $task -ErrorAction Stop | Out-Null
  }
  Write-Output 'OK'
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
`;
  const result = await runPowerShellScript(script);
  return { ok: result.ok, stderr: result.stderr || '' };
});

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
  const r = await dialog.showOpenDialog(mainWindow, {
    title: 'Importar Plano de Energia (.pow)',
    filters: [{ name: 'Plano de Energia', extensions: ['pow'] }],
    properties: ['openFile']
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, canceled: true };
  return await runExecFile('powercfg.exe', ['/import', r.filePaths[0]]);
});

function isValidDnsIPv4Address(value) {
  return typeof value === 'string' &&
    /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(value);
}

function isValidNetworkInterfaceIndex(value) {
  return Number.isSafeInteger(value) && value > 0;
}

ipcMain.handle('ping-dns', async (event, ip) => {
  if (!isValidDnsIPv4Address(ip)) {
    return { ok: false, ms: null, error: 'Endereço IPv4 inválido.' };
  }

  const resolver = new dns.Resolver({ timeout: 1200, tries: 1 });
  resolver.setServers([ip]);
  const startedAt = process.hrtime.bigint();
  return new Promise(resolve => {
    resolver.resolve4('example.com', (error, addresses) => {
      if (error) {
        resolve({ ok: false, ms: null, error: error.code || 'DNS_QUERY_FAILED' });
        return;
      }
      const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      resolve({
        ok: true,
        ms: Math.round(elapsedMs * 10) / 10,
        answers: Array.isArray(addresses) ? addresses.length : 0
      });
    });
  });
});

ipcMain.handle('get-network-info', async () => {
  const script = `
$ErrorActionPreference = 'Stop'
try {
  $routes = @(Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric, InterfaceMetric)
  $adapter = $null
  if ($routes.Count -gt 0) {
    $adapter = Get-NetAdapter -InterfaceIndex $routes[0].InterfaceIndex -ErrorAction SilentlyContinue
  }
  if ($null -eq $adapter -or $adapter.Status.ToString() -ne 'Up') {
    $adapter = Get-NetAdapter -ErrorAction Stop | Where-Object { $_.Status.ToString() -eq 'Up' } | Select-Object -First 1
  }
  if ($null -eq $adapter) {
    [PSCustomObject]@{ ok = $false; error = 'Nenhum adaptador de rede ativo foi encontrado.'; name = ''; interfaceIndex = $null; dns = @(); gateway = @(); localIp = '' } | ConvertTo-Json -Compress
    exit 0
  }
  $dnsConfig = Get-DnsClientServerAddress -InterfaceIndex $adapter.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue
  $dnsServers = @()
  if ($dnsConfig) { $dnsServers = @($dnsConfig.ServerAddresses) }
  $gateways = @(Get-NetRoute -InterfaceIndex $adapter.ifIndex -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric | Select-Object -ExpandProperty NextHop -Unique)
  $localIp = Get-NetIPAddress -InterfaceIndex $adapter.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty IPAddress
  [PSCustomObject]@{
    ok = $true
    name = $adapter.Name
    description = $adapter.InterfaceDescription
    status = $adapter.Status.ToString()
    interfaceIndex = [int]$adapter.ifIndex
    dns = $dnsServers
    gateway = $gateways
    localIp = $localIp
  } | ConvertTo-Json -Compress
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
`;
  const result = await runPowerShellScript(script);
  if (!result.ok) {
    return { ok: false, error: result.stderr || 'Não foi possível consultar a conexão de rede.' };
  }
  try {
    const info = JSON.parse(result.stdout || '{}');
    if (info && info.ok === true && isValidNetworkInterfaceIndex(info.interfaceIndex)) return info;
    return {
      ok: false,
      error: info?.error || 'O Windows não retornou um adaptador de rede válido.'
    };
  } catch (error) {
    console.error('Falha ao interpretar os dados de rede:', error);
    return { ok: false, error: 'O Windows retornou dados de rede inválidos.' };
  }
});

ipcMain.handle('save-dns-backup', async (event, backup) => {
  if (!backup || typeof backup.adapterName !== 'string' || !backup.adapterName.trim() ||
    !isValidNetworkInterfaceIndex(backup.interfaceIndex) || !Array.isArray(backup.dns) ||
    backup.dns.some(address => !isValidDnsIPv4Address(address))) {
    return { ok: false, error: 'Os dados do backup DNS são inválidos.' };
  }
  const state = readAppState();
  state.networkDnsBackup = {
    adapterName: backup.adapterName,
    interfaceIndex: backup.interfaceIndex,
    dns: backup.dns,
    savedAt: typeof backup.savedAt === 'string' ? backup.savedAt : new Date().toISOString()
  };
  writeAppState(state);
  return { ok: true, backup: state.networkDnsBackup };
});

ipcMain.handle('get-dns-backup', () => readAppState().networkDnsBackup || null);

ipcMain.handle('set-network-dns', async (event, request) => {
  if (!request || !isValidNetworkInterfaceIndex(request.interfaceIndex) ||
    typeof request.adapterName !== 'string' || !request.adapterName.trim() ||
    !Array.isArray(request.servers) || request.servers.length < 1 || request.servers.length > 2 ||
    request.servers.some(address => !isValidDnsIPv4Address(address))) {
    return { ok: false, error: 'O adaptador ou os endereços DNS são inválidos.' };
  }
  const requestJson = JSON.stringify(request).replace(/'/g, "''");
  const script = `
$ErrorActionPreference = 'Stop'
$request = ConvertFrom-Json -InputObject '${requestJson}'
try {
  $adapter = Get-NetAdapter -InterfaceIndex ([int]$request.interfaceIndex) -ErrorAction Stop
  if ($adapter.Name -ne $request.adapterName -or $adapter.Status.ToString() -ne 'Up') {
    throw 'O adaptador selecionado mudou ou não está ativo.'
  }
  Set-DnsClientServerAddress -InterfaceIndex ([int]$request.interfaceIndex) -ServerAddresses ([string[]]$request.servers) -ErrorAction Stop
  Write-Output 'OK'
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
`;
  const result = await runPowerShellScript(script);
  return { ok: result.ok, error: result.stderr || '' };
});

ipcMain.handle('restore-network-dns', async (event, request) => {
  if (!request || !isValidNetworkInterfaceIndex(request.interfaceIndex) ||
    typeof request.adapterName !== 'string' || !request.adapterName.trim() ||
    !Array.isArray(request.servers) || request.servers.length > 2 ||
    request.servers.some(address => !isValidDnsIPv4Address(address))) {
    return { ok: false, error: 'Os dados salvos para restaurar o DNS são inválidos.' };
  }
  const requestJson = JSON.stringify(request).replace(/'/g, "''");
  const script = `
$ErrorActionPreference = 'Stop'
$request = ConvertFrom-Json -InputObject '${requestJson}'
try {
  $adapter = Get-NetAdapter -InterfaceIndex ([int]$request.interfaceIndex) -ErrorAction Stop
  if ($adapter.Name -ne $request.adapterName) {
    throw 'O adaptador salvo não corresponde ao adaptador atual.'
  }
  if ($request.servers.Count -gt 0) {
    Set-DnsClientServerAddress -InterfaceIndex ([int]$request.interfaceIndex) -ServerAddresses ([string[]]$request.servers) -ErrorAction Stop
  } else {
    Set-DnsClientServerAddress -InterfaceIndex ([int]$request.interfaceIndex) -ResetServerAddresses -ErrorAction Stop
  }
  Write-Output 'OK'
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
`;
  const result = await runPowerShellScript(script);
  return { ok: result.ok, error: result.stderr || '' };
});

ipcMain.handle('read-hosts', async () => {
  try { return fs.readFileSync('C:\\Windows\\System32\\drivers\\etc\\hosts', 'utf8'); } catch { return ''; }
});

ipcMain.handle('save-hosts', async (event, content) => {
  if (typeof content !== 'string' || content.includes('\0') || content.length > 1024 * 1024) {
    return { ok: false, error: 'Conteúdo inválido para o arquivo hosts.' };
  }
  const hostsPath = 'C:\\Windows\\System32\\drivers\\etc\\hosts';
  const backupPath = hostsPath + '.felipefps.bak';
  try {
    if (fs.existsSync(hostsPath) && !fs.existsSync(backupPath)) {
      fs.copyFileSync(hostsPath, backupPath);
    }
    fs.writeFileSync(hostsPath, content, 'utf8');
    return { ok: true };
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('get-events', async (event, logName) => {
  const allowedLogs = new Set(['System', 'Application', 'Setup']);
  const safeLog = allowedLogs.has(logName) ? logName : 'System';
  const res = await runPowerShellScript(`Get-WinEvent -LogName '${safeLog}' -MaxEvents 25 -ErrorAction SilentlyContinue | Select-Object TimeCreated, LevelDisplayName, ProviderName, Id, Message | ConvertTo-Json -Compress`);
  try {
    const d = JSON.parse(res.stdout || '[]');
    return Array.isArray(d) ? d : [d];
  } catch { return []; }
});

ipcMain.handle('get-restore-points', async () => {
  const res = await runCmd(`powershell -NoProfile -Command "Get-ComputerRestorePoint | Select-Object SequenceNumber, Description, CreationTime | ConvertTo-Json -Compress"`);
  if (!res.ok) {
    return { ok: false, points: [], error: res.stderr || 'Não foi possível consultar os pontos de restauração.' };
  }
  if (!res.stdout.trim()) return { ok: true, points: [] };
  try {
    const d = JSON.parse(res.stdout || '[]');
    const points = Array.isArray(d) ? d : [d];
    return { ok: true, points: points.filter(point =>
      point &&
      Number.isInteger(Number(point.SequenceNumber)) &&
      Number(point.SequenceNumber) > 0
    ) };
  } catch {
    return { ok: false, points: [], error: 'A resposta dos pontos de restauração não pôde ser interpretada.' };
  }
});

ipcMain.on('open-location', (event, targetPath) => {
  if (typeof targetPath === 'string' && targetPath.trim() && fs.existsSync(targetPath)) {
    shell.showItemInFolder(targetPath);
  }
});
let liveCpu = 0;
let liveGpu = null;
let sensorProcess = null;

function stopFastSensors() {
  if (sensorProcess && !sensorProcess.killed) {
    try {
      sensorProcess.kill();
    } catch {}
  }
  sensorProcess = null;
}

function startFastSensors() {
  if (sensorProcess) return;
  const psScript = [
    "$ErrorActionPreference = 'SilentlyContinue'",
    'while ($true) {',
    '  try {',
    "    $cpu = (Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor -Filter \"Name='_Total'\").PercentProcessorTime",
    '    $gpu = (Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine | Measure-Object -Property UtilizationPercentage -Sum).Sum',
    '    if ($null -eq $gpu) { $gpu = 0 }',
    '    [Console]::Out.WriteLine("SENSOR:$cpu|$gpu")',
    '    [Console]::Out.Flush()',
    '  } catch {}',
    '  Start-Sleep -Milliseconds 1000',
    '}'
  ].join('\n');
  const encoded = Buffer.from(psScript, 'utf16le').toString('base64');
  sensorProcess = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], { windowsHide: true });

  let stdoutBuffer = '';
  sensorProcess.stdout.on('data', (chunk) => {
    stdoutBuffer += chunk.toString();
    const lines = stdoutBuffer.split(/\r?\n/);
    stdoutBuffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.startsWith('SENSOR:')) continue;
      const parts = line.replace('SENSOR:', '').split('|');
      const cv = parseInt(parts[0], 10);
      const gv = Math.round(parseFloat((parts[1] || '0').replace(',', '.')));
      if (!Number.isNaN(cv)) liveCpu = Math.max(0, Math.min(100, cv));
      if (!Number.isNaN(gv)) liveGpu = Math.max(0, Math.min(100, gv));
    }
  });

  sensorProcess.on('error', () => {
    sensorProcess = null;
  });

  sensorProcess.on('exit', () => {
    sensorProcess = null;
  });
}

ipcMain.handle('get-metrics', async () => {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  const ramPct = Math.round((usedMem / totalMem) * 100);

  const taskRes = await runCmd('tasklist /FO CSV /NH');
  const procMap = new Map();
  let totalProcs = 0;

  for (const line of (taskRes.stdout || '').split(/\r?\n/)) {
    const parts = line.split('","');
    if (parts.length >= 5) {
      totalProcs++;
      const name = parts[0].replace(/^"/, '').replace(/\.exe$/i, '');
      const memStr = parts[4].replace(/[^0-9]/g, '');
      const memMB = parseInt(memStr || '0', 10) / 1024;
      const prev = procMap.get(name) || { Name: name, Count: 0, MemMB: 0, Id: parts[1] };
      prev.Count += 1;
      prev.MemMB += memMB;
      procMap.set(name, prev);
    }
  }

  const totalMemMB = totalMem / (1024 * 1024);
  const procs = Array.from(procMap.values())
    .sort((a, b) => b.MemMB - a.MemMB)
    .slice(0, 30)
    .map(p => ({
      Name: p.Name,
      Count: p.Count,
      Id: p.Id,
      MemMB: p.MemMB.toFixed(1),
      RamPct: ((p.MemMB / totalMemMB) * 100).toFixed(1)
    }));

  const diskSnapshot = await getCachedDiskSnapshot();
  const disks = diskSnapshot.volumes;
  const uptimeHours = Math.round((os.uptime() / 3600) * 10) / 10;

  return {
    cpu: liveCpu,
    gpu: liveGpu,
    disks,
    temp: null,
    uptimeHours: Number.isFinite(uptimeHours) ? uptimeHours : null,
    totalProcs: totalProcs || 145,
    procs,
    ramPct,
    ramUsedGB: (usedMem / (1024 ** 3)).toFixed(1),
    ramFreeGB: (freeMem / (1024 ** 3)).toFixed(1),
    ramTotalGB: (totalMem / (1024 ** 3)).toFixed(0)
  };
});
