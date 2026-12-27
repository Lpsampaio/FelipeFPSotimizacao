// Processo principal: janela, ciclo de vida do app e registro dos
// handlers IPC por domínio (ipc-*.js). A lógica de cada handler vive
// no seu módulo; este arquivo só monta o processo.
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { setMainWindow } = require('./ipc-context');
const { startFastSensors, stopFastSensors } = require('./sensores');

// O require de cada módulo registra seus handlers via ipcMain.handle.
require('./ipc-hardware');
require('./ipc-benchmark');
require('./ipc-estado');
require('./ipc-comandos');
require('./ipc-jogos');
require('./ipc-limpeza');
require('./ipc-energia');
require('./ipc-rede');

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

  setMainWindow(mainWindow);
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
ipcMain.on('open-location', (event, targetPath) => {
  if (typeof targetPath === 'string' && targetPath.trim() && fs.existsSync(targetPath)) {
    shell.showItemInFolder(targetPath);
  }
});
