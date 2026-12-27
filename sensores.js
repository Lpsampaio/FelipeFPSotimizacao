// Sensores rápidos de CPU/GPU: processo PowerShell persistente (loop de 1s)
// que publica os valores mais recentes lidos por ipc-hardware.js.
const { spawn } = require('child_process');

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

module.exports = {
  startFastSensors,
  stopFastSensors,
  getLiveCpu: () => liveCpu,
  getLiveGpu: () => liveGpu
};
