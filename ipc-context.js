// Contexto compartilhado do processo principal: helpers de execução,
// persistência de estado (felipefps-state.json) e referências comuns
// aos handlers IPC (ipc-*.js). Importado sem efeito colateral de registro.
const { app } = require('electron');
const path = require('path');
const fs = require('fs');
const { exec, execFile } = require('child_process');

let mainWindow = null;

function setMainWindow(window) {
  mainWindow = window;
}

function getMainWindow() {
  return mainWindow;
}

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

const allowedUninstallCommands = new Set();

module.exports = {
  runCmd,
  runExecFile,
  runPowerShellScript,
  appStatePath,
  readAppState,
  writeAppState,
  allowedUninstallCommands,
  setMainWindow,
  getMainWindow
};
