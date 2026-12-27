const { contextBridge, ipcRenderer } = require('electron');

// Ponte segura entre renderer e processo principal.
// SOMENTE os canais abaixo podem ser invocados pelo renderer.
// A lista e validada contra main.js e os usos no renderer em test-safety-audit.js.

const invokeChannels = new Set([
  'apply-live-boost',
  'clean-target',
  'clear-operation-history',
  'clear-tweak-backups',
  'ensure-initial-tweak-backup',
  'exec-command',
  'export-app-preferences',
  'get-app-state',
  'get-apps',
  'get-benchmark-history',
  'get-correction-history',
  'get-diagnostic-inventory',
  'get-disk-diagnostics',
  'get-dns-backup',
  'get-elevation-status',
  'get-events',
  'get-hardware',
  'get-initial-tweak-backup',
  'get-installed-games',
  'get-live-game-status',
  'get-metrics',
  'get-network-info',
  'get-power-plans',
  'get-restore-points',
  'get-scheduled-task-status',
  'get-services',
  'get-startup',
  'get-tweak-backups',
  'import-app-preferences',
  'import-pow-plan',
  'launch-installed-game',
  'open-app-state-folder',
  'open-system-protection',
  'open-windows-settings',
  'ping-dns',
  'read-hosts',
  'record-operation',
  'reset-app-preferences',
  'restore-network-dns',
  'run-real-benchmark',
  'save-app-preferences',
  'save-correction-history',
  'save-dns-backup',
  'save-game-state',
  'save-hardware-state',
  'save-hosts',
  'save-oneclick-state',
  'save-tweak-backup',
  'save-tweak-states',
  'scan-cleanup',
  'set-network-dns',
  'set-scheduled-task',
  'set-startup-app-enabled',
]);
const sendChannels = new Set(['open-location', 'win-close', 'win-max', 'win-min']);
const eventChannels = new Set(['benchmark-progress']);

contextBridge.exposeInMainWorld('felipeApi', {
  invoke(channel, ...args) {
    if (!invokeChannels.has(channel)) throw new Error('Canal IPC não autorizado.');
    return ipcRenderer.invoke(channel, ...args);
  },
  send(channel, ...args) {
    if (!sendChannels.has(channel)) throw new Error('Canal IPC não autorizado.');
    ipcRenderer.send(channel, ...args);
  },
  on(channel, listener) {
    if (!eventChannels.has(channel) || typeof listener !== 'function') {
      throw new Error('Assinatura IPC não autorizada.');
    }
    const wrapped = (_event, ...args) => listener(...args);
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  }
});
