// Handlers de execução de comandos do Windows, restritos por allowlist
// (catálogo TweaksDB/CorrecoesDB + padrões validados em main).
const { ipcMain, shell } = require('electron');
const { spawn } = require('child_process');
const { TweaksDB } = require('./tweaks-db');
const { CorrecoesDB } = require('./correcoes-db');
const { runCmd, runExecFile, runPowerShellScript, allowedUninstallCommands } = require('./ipc-context');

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
  for (const tw of TweaksDB) {
    if (tw.onCmd) commands.add(String(tw.onCmd).trim());
    if (tw.offCmd) commands.add(String(tw.offCmd).trim());
  }
  for (const corr of CorrecoesDB) {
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
