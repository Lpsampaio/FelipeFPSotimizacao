// Handlers de benchmark local (CPU/GPU WebGL/memória/armazenamento).
const { app, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const { average, scoreFromDuration, variationPercent, benchmarkPhaseProgress } = require('./benchmark-utils');
const { readAppState, writeAppState } = require('./ipc-context');
const { getMetricsSnapshot } = require('./ipc-hardware');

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
