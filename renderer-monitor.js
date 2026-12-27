// Monitoramento em tempo real: metricas, grafico e listas de processos.
(function () {
  window.FelipeApp = window.FelipeApp || {};
  const ipc = window.felipeApi;

let cpuHistory = Array(32).fill(0);
let gpuHistory = Array(32).fill(0);
let ramHistory = Array(32).fill(0);
let chartMode = 'cpu';
let monitorProcessMode = 'proc';
let metricsUpdateInFlight = false;

function setMonitorChartMode(mode) {
  chartMode = mode;
  document.getElementById('chartTabCpu')?.classList.toggle('active', mode === 'cpu');
  document.getElementById('chartTabRam')?.classList.toggle('active', mode === 'ram');
  document.getElementById('chartTabGpu')?.classList.toggle('active', mode === 'gpu');
  drawRealtimeChart();
}

function setMonitorProcessMode(mode) {
  monitorProcessMode = mode === 'app' ? 'app' : 'proc';
  if (window._lastMetrics) renderProcessLists(window._lastMetrics);
}

function renderProcessLists(m) {
  const setHtml = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };
  const memHtml = (m.procs || []).map(p => {
    const pct = String(p.RamPct || '0.4');
    const sub = monitorProcessMode === 'app'
      ? (p.Count > 1 ? p.Count + ' instâncias ativas' : 'Aplicativo / processo único')
      : (p.Count > 1 ? 'Processos: ' + p.Count : 'PID ' + window.FelipeApp.escapeBackupText(p.Id));
    const barW = Math.min(100, parseFloat(pct) * 6);
    const name = String(p.Name || 'Processo');
    const letter = window.FelipeApp.escapeBackupText((name[0] || 'A').toUpperCase());
    return '<div class="item-row" style="padding:10px 14px;margin-bottom:7px;flex-direction:column;align-items:stretch;gap:6px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<div style="width:28px;height:28px;border-radius:7px;background:rgba(16,185,129,0.18);border:1px solid rgba(52,211,153,0.4);display:grid;place-items:center;font-weight:800;font-size:12px;color:#00ff88;">' + letter + '</div>' +
          '<div class="item-info"><h4>' + window.FelipeApp.escapeBackupText(name) + '</h4><p>' + sub + '</p></div>' +
        '</div>' +
        '<div style="text-align:right;">' +
          '<div style="font-weight:700;font-size:12.5px;color:#fff;">' + window.FelipeApp.escapeBackupText(p.MemMB) + ' MB</div>' +
          '<div style="font-size:11px;color:var(--gamer-glow);">' + window.FelipeApp.escapeBackupText(pct.replace('.', ',')) + '%</div>' +
        '</div>' +
      '</div>' +
      '<div style="height:3px;background:rgba(255,255,255,0.06);border-radius:4px;overflow:hidden;">' +
        '<div style="height:100%;width:' + barW + '%;background:linear-gradient(90deg,#059669,#00ff88);"></div>' +
      '</div>' +
    '</div>';
  }).join('');

  setHtml('memProcessList', memHtml);
  setHtml('monProcList', memHtml);
}

function formatUptime(hours) {
  const totalMinutes = Math.max(0, Math.round(hours * 60));
  const days = Math.floor(totalMinutes / 1440);
  const remaining = totalMinutes % 1440;
  const h = Math.floor(remaining / 60);
  const m = remaining % 60;
  if (days > 0) return days + 'd ' + h + 'h';
  if (h > 0) return h + 'h ' + m + 'm';
  return m + 'm';
}

async function updateAllMetricsNow() {
  if (metricsUpdateInFlight) return;
  metricsUpdateInFlight = true;
  try {
    const m = await ipc.invoke('get-metrics');
    window._lastMetrics = m;
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

    const diskC = (m.disks || []).find(d => d.DeviceID === 'C:') || { Pct: null, UsedGB: null, TotalGB: null };

    setTxt('homeCpuPct', m.cpu + '%');
    setTxt('homeRamPct', m.ramPct + '%');
    setTxt('homeRamDetail', m.ramUsedGB + ' / ' + m.ramTotalGB + ' GB');
    setTxt('homeDiskPct', diskC?.Pct == null || diskC.TotalGB <= 0 ? '--' : diskC.Pct + '%');
    setTxt('homeDiskDetail', diskC?.UsedGB == null || diskC.TotalGB <= 0 ? 'Disco C: indisponível' : diskC.UsedGB + ' / ' + diskC.TotalGB + ' GB');
    setTxt('homeProcessCount', String(m.totalProcs || '--'));

    setTxt('memPctCard', m.ramPct + '%');
    setTxt('memUsedCard', m.ramUsedGB + ' GB');
    setTxt('memFreeCard', m.ramFreeGB + ' GB');
    setTxt('memTotalCard', m.ramTotalGB + ' GB');

    setTxt('monCpuPct', m.cpu + '%');
    setTxt('monRamPct', m.ramPct + '%');
    setTxt('monRamSub', m.ramUsedGB + ' / ' + m.ramTotalGB + ' GB');
    setTxt('monDiskPct', diskC?.Pct == null || diskC?.TotalGB <= 0 ? '--' : diskC.Pct + '%');
    setTxt('monDiskSub', diskC?.UsedGB == null || diskC?.TotalGB <= 0 ? 'Tamanho indisponível' : diskC.UsedGB + ' / ' + diskC.TotalGB + ' GB');
    setTxt('monProcs', m.totalProcs);

    const setHomeMeter = (id, value) => {
      const meter = document.getElementById(id);
      if (meter) meter.style.width = Number.isFinite(Number(value)) ? Math.max(0, Math.min(100, Number(value))) + '%' : '0%';
    };
    setHomeMeter('homeCpuBar', m.cpu);
    setHomeMeter('homeRamBar', m.ramPct);
    setHomeMeter('homeDiskBar', diskC?.Pct);

    renderProcessLists(m);

    cpuHistory.push(Number.isFinite(m.cpu) ? m.cpu : 0);
    cpuHistory.shift();
    gpuHistory.push(Number.isFinite(m.gpu) ? m.gpu : 0);
    gpuHistory.shift();
    ramHistory.push(Number.isFinite(m.ramPct) ? m.ramPct : 0);
    ramHistory.shift();
    drawRealtimeChart();
  } finally {
    metricsUpdateInFlight = false;
  }
}

async function initHardwareAndMetrics() {
  const hw = await ipc.invoke('get-hardware');
  await window.AppStateManager.saveHardware(hw);
  window._benchHardware = hw;
  const benchHardware = document.getElementById('benchHardwareLabel');
  if (benchHardware) benchHardware.textContent = [hw.cpu, hw.gpu, hw.ram + ' GB RAM'].filter(Boolean).join(' • ');
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };

  setTxt('homePcHostname', hw.hostname);
  setTxt('homeHwSpecs', hw.cpu + '  •  ' + hw.gpu + '  •  ' + hw.ram + ' GB RAM');
  setTxt('statusOs', hw.os + ' - x64');
  setTxt('cfgOsText', hw.os + ' - x64');
  setTxt('gpuDeviceLabel', [hw.gpu, hw.resolution].filter(Boolean).join(' • '));
  setTxt(
    'displayRefreshLabel',
    hw.refreshRate
      ? hw.refreshRate + ' Hz' + (hw.maxRefreshRate ? ' (máx. detectado: ' + hw.maxRefreshRate + ' Hz)' : '')
      : 'Gerencie a taxa de atualização nas Configurações de Tela do Windows.'
  );

  await updateAllMetricsNow();
}

function drawRealtimeChart() {
  const c = document.getElementById('rtChart');
  if (!c) return;
  const ctx = c.getContext('2d');
  const w = c.width;
  const h = c.height;
  ctx.clearRect(0, 0, w, h);

  const padL = 38;
  const padR = 12;
  const padT = 14;
  const padB = 24;
  const gw = w - padL - padR;
  const gh = h - padT - padB;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillStyle = '#64748b';
  ctx.font = '11px Segoe UI';
  ctx.lineWidth = 1;

  [100, 50, 0].forEach((val) => {
    const y = padT + gh - (val / 100) * gh;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + gw, y);
    ctx.stroke();
    ctx.fillText(val + '%', 4, y + 4);
  });

  ctx.fillText('60 segundos', padL, h - 6);
  ctx.fillText('Agora', w - 42, h - 6);

  if (chartMode !== 'ram') {
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ramHistory.forEach((v, i) => {
      const val = Number.isFinite(v) ? v : 0;
      const x = padL + (i / (ramHistory.length - 1)) * gw;
      const y = padT + gh - (Math.min(100, Math.max(0, val)) / 100) * gh;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  const data = chartMode === 'ram' ? ramHistory : (chartMode === 'gpu' ? gpuHistory : cpuHistory);
  const strokeCol = chartMode === 'ram' ? '#38bdf8' : (chartMode === 'gpu' ? '#34d399' : '#00ff88');
  const fillCol = chartMode === 'ram' ? 'rgba(56,189,248,0.18)' : 'rgba(0, 255, 136, 0.26)';
  const grad = ctx.createLinearGradient(0, padT, 0, padT + gh);
  grad.addColorStop(0, fillCol);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.beginPath();
  data.forEach((v, i) => {
    const val = Number.isFinite(v) ? v : 0;
    const x = padL + (i / (data.length - 1)) * gw;
    const y = padT + gh - (Math.min(100, Math.max(0, val)) / 100) * gh;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.lineTo(padL + gw, padT + gh);
  ctx.lineTo(padL, padT + gh);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
}

  window.FelipeApp.setMonitorChartMode = setMonitorChartMode;
  window.FelipeApp.setMonitorProcessMode = setMonitorProcessMode;
  window.FelipeApp.renderProcessLists = renderProcessLists;
  window.FelipeApp.formatUptime = formatUptime;
  window.FelipeApp.updateAllMetricsNow = updateAllMetricsNow;
  window.FelipeApp.initHardwareAndMetrics = initHardwareAndMetrics;
  window.FelipeApp.drawRealtimeChart = drawRealtimeChart;
})();
