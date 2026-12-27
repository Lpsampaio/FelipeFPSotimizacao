// Handlers de hardware/diagnóstico: elevação, inventário, discos
// (snapshot com cache), eventos/pontos de restauração e métricas ao vivo.
const { ipcMain } = require('electron');
const os = require('os');
const { runCmd, runPowerShellScript } = require('./ipc-context');
const { getLiveCpu, getLiveGpu } = require('./sensores');

ipcMain.handle('get-elevation-status', async () => {
  const res = await runCmd('powershell -NoProfile -Command "$identity=[Security.Principal.WindowsIdentity]::GetCurrent(); $principal=New-Object Security.Principal.WindowsPrincipal($identity); [PSCustomObject]@{administrator=$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator);username=$identity.Name} | ConvertTo-Json -Compress"');
  try {
    return JSON.parse(res.stdout || '{}');
  } catch {
    return { administrator: false, username: os.userInfo().username };
  }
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
    cpu: getLiveCpu(),
    gpu: getLiveGpu(),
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

module.exports = { getMetricsSnapshot };
