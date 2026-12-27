// Analise: diagnostico do sistema, benchmark local e teste de latencia.
(function () {
  window.FelipeApp = window.FelipeApp || {};
  const ipc = window.felipeApi;

function switchAnaliseTab(tab) {
  document.getElementById('pillMonitor')?.classList.toggle('active', tab === 'monitor');
  document.getElementById('pillBench')?.classList.toggle('active', tab === 'bench');
  document.getElementById('viewMonitor').style.display = tab === 'monitor' ? 'block' : 'none';
  document.getElementById('viewBench').style.display = tab === 'bench' ? 'block' : 'none';
}

async function refreshSystemDiagnostics() {
  const setTxt = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };
  setTxt('diagCpu', 'Lendo...');
  setTxt('diagBoard', 'Lendo...');
  setTxt('diagRam', 'Lendo...');
  setTxt('diagDisk', 'Lendo...');

  const inventory = await ipc.invoke('get-diagnostic-inventory');
  const disks = await ipc.invoke('get-disk-diagnostics');

  const cpu = inventory.cpu || {};
  setTxt('diagCpu', cpu.Name || 'Não identificado');
  setTxt('diagCpuSub', (cpu.NumberOfCores || '--') + ' núcleos • ' + (cpu.NumberOfLogicalProcessors || '--') + ' threads');

  const board = inventory.board || {};
  setTxt('diagBoard', (board.Manufacturer || '') + ' ' + (board.Product || '') || 'Não identificada');
  setTxt('diagBoardSub', 'BIOS ' + ((inventory.bios && inventory.bios.SMBIOSBIOSVersion) || 'não informada'));

  const modules = Array.isArray(inventory.memory) ? inventory.memory : (inventory.memory ? [inventory.memory] : []);
  const ramTotal = modules.reduce((sum, module) => sum + (module.Capacity || 0), 0);
  setTxt('diagRam', ramTotal ? (ramTotal / (1024 ** 3)).toFixed(0) + ' GB' : '--');
  setTxt('diagRamSub', modules.length + ' módulo(s) • ' + (modules[0]?.Speed ? modules[0].Speed + ' MHz' : 'velocidade não informada'));

  const volumes = Array.isArray(disks.volumes) ? disks.volumes : (disks.volumes ? [disks.volumes] : []);
  const physical = Array.isArray(disks.physical) ? disks.physical : (disks.physical ? [disks.physical] : []);
  setTxt('diagDisk', volumes.length + ' volume(s)');
  setTxt('diagDiskSub', physical.length + ' unidade(s) física(s)');

  const diskCard = document.getElementById('diagDisk')?.closest('.glass-card');
  if (diskCard) {
    diskCard.title = volumes.map(v =>
      (v.DeviceID || '') + ' • ' +
      (v.Pct == null ? 'uso indisponível' : v.Pct + '% usado') + ' • ' +
      (v.FreeGB == null ? 'espaço livre indisponível' : v.FreeGB + ' GB livres')
    ).join('\n');
  }

  await window.AppStateManager.recordOperation('Análise', 'Inventário e diagnóstico atualizados', true);
}

let benchRuns = [];

async function initBenchHistory() {
  const history = await ipc.invoke('get-benchmark-history');
  benchRuns = Array.isArray(history) ? history : [];
  const a = document.getElementById('benchHistA');
  const b = document.getElementById('benchHistB');
  if (!a || !b) return;
  if (!benchRuns.length) {
    a.innerHTML = '<option value="">Nenhum teste real</option>';
    b.innerHTML = '<option value="">Sem comparação</option>';
    document.getElementById('scoreTotal').textContent = '--';
    document.getElementById('scoreCpu').textContent = '--';
    document.getElementById('scoreGpu').textContent = '--';
    document.getElementById('scoreMem').textContent = '--';
    document.getElementById('diffTotal').textContent = 'Execute um teste real';
    document.getElementById('diffCpu').textContent = 'Sem dados anteriores';
    document.getElementById('diffGpu').textContent = 'Sem dados anteriores';
    document.getElementById('diffMem').textContent = 'Sem dados anteriores';
    document.getElementById('benchCompareStatus').textContent = 'Nenhum resultado salvo';
    document.getElementById('benchDetailDate').textContent = 'Nenhum resultado';
    document.getElementById('benchDetailsRows').innerHTML = '<tr><td colspan="3">Execute um teste real para ver as medições.</td></tr>';
    document.getElementById('benchRankingList').innerHTML = '<p class="bench-note">Execute um benchmark para iniciar seu histórico.</p>';
    return;
  }
  const o = benchRuns.map((r, i) => '<option value="' + i + '">' + window.FelipeApp.escapeBackupText(r.label || ('Teste ' + (i + 1))) + '</option>').join('');
  a.innerHTML = o;
  b.innerHTML = '<option value="">Sem comparação</option>' + o;
  b.value = benchRuns.length > 1 ? '1' : '';
  compareBenchmarks();
  renderBenchRanking();
}

function compareBenchmarks() {
  const a = benchRuns[document.getElementById('benchHistA')?.value || 0] || benchRuns[0];
  const bValue = document.getElementById('benchHistB')?.value;
  const b = bValue === '' || bValue == null ? null : (benchRuns[bValue] || benchRuns[1] || benchRuns[0]);
  if (!a) return;
  const versionsMatch = !b || a.benchmarkVersion === b.benchmarkVersion;
  const score = value => typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' pts'
    : '--';
  const comparison = (value, reference) => {
    if (typeof value !== 'number' || !Number.isFinite(value) ||
        typeof reference !== 'number' || !Number.isFinite(reference)) return 'Sem comparação';
    const delta = reference === 0 ? null : ((value - reference) / Math.abs(reference)) * 100;
    if (delta == null) return value === reference ? 'Sem variação' : 'Sem base para comparar';
    if (Math.abs(delta) < 0.05) return 'Sem variação vs comparação';
    const change = delta.toFixed(1).replace('.', ',');
    return (delta > 0 ? '+' : '') + change + '% • ' + (delta > 0 ? 'melhor' : 'pior') + ' que a comparação';
  };
  document.getElementById('scoreTotal').textContent = score(a.total);
  document.getElementById('scoreCpu').textContent = score(a.cpuScore);
  document.getElementById('scoreGpu').textContent = score(a.gpuScore);
  document.getElementById('scoreMem').textContent = score(a.memoryScore);
  document.getElementById('diffTotal').textContent = b && versionsMatch ? comparison(a.total, b.total) : b ? 'Versões incompatíveis' : 'Sem comparação';
  document.getElementById('diffCpu').textContent = b && versionsMatch ? comparison(a.cpuScore, b.cpuScore) : b ? 'Versões incompatíveis' : 'Sem comparação';
  document.getElementById('diffGpu').textContent = b && versionsMatch ? comparison(a.gpuScore, b.gpuScore) : b ? 'Versões incompatíveis' : 'Sem comparação';
  document.getElementById('diffMem').textContent = b && versionsMatch ? comparison(a.memoryScore, b.memoryScore) : b ? 'Versões incompatíveis' : 'Sem comparação';
  document.getElementById('benchCompareStatus').textContent = b
    ? versionsMatch ? 'Comparando com ' + (b.label || 'teste salvo') : 'Compare testes da mesma versão'
    : 'Sem teste de comparação';
  const fmt = (value, unit = '') => typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + unit
    : 'Não medido';
  const detailRows = [
    ['CPU • média de ' + (a.roundCount || 1) + ' rodadas', fmt(a.cpuScore, ' pts'), fmt(a.cpuMs, ' ms • menor tempo é melhor')],
    ['GPU WebGL', fmt(a.gpuScore, ' pts'), fmt(a.gpuMs, ' ms • ' + (a.gpuAvailable ? 'média de ' + a.gpuRoundMs.length + ' rodadas' : 'teste 3D indisponível'))],
    ['Memória (120 MiB por rodada)', fmt(a.memoryScore, ' pts'), fmt(a.memoryMs, ' ms • ') + fmt(a.memoryChecksum, ' checksum')],
    ['Leitura/gravação temporária (8 MiB)', fmt(a.diskScore, ' pts'), fmt(a.diskWriteMBs, ' MB/s gravação • ') + fmt(a.diskReadMBs, ' MB/s leitura')],
    ['Variação entre rodadas', fmt(a.variationPct, '%'), 'Menor variação indica resultados mais consistentes'],
    ['Uso de CPU no momento do teste', fmt(a.cpuUsage, '%'), 'Amostra do sistema, não é pontuação'],
    ['Uso de RAM no momento do teste', fmt(a.ramPct, '%'), 'Amostra do sistema, não é pontuação']
  ];
  const rowsElement = document.getElementById('benchDetailsRows');
  if (rowsElement) {
    rowsElement.innerHTML = detailRows.map(row =>
      '<tr><td>' + row[0] + '</td><td>' + row[1] + '</td><td>' + row[2] + '</td></tr>'
    ).join('');
  }
  const dateElement = document.getElementById('benchDetailDate');
  if (dateElement) dateElement.textContent = a.createdAt ? new Date(a.createdAt).toLocaleString('pt-BR') : a.label;
  renderBenchRanking();
}

function renderBenchRanking() {
  const list = document.getElementById('benchRankingList');
  if (!list) return;
  const ranked = benchRuns
    .filter(run => typeof run.total === 'number' && Number.isFinite(run.total))
    .slice()
    .sort((left, right) => right.total - left.total);
  if (!ranked.length) {
    list.innerHTML = '<p class="bench-note">Ainda não há resultados válidos no histórico.</p>';
    return;
  }
  list.innerHTML = '<div class="bench-ranking-list">' + ranked.map((run, index) => {
    const date = run.createdAt ? new Date(run.createdAt).toLocaleString('pt-BR') : 'Data indisponível';
    return '<div class="bench-ranking-row"><strong>#' + (index + 1) + '</strong><span>' +
      window.FelipeApp.escapeBackupText(date) + '</span><b>' + run.total.toLocaleString('pt-BR') + ' pts</b></div>';
  }).join('') + '</div><p class="bench-note">Classificação local dos testes salvos neste FelipeFPS, ordenada pelo índice médio das três etapas.</p>';
}

async function startBenchmark() {
  const button = document.getElementById('btnStartBench');
  const progress = (stage, round, percentage) => {
    document.getElementById('benchStage').textContent = stage + ' • rodada ' + round + ' de 3';
    document.getElementById('benchBar').style.width = percentage + '%';
    document.getElementById('benchPctLabel').textContent = percentage + '% concluído';
  };
  const onBenchmarkProgress = (detail) => progress(detail.stage, detail.round, detail.percentage);
  button.disabled = true;
  const unsubscribeBenchmarkProgress = ipc.on('benchmark-progress', onBenchmarkProgress);
  try {
    const gpuRoundMs = await runGpuBenchmarkRounds(progress);
    const result = await ipc.invoke('run-real-benchmark', gpuRoundMs);
    await initBenchHistory();
    document.getElementById('benchStage').textContent = 'Teste concluído e salvo no histórico';
    document.getElementById('benchBar').style.width = '100%';
    document.getElementById('benchPctLabel').textContent = result.gpuAvailable
      ? '3 rodadas de CPU, GPU WebGL, memória e armazenamento'
      : 'CPU e memória medidos • GPU WebGL indisponível nesta máquina';
    await window.AppStateManager.recordOperation('Benchmark', 'Teste real concluído', true);
    window.FelipeApp.showToast('Benchmark real concluído!');
  } catch (error) {
    console.error('Falha ao executar o benchmark:', error);
    document.getElementById('benchStage').textContent = 'Falha no benchmark';
    document.getElementById('benchPctLabel').textContent = 'Nenhum resultado foi registrado';
    window.FelipeApp.showToast('Falha no benchmark: ' + (error.message || 'consulte o console para mais detalhes.'));
  } finally {
    unsubscribeBenchmarkProgress();
    button.disabled = false;
  }
}

async function runGpuBenchmarkRounds(onProgress) {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    failIfMajorPerformanceCaveat: true,
    preserveDrawingBuffer: false
  });
  if (!gl) return null;

  const compileShader = (type, source) => {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Não foi possível preparar o teste gráfico.');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error('Falha ao compilar o teste gráfico: ' + (message || 'erro WebGL desconhecido.'));
    }
    return shader;
  };
  let vertexShader;
  let fragmentShader;
  let program;
  let vertexArray;
  try {
    vertexShader = compileShader(gl.VERTEX_SHADER, `#version 300 es
      void main() {
        vec2 position = gl_VertexID == 0 ? vec2(-1.0, -1.0) :
          (gl_VertexID == 1 ? vec2(3.0, -1.0) : vec2(-1.0, 3.0));
        gl_Position = vec4(position, 0.0, 1.0);
      }`);
    fragmentShader = compileShader(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      uniform vec2 uResolution;
      uniform float uSeed;
      out vec4 outColor;
      void main() {
        vec2 point = gl_FragCoord.xy / uResolution;
        float value = 0.0;
        for (int i = 0; i < 32; i++) {
          float stepValue = float(i);
          point = fract(point * 1.07 + vec2(
            sin(point.y + uSeed + stepValue),
            cos(point.x - uSeed - stepValue)
          ) * 0.2);
          value += abs(sin(dot(point, vec2(12.9898, 78.233)) + uSeed + stepValue));
        }
        outColor = vec4(vec3(value / 32.0), 1.0);
      }`);
    program = gl.createProgram();
    if (!program) throw new Error('Não foi possível iniciar o teste gráfico.');
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error('Falha ao preparar o programa de teste gráfico: ' +
        (gl.getProgramInfoLog(program) || 'erro WebGL desconhecido.'));
    }
    vertexArray = gl.createVertexArray();
    if (!vertexArray) throw new Error('Não foi possível iniciar os buffers do teste gráfico.');
    gl.bindVertexArray(vertexArray);
    gl.useProgram(program);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const resolutionLocation = gl.getUniformLocation(program, 'uResolution');
    const seedLocation = gl.getUniformLocation(program, 'uSeed');
    if (resolutionLocation === null || seedLocation === null) {
      throw new Error('Não foi possível preparar as variáveis do teste gráfico.');
    }
    gl.uniform2f(resolutionLocation, canvas.width, canvas.height);
    for (let warmup = 0; warmup < 2; warmup++) {
      for (let frame = 0; frame < 120; frame++) {
        gl.uniform1f(seedLocation, warmup * 120 + frame);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.finish();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }

    const measurements = [];
    for (let round = 0; round < 3; round++) {
      const startedAt = performance.now();
      for (let frame = 0; frame < 120; frame++) {
        gl.uniform1f(seedLocation, round * 120 + frame);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.finish();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      const glError = gl.getError();
      if (glError !== gl.NO_ERROR) {
        throw new Error('O teste gráfico retornou um erro WebGL (' + glError + ').');
      }
      const duration = performance.now() - startedAt;
      if (!Number.isFinite(duration) || duration <= 0) {
        throw new Error('A GPU não retornou uma medição válida.');
      }
      measurements.push(duration);
      onProgress('GPU WebGL', round + 1, Math.round(((round + 1) / 3) * 40));
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    return measurements;
  } finally {
    if (vertexArray) gl.deleteVertexArray(vertexArray);
    if (program) gl.deleteProgram(program);
    if (vertexShader) gl.deleteShader(vertexShader);
    if (fragmentShader) gl.deleteShader(fragmentShader);
    const loseContext = gl.getExtension('WEBGL_lose_context');
    if (loseContext) loseContext.loseContext();
  }
}

const pad = document.getElementById('latencyPad');
if (pad) {
  const measureResponse = event => {
    if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
    if (event.type === 'keydown') event.preventDefault();
    const receivedAt = performance.now();
    requestAnimationFrame(() => {
      const responseMs = performance.now() - receivedAt;
      document.getElementById('latencyMsVal').textContent = responseMs.toFixed(2).replace('.', ',') + ' ms';
    });
  };
  pad.addEventListener('click', measureResponse);
  pad.addEventListener('keydown', measureResponse);
}

  window.FelipeApp.switchAnaliseTab = switchAnaliseTab;
  window.FelipeApp.refreshSystemDiagnostics = refreshSystemDiagnostics;
  window.FelipeApp.initBenchHistory = initBenchHistory;
  window.FelipeApp.compareBenchmarks = compareBenchmarks;
  window.FelipeApp.renderBenchRanking = renderBenchRanking;
  window.FelipeApp.startBenchmark = startBenchmark;
  window.FelipeApp.runGpuBenchmarkRounds = runGpuBenchmarkRounds;
})();
