const ipc = window.felipeApi;
if (!ipc) {
  throw new Error('Ponte IPC indisponível: abra o FelipeFPS pelo aplicativo Electron.');
}



// Delegacao de eventos: elementos declaram data-action (o nome da funcao global),
// data-action-event (click por padrao) e data-arg0..N (argumentos).
// Tokens suportados nos args: __this__, __this_value__, __this_checked__,
// @bool:, @num:, @byId:, @byIdValue:, @win:, @winOr:prop:padrao e
// @closestDataset:seletor:propriedade. Isso substitui os handlers inline
// (onclick/onchange/oninput/ontoggle) e permite CSP sem 'unsafe-inline'.
function decodeActionArg(raw, element) {
  if (raw === '__this__') return element;
  if (raw === '__this_value__') return element.value;
  if (raw === '__this_checked__') return element.checked;
  if (raw.startsWith('@bool:')) return raw.slice(6) === 'true';
  if (raw.startsWith('@num:')) return Number(raw.slice(5));
  if (raw.startsWith('@byIdValue:')) {
    const target = document.getElementById(raw.slice(11));
    return target ? target.value : '';
  }
  if (raw.startsWith('@byId:')) return document.getElementById(raw.slice(6));
  if (raw.startsWith('@winOr:')) {
    const rest = raw.slice(7);
    const separator = rest.indexOf(':');
    if (separator === -1) return window[rest];
    return window[rest.slice(0, separator)] || rest.slice(separator + 1);
  }
  if (raw.startsWith('@win:')) return window[raw.slice(5)];
  if (raw.startsWith('@closestDataset:')) {
    const rest = raw.slice(16);
    const separator = rest.indexOf(':');
    const holder = element.closest(rest.slice(0, separator));
    return holder ? holder.dataset[rest.slice(separator + 1)] : undefined;
  }
  return raw;
}

function resolveActionFunction(action) {
  return action.split('.').reduce((target, key) => (target ? target[key] : undefined), window);
}

function dispatchDelegatedAction(element) {
  const fn = resolveActionFunction(element.dataset.action);
  if (typeof fn !== 'function') {
    console.error('Ação não encontrada:', element.dataset.action);
    return;
  }
  const args = [];
  for (let index = 0; element.dataset['arg' + index] !== undefined; index++) {
    args.push(decodeActionArg(element.dataset['arg' + index], element));
  }
  fn(...args);
}

function handleDelegatedAction(event) {
  let element = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
  while (element) {
    const expectedEvent = element.dataset.actionEvent || 'click';
    if (expectedEvent === event.type) dispatchDelegatedAction(element);
    element = element.parentElement ? element.parentElement.closest('[data-action]') : null;
  }
}

document.addEventListener('click', handleDelegatedAction);
document.addEventListener('change', handleDelegatedAction);
document.addEventListener('input', handleDelegatedAction);
document.addEventListener('toggle', handleDelegatedAction, true);

function togglePanelById(id) {
  const panel = document.getElementById(id);
  if (panel) panel.classList.toggle('open');
}

function refreshDiagnosticsIfOpen(details) {
  if (details && details.open) refreshSystemDiagnostics();
}

function refreshBackupsAndRestorePoints() {
  loadTweakBackups();
  loadRestorePoints();
}

async function initializeAppState() {
  await window.AppStateManager.initialize(ipc);
  const state = window.AppStateManager.state;
  if (state?.tweaks) {
    for (const tw of (window.TweaksDB || [])) {
      if (Object.prototype.hasOwnProperty.call(state.tweaks, tw.id)) {
        tw.active = Boolean(state.tweaks[tw.id]);
      }
    }
  }
  window._gamePreferences = state?.games?.preferences || {};
  if (Array.isArray(state?.games?.trackedExecutables)) {
    trackedGames = state.games.trackedExecutables;
  }
  renderTrackedGames();
  syncGameControls();
  try {
    const initialBackup = await ipc.invoke(
      'ensure-initial-tweak-backup',
      Object.fromEntries((window.TweaksDB || []).map(tweak => [tweak.id, Boolean(tweak.active)]))
    );
    if (!initialBackup.ok) {
      console.error('Não foi possível criar o snapshot inicial dos ajustes:', initialBackup.error);
      showToast(initialBackup.error || 'Não foi possível salvar o snapshot inicial dos ajustes.');
    }
  } catch (error) {
    console.error('Falha ao preparar o snapshot inicial dos ajustes:', error);
    showToast('Não foi possível preparar o snapshot inicial dos ajustes.');
  }
  updateOptPercentage();
  syncConfigControls(state?.preferences || {});
  const lastPage = state?.preferences?.lastPage;
  if (lastPage && document.querySelector('[data-page="' + lastPage + '"]')) {
    goPage(lastPage);
  }
  renderOperationHistory();
}

function syncConfigControls(preferences) {
  const glass = document.querySelector('select[data-action="setGlassOpacity"]');
  const nav = document.querySelector('select[data-action="setNavPosition"]');
  const compact = document.querySelector('input[data-action="setCompactMode"]');
  if (glass) glass.value = preferences.glassOpacity || '0.84';
  if (nav) nav.value = preferences.navPosition || 'top';
  if (compact) compact.checked = Boolean(preferences.compactMode);
}

async function refreshElevationStatus() {
  const status = await ipc.invoke('get-elevation-status');
  const element = document.getElementById('cfgElevationStatus');
  if (!element) return;
  element.textContent = status.administrator
    ? 'Administrador ativo'
    : 'Usuário padrão • algumas ações exigirão elevação';
  element.style.color = status.administrator ? '#6ee7b7' : '#f59e0b';
}

document.getElementById('appRoot').innerHTML = [
  window.TelaInicio,
  window.TelaOtimizacao,
  window.TelaMemoria,
  window.TelaRede,
  window.TelaJogos,
  window.TelaAnalise,
  window.TelaCorrecoes,
  window.TelaConfig
].filter(Boolean).join('');

document.getElementById('btnMin').onclick = () => ipc.send('win-min');
document.getElementById('btnMax').onclick = () => ipc.send('win-max');
document.getElementById('btnClose').onclick = () => ipc.send('win-close');

function showToast(msg) {
  const box = document.getElementById('toastBox');
  if (!box) return;
  box.textContent = msg;
  box.style.display = 'block';
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => (box.style.display = 'none'), 3200);
}

async function runCmdToast(cmd, successMsg) {
  openWindowsActionReview(
    'Comando do Windows',
    successMsg || 'Executar comando',
    'Execute apenas após confirmar que entende o efeito desta ação.',
    cmd,
    true,
    'Pode exigir permissões administrativas.'
  );
  return { ok: false, deferred: true };
}

function openModal(html) {
  document.getElementById('toolModalContent').innerHTML = html;
  document.getElementById('toolModal').classList.add('open');
}

function closeModal() {
  document.getElementById('toolModal').classList.remove('open');
}

document.getElementById('toolModal').addEventListener('click', (e) => {
  if (e.target.id === 'toolModal') closeModal();
});

function goPage(pageName, subName) {
  window.AppStateManager?.savePreferences({ lastPage: pageName });
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === pageName));
  document.getElementById('btnSettings')?.classList.toggle('active', pageName === 'config');
  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active', 'flex-active');
    if (p.id === 'page-' + pageName) p.classList.add(pageName === 'otimizacao' ? 'flex-active' : 'active');
  });

  if (pageName === 'otimizacao') renderOptSub(subName || 'oneclick');
  if (pageName === 'rede') runDnsBenchmark();
  if (pageName === 'jogos') { renderTrackedGames(); loadInstalledGames(); switchJogosTab(subName || 'ajustejogos'); }
  if (pageName === 'analise') {
    initBenchHistory();
    if (subName) switchAnaliseTab(subName);
    else refreshSystemDiagnostics();
  }
  if (pageName === 'correcoes') { renderTools(); loadCorrectionHistory(); switchCorrecoesTab(subName || 'lista'); }
  if (pageName === 'config') {
    renderOperationHistory();
    refreshElevationStatus();
  }
}

document.querySelectorAll('.nav-btn').forEach(btn => { btn.onclick = () => goPage(btn.dataset.page); });
document.querySelectorAll('.sub-sidebar .side-btn').forEach(btn => { btn.onclick = () => renderOptSub(btn.dataset.sub); });

function setNavPosition(pos) {
  document.getElementById('appShell').classList.toggle('nav-left', pos === 'left');
  window.AppStateManager?.savePreferences({ navPosition: pos });
}
function setGlassOpacity(val) {
  document.documentElement.style.setProperty('--bg-deep', 'rgba(11, 11, 16, ' + val + ')');
  window.AppStateManager?.savePreferences({ glassOpacity: val });
}
function setCompactMode(enabled) {
  document.body.classList.toggle('compact-mode', enabled);
  window.AppStateManager?.savePreferences({ compactMode: enabled });
}

function renderOperationHistory() {
  const box = document.getElementById('operationHistoryList');
  if (!box) return;
  const history = window.AppStateManager?.state?.operationHistory || [];
  if (!history.length) {
    box.innerHTML = '<p style="font-size:12px;color:var(--text-muted);">Nenhuma operação registrada.</p>';
    return;
  }
  box.innerHTML = history.map(entry => {
    const status = entry.success ? '#10b981' : '#ef4444';
    const label = entry.success ? 'Concluída' : 'Falhou';
    const date = new Date(entry.createdAt).toLocaleString('pt-BR');
    return '<div class="item-row" style="padding:8px 10px;">' +
      '<div class="item-info"><h4>' + escapeBackupText(entry.action) + '</h4><p>' + escapeBackupText(entry.module) + ' • ' + escapeBackupText(date) + '</p></div>' +
      '<span style="color:' + status + ';font-size:11px;font-weight:700;">' + label + '</span>' +
    '</div>';
  }).join('');
}

async function clearOperationHistory() {
  await window.AppStateManager.clearHistory();
  renderOperationHistory();
  showToast('Histórico de operações limpo!');
}

async function exportAppPreferences() {
  const result = await ipc.invoke('export-app-preferences');
  showToast(result.ok ? 'Preferências exportadas!' : (result.canceled ? 'Exportação cancelada.' : 'Falha ao exportar preferências.'));
}

async function importAppPreferences() {
  const result = await ipc.invoke('import-app-preferences');
  if (!result.ok) {
    showToast(result.canceled ? 'Importação cancelada.' : (result.error || 'Falha ao importar preferências.'));
    return;
  }
  await window.AppStateManager.initialize(ipc);
  syncConfigControls(window.AppStateManager.state?.preferences || {});
  setGlassOpacity(window.AppStateManager.state?.preferences?.glassOpacity || '0.84');
  setNavPosition(window.AppStateManager.state?.preferences?.navPosition || 'top');
  setCompactMode(Boolean(window.AppStateManager.state?.preferences?.compactMode));
  showToast('Preferências importadas!');
}

function openAppStateFolder() {
  ipc.invoke('open-app-state-folder');
  showToast('Pasta de configuração aberta!');
}

function openResetPreferencesReview() {
  openModal(
    '<div class="section-header"><div><h3>Restaurar padrões do aplicativo</h3><p style="font-size:12px;color:var(--text-muted)">Apenas preferências visuais serão restauradas.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card"><p style="font-size:12px;color:var(--text-muted);line-height:1.5;">Serão restaurados transparência, posição da navegação, densidade compacta e última página. Ajustes do Windows, jogos, histórico e benchmarks não serão apagados.</p></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmResetPreferences">Restaurar padrões</button></div>'
  );
}

async function confirmResetPreferences() {
  closeModal();
  const preferences = await ipc.invoke('reset-app-preferences');
  await window.AppStateManager.initialize(ipc);
  syncConfigControls(preferences);
  setGlassOpacity(preferences.glassOpacity);
  setNavPosition(preferences.navPosition);
  setCompactMode(preferences.compactMode);
  showToast('Preferências restauradas!');
}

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
      : (p.Count > 1 ? 'Processos: ' + p.Count : 'PID ' + escapeBackupText(p.Id));
    const barW = Math.min(100, parseFloat(pct) * 6);
    const name = String(p.Name || 'Processo');
    const letter = escapeBackupText((name[0] || 'A').toUpperCase());
    return '<div class="item-row" style="padding:10px 14px;margin-bottom:7px;flex-direction:column;align-items:stretch;gap:6px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<div style="width:28px;height:28px;border-radius:7px;background:rgba(16,185,129,0.18);border:1px solid rgba(52,211,153,0.4);display:grid;place-items:center;font-weight:800;font-size:12px;color:#00ff88;">' + letter + '</div>' +
          '<div class="item-info"><h4>' + escapeBackupText(name) + '</h4><p>' + sub + '</p></div>' +
        '</div>' +
        '<div style="text-align:right;">' +
          '<div style="font-weight:700;font-size:12.5px;color:#fff;">' + escapeBackupText(p.MemMB) + ' MB</div>' +
          '<div style="font-size:11px;color:var(--gamer-glow);">' + escapeBackupText(pct.replace('.', ',')) + '%</div>' +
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

function renderOptSub(sub) {
  document.querySelectorAll('.sub-sidebar .side-btn').forEach(b => b.classList.toggle('active', b.dataset.sub === sub));
  const box = document.getElementById('optSubContainer');
  if (!box) return;

  if (sub === 'oneclick') {
    const safeIds = ['game-mode','game-dvr','gamebar-tips','win-anim','menu-show-delay','taskbar-widgets','aero-shake'];
    const safeTweaks = safeIds.map(id => (window.TweaksDB || []).find(t => t.id === id)).filter(Boolean);
    const catalog = window.TweaksDB || [];
    const catalogActiveCount = catalog.filter(t => t.active).length;
    box.innerHTML =
      '<div class="section-header">' +
        '<div><h2>1 CLICK</h2><p style="font-size:12px;color:var(--text-muted)">O essencial para o seu PC, em uma única ação.</p></div>' +
        '<span class="pro-badge">Sistema local</span>' +
      '</div>' +
      '<div class="oneclick-hero">' +
        '<div class="oneclick-orb-card">' +
          '<button class="oneclick-orb" data-action="openOneClickReview" aria-label="Otimizar agora">' +
            '<span class="oneclick-orb-icon">' + iconSvg('rocket') + '</span>' +
            '<span>Otimizar agora</span>' +
          '</button>' +
        '</div>' +
        '<div class="oneclick-options">' +
          '<div class="oneclick-flow"><span class="active">1. Conferir</span><span>2. Proteger</span><span>3. Aplicar</span></div>' +
          '<h3>Ajustes essenciais, de uma vez</h3>' +
          '<p class="oneclick-lead">Ajuste aparência e privacidade e limpe temporários antigos. O FelipeFPS verifica o que é compatível e preserva suas configurações pessoais.</p>' +
          '<label class="oneclick-option"><span class="item-info"><h4>Valores originais salvos antes da aplicação</h4></span><input type="checkbox" checked disabled /></label>' +
          '<label class="oneclick-option"><span class="item-info"><h4>Criar ponto de restauração antes da execução</h4></span><input type="checkbox" id="chkOneClickRestore" checked /></label>' +
          '<label class="oneclick-option"><span class="item-info"><h4>Limpezas temporários e definitiva</h4></span><input type="checkbox" id="chkOneClickClean" checked /></label>' +
          '<div class="oneclick-tweaks" style="display:none;">' +
            safeTweaks.map(t => '<input type="checkbox" class="oneclick-tweak" value="' + t.id + '" checked />').join('') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="oneclick-content-head"><h3>O que será conferido</h3><span>' + catalog.length + ' ajustes no catálogo • ' + safeTweaks.length + ' no 1-Click</span></div>' +
      '<div class="oneclick-action-grid">' +
        '<div class="glass-card"><div class="oneclick-card-icon">' + iconSvg('monitor') + '</div><div><h4>Aparência</h4><p>Menus, transparências e resposta da interface.</p></div></div>' +
        '<div class="glass-card"><div class="oneclick-card-icon">' + iconSvg('shield') + '</div><div><h4>Privacidade</h4><p>Sugestões, dados de uso e rastreamento opcional.</p></div></div>' +
        '<div class="glass-card"><div class="oneclick-card-icon">' + iconSvg('memory') + '</div><div><h4>Sistema</h4><p>Indexação, rede e aplicativos compatíveis.</p></div></div>' +
        '<div class="glass-card"><div class="oneclick-card-icon">' + iconSvg('clean') + '</div><div><h4>Limpeza</h4><p>Temporários antigos, cache e arquivos descartáveis.</p></div></div>' +
      '</div>' +
      '<div class="oneclick-result-card">' +
        '<div><h4>Última otimização: <span id="oneClickLastDate">Nenhuma execução registrada</span></h4><p id="oneClickLastSummary">Conclua uma execução para ver o relatório de ajustes aplicados.</p></div>' +
        '<button class="btn-glass" data-action="restoreAllDefaults">Desfazer ajustes</button>' +
      '</div>' +
      '<div class="oneclick-disclosure"><button data-action="toggleOneClickDetails" data-arg0="__this__">Ver alterações da última execução <span>⌃</span></button><div id="oneClickDetails">' + catalogActiveCount + '/' + catalog.length + ' ajustes marcados como ativos no catálogo local. O 1-Click usa somente ' + safeTweaks.length + ' ajustes seguros e a limpeza selecionada.</div></div>' +
      '<div class="oneclick-disclosure"><button data-action="toggleOneClickDetails" data-arg0="__this__">Entenda os ajustes e a recuperação <span>⌄</span></button><div id="oneClickRecovery" style="display:none;">A revisão mostra os impactos e permite cancelar antes da aplicação.</div></div>';
    const lastReport = window.AppStateManager?.state?.oneClick;
    if (lastReport?.appliedAt) {
      const dateEl = document.getElementById('oneClickLastDate');
      const summaryEl = document.getElementById('oneClickLastSummary');
      const success = (lastReport.results || []).filter(r => r.success).length;
      const total = (lastReport.results || []).length;
      if (dateEl) dateEl.textContent = new Date(lastReport.appliedAt).toLocaleString('pt-BR');
      if (summaryEl) summaryEl.textContent = success + ' ajuste(s) concluído(s) e ' + (total - success) + ' com erro ou atenção.';
    }
  } else if (sub === 'ajustes') {
    renderTweaksList(box, window._tweaksFilterCat || 'todos', window._tweaksSearch || '');
  } else if (sub === 'privacidade') {
    renderPrivacyList(box, window._privacySubCat || 'todas', window._privacyStateFilter || 'todos');
  } else {
    renderSystemSub(box, sub);
  }
}

function renderTweaksList(box, filterCat = 'todos', search = '') {
  if (!box) return;
  window._tweaksFilterCat = filterCat;
  window._tweaksSearch = search;
  const cats = ['todos', 'jogos', 'aparencia', 'energia', 'rede', 'armazenamento', 'atualizacoes', 'privacidade', 'seguranca'];
  const list = (window.TweaksDB || []).filter(t =>
    (filterCat === 'todos' || t.cat === filterCat) &&
    (t.title.toLowerCase().includes(search.toLowerCase()) || t.desc.toLowerCase().includes(search.toLowerCase()))
  );

  let html = '<div class="section-header">' +
    '<div><h2>Ajustes do Windows (' + list.length + ')</h2><p style="font-size:12px;color:var(--text-muted)">Escolha o que quer usar no seu PC.</p></div>' +
    '<button class="btn-glass" data-action="restoreAllDefaults">Restaurar padrão</button></div>';

  html += '<div class="toolbar"><input id="tweaksSearchInput" class="search-input" placeholder="Buscar ajustes..." value="' + escapeBackupText(search) + '" data-action="renderTweaksList" data-action-event="input" data-arg0="@byId:optSubContainer" data-arg1="@winOr:_tweaksFilterCat:todos" data-arg2="__this_value__" />';
  html += cats.map(c => '<button class="pill ' + (filterCat === c ? 'active' : '') + '" data-action="renderTweaksList" data-arg0="@byId:optSubContainer" data-arg1="' + escapeBackupText(c) + '" data-arg2="@winOr:_tweaksSearch:">' + c.toUpperCase() + '</button>').join('');
  html += '</div>';

  html += list.map(t =>
    '<div class="item-row">' +
      '<div class="item-info" style="flex:1;">' +
        '<h4>' + escapeBackupText(t.title) + '</h4><p>' + escapeBackupText(t.desc) + '</p>' +
        '<div style="font-size:10.5px;color:var(--text-muted);margin-top:5px;">Compatível: Windows 10 / 11 • ' + escapeBackupText(t.risk || 'Reversível') + '</div>' +
        '<button class="details-toggle" data-action="togglePanelById" data-arg0="det-' + t.id + '">Detalhes ▾</button>' +
        '<div class="details-box" id="det-' + t.id + '"><strong>Impacto:</strong> ' + escapeBackupText(t.impact) + '<br/><strong>Atenção:</strong> ' + escapeBackupText(t.warn) + '</div>' +
      '</div>' +
      '<label class="switch"><input type="checkbox" ' + (t.active ? 'checked' : '') + ' data-action="toggleTweak" data-action-event="change" data-arg0="' + t.id + '" data-arg1="__this_checked__"><span class="slider"></span></label>' +
    '</div>'
  ).join('');

  box.innerHTML = html;
  const searchInput = document.getElementById('tweaksSearchInput');
  if (searchInput && search) {
    searchInput.focus();
    searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
  }
}

function renderPrivacyList(box, subCat = 'todas', stateFilter = 'todos') {
  if (!box) return;
  window._privacySubCat = subCat;
  window._privacyStateFilter = stateFilter;
  const allPriv = (window.TweaksDB || []).filter(t => t.cat === 'privacidade');
  const filtered = allPriv.filter(t =>
    (subCat === 'todas' || (t.subCat || 'Dados de uso') === subCat) &&
    (stateFilter === 'todos' || (stateFilter === 'ativos' ? t.active : !t.active))
  );

  let html = '<div class="section-header"><div><h2>Privacidade (' + filtered.length + ')</h2><p style="font-size:12px;color:var(--text-muted)">Escolha o que o Windows pode coletar.</p></div></div>';
  html += '<div class="toolbar">';
  html += '<select class="select-dark" data-action="renderPrivacyList" data-action-event="change" data-arg0="@byId:optSubContainer" data-arg1="__this_value__" data-arg2="@winOr:_privacyStateFilter:todos">';
  html += '<option value="todas"' + (subCat === 'todas' ? ' selected' : '') + '>Todas as categorias</option>';
  html += '<option value="Dados de uso"' + (subCat === 'Dados de uso' ? ' selected' : '') + '>Dados de uso</option>';
  html += '<option value="Anúncios e sugestões"' + (subCat === 'Anúncios e sugestões' ? ' selected' : '') + '>Anúncios e sugestões</option>';
  html += '<option value="Pesquisa"' + (subCat === 'Pesquisa' ? ' selected' : '') + '>Pesquisa</option>';
  html += '<option value="Voz e digitação"' + (subCat === 'Voz e digitação' ? ' selected' : '') + '>Voz e digitação</option></select>';
  html += '<select class="select-dark" data-action="renderPrivacyList" data-action-event="change" data-arg0="@byId:optSubContainer" data-arg1="@winOr:_privacySubCat:todas" data-arg2="__this_value__">';
  html += '<option value="todos"' + (stateFilter === 'todos' ? ' selected' : '') + '>Todos os estados</option>';
  html += '<option value="ativos"' + (stateFilter === 'ativos' ? ' selected' : '') + '>Ativados</option>';
  html += '<option value="inativos"' + (stateFilter === 'inativos' ? ' selected' : '') + '>Para ativar</option></select></div>';

  html += filtered.map(t =>
    '<div class="item-row"><div class="item-info" style="flex:1;"><h4>' + escapeBackupText(t.title) + '</h4><p>' + escapeBackupText(t.desc) + '</p></div>' +
    '<label class="switch"><input type="checkbox" ' + (t.active ? 'checked' : '') + ' data-action="toggleTweak" data-action-event="change" data-arg0="' + t.id + '" data-arg1="__this_checked__"><span class="slider"></span></label></div>'
  ).join('');

  box.innerHTML = html;
}

function rerenderActiveTweaksSub() {
  const box = document.getElementById('optSubContainer');
  const activeSub = document.querySelector('.sub-sidebar .side-btn.active')?.dataset.sub;
  if (!box) return;
  if (activeSub === 'privacidade') {
    renderPrivacyList(box, window._privacySubCat || 'todas', window._privacyStateFilter || 'todos');
  } else if (activeSub === 'ajustes') {
    renderTweaksList(box, window._tweaksFilterCat || 'todos', window._tweaksSearch || '');
  }
}

async function toggleTweak(id, state) {
  const tw = (window.TweaksDB || []).find(x => x.id === id);
  if (!tw) return;
  openTweakReview(tw, state);
}

function openTweakReview(tw, state) {
  openModal(
    '<div class="section-header"><div><h3>' + (state ? 'Aplicar ajuste' : 'Restaurar ajuste') + '</h3><p style="font-size:12px;color:var(--text-muted)">Revise o impacto antes de continuar.</p></div><button class="win-btn" data-action="cancelTweakReview" data-arg0="' + tw.id + '">✕</button></div>' +
    '<div class="glass-card" style="margin-bottom:10px;"><h4 style="margin-bottom:5px;">' + escapeBackupText(tw.title) + '</h4><p style="font-size:12px;color:var(--text-muted);">' + escapeBackupText(tw.desc) + '</p></div>' +
    '<div class="item-row"><div class="item-info"><h4>Impacto esperado</h4><p>' + escapeBackupText(tw.impact || 'Pode variar conforme o hardware e o Windows.') + '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Atenção</h4><p>' + escapeBackupText(tw.warn || 'Este ajuste é reversível quando o comando de restauração estiver disponível.') + '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Compatibilidade</h4><p>Windows 10 / 11 • Estado anterior será salvo</p></div></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">' +
      '<button class="btn-glass" data-action="cancelTweakReview" data-arg0="' + tw.id + '">Cancelar</button>' +
      '<button class="btn-neon" data-action="confirmTweak" data-arg0="' + tw.id + '" data-arg1="@bool:' + state + '">' + (state ? 'Confirmar aplicação' : 'Confirmar restauração') + '</button>' +
    '</div>'
  );
}

function cancelTweakReview(id) {
  closeModal();
  rerenderActiveTweaksSub();
}

async function confirmTweak(id, state) {
  const tw = (window.TweaksDB || []).find(t => t.id === id);
  if (!tw) return;
  if (window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  closeModal();
  try {
    const result = await ipc.invoke('exec-command', state ? tw.onCmd : tw.offCmd);
    if (result.ok) tw.active = state;
    await saveTweakState(id, tw.active);
    await window.AppStateManager.recordOperation('Ajustes do Windows', tw.title + ': ' + (tw.active ? 'Ativado' : 'Restaurado'), Boolean(result.ok));
    updateOptPercentage();
    showToast(result.ok ? tw.title + ': ' + (state ? 'Ativado' : 'Restaurado') : 'Falha ao alterar o ajuste.');
    rerenderActiveTweaksSub();
  } finally {
    window._criticalActionRunning = false;
  }
}

async function saveTweakState(id, active) {
  const state = await ipc.invoke('get-app-state');
  const tweaks = { ...(state.tweaks || {}) };
  tweaks[id] = active;
  const saved = await ipc.invoke('save-tweak-states', tweaks);
  if (window.AppStateManager?.state) {
    window.AppStateManager.state.tweaks = saved;
  }
}

async function applyAllOneClick() {
  const selectedIds = Array.from(document.querySelectorAll('.oneclick-tweak:checked')).map(input => input.value);
  const cleanupEnabled = document.getElementById('chkOneClickClean')?.checked;
  const restoreEnabled = document.getElementById('chkOneClickRestore')?.checked;
  const selected = (window.TweaksDB || []).filter(t => selectedIds.includes(t.id));
  if (window._criticalActionRunning) {
    showToast('Uma ação crítica já está em execução.');
    return;
  }
  window._criticalActionRunning = true;

  closeModal();
  openModal(
    '<div class="section-header"><h3>Executando Otimização 1-Click</h3></div>' +
    '<p id="oneClickProgressText" style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">Preparando...</p>' +
    '<div class="progress-track"><div class="progress-fill" id="oneClickProgress" style="width:0%"></div></div>'
  );

  let restoreSuccess = false;
  try {
    if (restoreEnabled) {
      document.getElementById('oneClickProgressText').textContent = 'Criando ponto de restauração...';
      const restoreResult = await ipc.invoke('exec-command', 'powershell -NoProfile -Command "Checkpoint-Computer -Description \'FelipeFPS_1Click_Backup\' -RestorePointType \'MODIFY_SETTINGS\'"');
      restoreSuccess = Boolean(restoreResult.ok);
      if (!restoreSuccess) {
        await window.AppStateManager.recordOperation('Otimização 1-Click', 'Ponto de restauração não criado; execução cancelada', false);
        closeModal();
        showToast('Otimização cancelada: não foi possível criar o ponto de restauração.');
        return;
      }
    }

    const originals = {};
    const results = [];
    for (let i = 0; i < selected.length; i++) {
      const tw = selected[i];
      document.getElementById('oneClickProgressText').textContent = 'Aplicando: ' + tw.title;
      originals[tw.id] = tw.active;
      const result = await ipc.invoke('exec-command', tw.onCmd);
      tw.active = result.ok ? true : originals[tw.id];
      await saveTweakState(tw.id, tw.active);
      results.push({ id: tw.id, title: tw.title, success: Boolean(result.ok), message: result.ok ? 'Aplicado' : 'Falhou' });
      document.getElementById('oneClickProgress').style.width = Math.round(((i + 1) / (selected.length + (cleanupEnabled ? 1 : 0))) * 100) + '%';
    }

    if (cleanupEnabled) {
      document.getElementById('oneClickProgressText').textContent = 'Limpando temporários e caches...';
      const items = await ipc.invoke('scan-cleanup');
      for (const item of items.filter(i => i.cat === 'temporarios' || i.cat === 'navegadores')) {
        await ipc.invoke('clean-target', item.path);
      }
      results.push({ id: 'cleanup', title: 'Limpeza segura', success: true, message: 'Concluída' });
      document.getElementById('oneClickProgress').style.width = '100%';
    }

    const report = {
      originals,
      results,
      cleanupEnabled,
      restoreEnabled,
      restoreSuccess,
      appliedAt: new Date().toISOString()
    };
    const savedOneClick = await ipc.invoke('save-oneclick-state', report);
    if (window.AppStateManager?.state) {
      window.AppStateManager.state.oneClick = savedOneClick;
    }
    await window.AppStateManager.recordOperation('Otimização 1-Click', 'Aplicação concluída', results.every(r => r.success));
    updateOptPercentage();
    renderOneClickReport(report);
  } finally {
    window._criticalActionRunning = false;
  }
}

function toggleOneClickDetails(button) {
  const box = button.nextElementSibling;
  if (!box) return;
  box.style.display = box.style.display === 'none' ? 'block' : 'none';
  const arrow = button.querySelector('span');
  if (arrow) arrow.textContent = box.style.display === 'none' ? '⌄' : '⌃';
}

function openOneClickReview() {
  const selected = Array.from(document.querySelectorAll('.oneclick-tweak:checked'));
  const restore = document.getElementById('chkOneClickRestore')?.checked;
  const cleanup = document.getElementById('chkOneClickClean')?.checked;
  const names = selected.map(input => {
    const tw = (window.TweaksDB || []).find(t => t.id === input.value);
    return tw ? '<li style="margin:5px 0;">' + escapeBackupText(tw.title) + '</li>' : '';
  }).join('');

  openModal(
    '<div class="section-header"><div><h3>Revisar Otimização 1-Click</h3><p style="font-size:12px;color:var(--text-muted);">Confirme apenas as ações desejadas.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card"><strong>Aplicar ajustes:</strong><ul style="padding-left:18px;font-size:12px;margin-top:8px;">' +
    (names || '<li>Nenhum ajuste selecionado</li>') +
    '</ul></div>' +
    '<div class="item-row"><div class="item-info"><h4>Ponto de restauração</h4><p>' + (restore ? 'Será solicitado antes da execução.' : 'Não será criado.') + '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Limpeza segura</h4><p>' + (cleanup ? 'Temporários e cache de navegadores.' : 'Não será executada.') + '</p></div></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">' +
      '<button class="btn-glass" data-action="closeModal">Cancelar</button>' +
      '<button class="btn-neon" data-action="applyAllOneClick" ' + (selected.length === 0 && !cleanup ? 'disabled' : '') + '>Confirmar e aplicar</button>' +
    '</div>'
  );
}

function renderOneClickReport(report) {
  const rows = (report.results || []).map(r =>
    '<div class="item-row"><div class="item-info"><h4>' + escapeBackupText(r.title) + '</h4><p>' + escapeBackupText(r.message) + '</p></div>' +
    '<span style="color:' + (r.success ? '#10b981' : '#ef4444') + ';font-size:11px;font-weight:700;">' + (r.success ? 'OK' : 'ERRO') + '</span></div>'
  ).join('');
  const dateEl = document.getElementById('oneClickLastDate');
  const summaryEl = document.getElementById('oneClickLastSummary');
  if (dateEl) dateEl.textContent = new Date(report.appliedAt).toLocaleString('pt-BR');
  if (summaryEl) {
    const success = (report.results || []).filter(r => r.success).length;
    summaryEl.textContent = success + ' ajuste(s) concluído(s) e ' + ((report.results || []).length - success) + ' com erro ou atenção.';
  }

  openModal(
    '<div class="section-header"><div><h3>Relatório 1-Click</h3><p style="font-size:12px;color:var(--text-muted)">Executado em ' + new Date(report.appliedAt).toLocaleString('pt-BR') + '</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div style="max-height:360px;overflow-y:auto;">' + (rows || '<p style="color:var(--text-muted)">Nenhuma ação executada.</p>') + '</div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">' +
      '<button class="btn-glass" data-action="rollbackOneClick">Reverter ajustes desta execução</button>' +
      '<button class="btn-neon" data-action="closeModal">Concluir</button>' +
    '</div>'
  );
}

async function rollbackOneClick() {
  const state = await ipc.invoke('get-app-state');
  const oneClick = state?.oneClick;
  if (!oneClick?.originals) return showToast('Não há execução para reverter.');
  if (window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  try {
    let failures = 0;
    for (const [id, originalState] of Object.entries(oneClick.originals)) {
      const tw = (window.TweaksDB || []).find(t => t.id === id);
      if (!tw) continue;
      const result = await ipc.invoke('exec-command', originalState ? tw.onCmd : tw.offCmd);
      if (result.ok) {
        tw.active = originalState;
        await saveTweakState(tw.id, tw.active);
      } else {
        failures++;
      }
    }
    updateOptPercentage();
    await window.AppStateManager.recordOperation('Otimização 1-Click', 'Reversão realizada', failures === 0);
    closeModal();
    showToast(failures === 0 ? 'Ajustes desta execução revertidos.' : 'Alguns ajustes não puderam ser revertidos.');
  } finally {
    window._criticalActionRunning = false;
  }
}

async function restoreAllDefaults() {
  openModal(
    '<div class="section-header"><div><h3>Restaurar ajustes do Windows</h3><p style="font-size:12px;color:var(--text-muted)">Esta ação reverte todos os ajustes conhecidos pelo aplicativo.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<p style="font-size:12px;color:var(--text-muted);margin:12px 0;">Os comandos de restauração serão aplicados aos ajustes disponíveis no catálogo.</p>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmRestoreAllDefaults">Confirmar restauração</button></div>'
  );
}

async function confirmRestoreAllDefaults() {
  closeModal();
  if (window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  showToast('Restaurando padrões...');
  try {
    let failures = 0;
    for (const tw of (window.TweaksDB || [])) {
      if (tw.offCmd) {
        const result = await ipc.invoke('exec-command', tw.offCmd);
        if (result.ok) {
          tw.active = false;
          await saveTweakState(tw.id, false);
        } else {
          failures++;
        }
      }
    }
    updateOptPercentage();
    await window.AppStateManager.recordOperation('Ajustes do Windows', 'Restauração em massa', failures === 0);
    showToast(failures ? failures + ' ajuste(s) não puderam ser restaurados.' : 'Ajustes restaurados ao padrão.');
  } finally {
    window._criticalActionRunning = false;
  }
}

function updateOptPercentage() {
  const db = window.TweaksDB || [];
  if (!db.length) return;
  const activeCount = db.filter(t => t.active).length;
  const pct = ((activeCount / db.length) * 100).toFixed(1).replace('.', ',');
  const elPct = document.getElementById('homeOptPct');
  const elStat = document.getElementById('statAjustes');
  if (elPct) elPct.textContent = pct + '%';
  if (elStat) elStat.textContent = activeCount + '/' + db.length;
  updateHomeOptimizationSummary();
  syncGameTweakCheckboxes();
}

function syncGameTweakCheckboxes() {
  for (const tweakId of ['game-mode', 'game-dvr']) {
    const tweak = (window.TweaksDB || []).find(t => t.id === tweakId);
    const checkbox = document.querySelector('input[data-action="openGameTweakReview"][data-arg0="' + tweakId + '"]');
    if (tweak && checkbox) checkbox.checked = Boolean(tweak.active);
  }
}

function updateHomeOptimizationSummary() {
  const db = window.TweaksDB || [];
  const updateCount = (id, category) => {
    const items = db.filter(t => t.cat === category);
    const element = document.getElementById(id);
    if (element) element.textContent = items.filter(t => t.active).length + '/' + items.length;
  };
  updateCount('homeEnergySummary', 'energia');
  updateCount('homePrivacySummary', 'privacidade');
}
async function renderSystemSub(box, sub) {
  if (sub === 'energia') {
    const plans = await ipc.invoke('get-power-plans');
    window._powerPlansCache = Array.isArray(plans) ? plans : [];
    let html = '<div class="section-header"><div><h2>Energia</h2><p style="font-size:12px;color:var(--text-muted)">Gerencie planos de energia e desempenho.</p></div>';
    html += '<div style="display:flex;gap:8px;"><button class="btn-glass" data-action="importPowPlan">' + iconSvg('folder') + ' Importar .pow</button>';
    html += '<button class="btn-neon" data-action="addUltimatePlan">+ Adicionar plano</button></div></div><div style="margin-top:14px;">';
    html += window._powerPlansCache.map((p, idx) =>
      '<div class="item-row"><div class="item-info"><h4>' + escapeBackupText(p.name) + '</h4><p>GUID: ' + escapeBackupText(p.guid) + '</p></div>' +
      '<button class="' + (p.active ? 'btn-neon' : 'btn-glass') + '" data-action="activatePowerPlanByIndex" data-arg0=" + idx + ">' + (p.active ? 'Em uso' : 'Usar plano') + '</button></div>'
    ).join('');
    html += '</div>';
    box.innerHTML = html;
  } else if (sub === 'inicializacao') {
    const startupItems = await ipc.invoke('get-startup');
    if (!Array.isArray(startupItems)) {
      const error = startupItems && startupItems.error
        ? escapeScheduledTaskHtml(startupItems.error)
        : 'O Windows não retornou os itens de inicialização.';
      box.innerHTML = '<div class="item-row"><div class="item-info"><h4>Falha ao carregar a inicialização</h4><p>' + error + '</p></div></div>';
      return;
    }
    window._startupCache = startupItems;
    renderStartupFiltered(box, 'todos', '');
  } else if (sub === 'limpeza') {
    renderCleanupList(box, 'todas');
  } else if (sub === 'servicos') {
    window._servicesCache = await ipc.invoke('get-services');
    renderServicesFiltered(box, 'todos', '');
  } else if (sub === 'aplicativos') {
    window._installedAppsCache = await ipc.invoke('get-apps');
    window._installedAppsFilter = 'todos';
    window._installedAppsSearch = '';
    renderInstalledApps(box);
  } else if (sub === 'tarefas') {
    await loadScheduledTasks(box);
  } else {
    box.innerHTML = '<div class="item-row"><div class="item-info"><h4>Seção indisponível</h4><p>Selecione uma opção da barra lateral.</p></div></div>';
  }
}

function filterInstalledApps(search) {
  window._installedAppsSearch = search;
  renderInstalledApps(document.getElementById('optSubContainer'));
}

function setInstalledAppsFilter(filter) {
  window._installedAppsFilter = filter;
  renderInstalledApps(document.getElementById('optSubContainer'));
}

function renderInstalledApps(box = document.getElementById('optSubContainer')) {
  if (!box) return;
  const apps = Array.isArray(window._installedAppsCache) ? window._installedAppsCache : [];
  const filter = window._installedAppsFilter || 'todos';
  const search = (window._installedAppsSearch || '').trim().toLocaleLowerCase('pt-BR');
  const filtered = apps.filter(app => {
    const kindMatch = filter === 'todos' || app.Kind === filter;
    const text = [app.Name, app.Publisher, app.Version, app.PackageFullName]
      .filter(Boolean).join(' ').toLocaleLowerCase('pt-BR');
    return kindMatch && (!search || text.includes(search));
  });

  const html =
    '<div class="section-header"><div><h2>Aplicativos instalados (' + apps.length + ')</h2>' +
    '<p style="font-size:12px;color:var(--text-muted)">Programas desktop e aplicativos da Microsoft Store presentes neste usuário ou sistema.</p></div></div>' +
    '<div class="toolbar">' +
    '<input id="installedAppsSearch" class="search-input" placeholder="Buscar aplicativos..." value="' +
    escapeBackupText(window._installedAppsSearch || '') + '" data-action="filterInstalledApps" data-action-event="input" data-arg0="__this_value__" />' +
    '<button class="pill ' + (filter === 'todos' ? 'active' : '') + '" data-action="setInstalledAppsFilter" data-arg0="todos">TODOS</button>' +
    '<button class="pill ' + (filter === 'desktop' ? 'active' : '') + '" data-action="setInstalledAppsFilter" data-arg0="desktop">DESKTOP</button>' +
    '<button class="pill ' + (filter === 'store' ? 'active' : '') + '" data-action="setInstalledAppsFilter" data-arg0="store">MICROSOFT STORE</button>' +
    '</div>' +
    (filtered.length ? filtered.map((app, index) => {
      const sourceIndex = apps.indexOf(app);
      const name = escapeBackupText(app.Name || 'Nome indisponível');
      const publisher = escapeBackupText(app.Publisher || 'Fornecedor indisponível');
      const version = escapeBackupText(app.Version || 'Versão indisponível');
      const kindLabel = app.Kind === 'desktop' ? 'Desktop' : 'Microsoft Store';
      const removeEnabled = Boolean(app.RemoveCommand);
      return '<div class="item-row">' +
        '<div class="item-info" style="flex:1;"><h4>' + name + '</h4>' +
        '<p>' + kindLabel + ' • ' + publisher + ' • ' + version + '</p></div>' +
        '<button class="btn-glass" ' + (removeEnabled ? '' : 'disabled ') +
        'data-action="openInstalledAppRemovalReview" data-arg0=" + sourceIndex + ">Remover</button></div>';
    }).join('') : '<div class="item-row"><div class="item-info"><h4>Nenhum aplicativo encontrado</h4><p>Tente outra busca ou categoria.</p></div></div>');

  box.innerHTML = html;
  const input = document.getElementById('installedAppsSearch');
  if (input) {
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
}

function openInstalledAppRemovalReview(index) {
  const apps = Array.isArray(window._installedAppsCache) ? window._installedAppsCache : [];
  const app = apps[index];
  if (!app || !app.RemoveCommand) return showToast('Este aplicativo não informou um desinstalador seguro.');

  openWindowsActionReview(
    'Aplicativos',
    'Remover ' + (app.Name || 'aplicativo'),
    app.Kind === 'store'
      ? 'Remove o aplicativo da Microsoft Store para o usuário atual. Pode ser restaurado pela Store.'
      : 'Executa o desinstalador registrado pelo aplicativo. Arquivos e configurações podem variar.',
    app.RemoveCommand,
    false,
    'Tipo: ' + (app.Kind === 'store' ? 'Microsoft Store' : 'Desktop') +
      ' • Fornecedor: ' + (app.Publisher || 'não informado')
  );
}

async function loadScheduledTasks(box = document.getElementById('optSubContainer')) {
  if (!box) return;
  box.innerHTML = '<div class="scheduled-tasks-message">Consultando as tarefas do Windows...</div>';

  const catalog = window.ScheduledTasksDB || [];
  if (!catalog.length) {
    box.innerHTML = '<div class="scheduled-tasks-message">O catálogo de tarefas está vazio.</div>';
    return;
  }

  let result;
  try {
    result = await ipc.invoke('get-scheduled-task-status', catalog.map(task => task.path));
  } catch (error) {
    console.error('Falha ao consultar tarefas agendadas:', error);
    box.innerHTML = '<div class="scheduled-tasks-message scheduled-tasks-error"><strong>Falha ao carregar tarefas.</strong><p>' +
      escapeScheduledTaskHtml(error?.message || 'Não foi possível consultar o Agendador de Tarefas.') +
      '</p><button class="btn-glass" data-action="refreshScheduledTasks">Tentar novamente</button></div>';
    return;
  }
  if (!result || !result.ok) {
    const error = result?.error || 'Não foi possível consultar o Agendador de Tarefas.';
    box.innerHTML = '<div class="scheduled-tasks-message scheduled-tasks-error"><strong>Falha ao carregar tarefas.</strong><p>' +
      escapeScheduledTaskHtml(error) + '</p><button class="btn-glass" data-action="refreshScheduledTasks">Tentar novamente</button></div>';
    return;
  }
  if (!Array.isArray(result.tasks) || result.tasks.some(task => !task || typeof task.path !== 'string')) {
    box.innerHTML = '<div class="scheduled-tasks-message scheduled-tasks-error"><strong>Resposta inválida do Windows.</strong><p>Tente atualizar a lista.</p>' +
      '<button class="btn-glass" data-action="refreshScheduledTasks">Tentar novamente</button></div>';
    return;
  }

  const statusByPath = new Map(result.tasks.map(task => [task.path, task]));
  window._scheduledTaskRows = catalog.map(task => ({
    ...task,
    ...(statusByPath.get(task.path) || { exists: false, enabled: false, state: 'Missing' })
  }));
  window._scheduledTaskSearch = window._scheduledTaskSearch || '';
  window._scheduledTaskShowMissing = Boolean(window._scheduledTaskShowMissing);
  renderScheduledTaskList(box);
}

function refreshScheduledTasks() {
  loadScheduledTasks();
}

function filterScheduledTasks(search) {
  window._scheduledTaskSearch = search;
  const box = document.getElementById('optSubContainer');
  renderScheduledTaskList(box);
  const input = document.getElementById('scheduledTaskSearch');
  if (input) {
    input.focus();
    input.setSelectionRange(search.length, search.length);
  }
}

function toggleMissingScheduledTasks() {
  window._scheduledTaskShowMissing = !window._scheduledTaskShowMissing;
  renderScheduledTaskList(document.getElementById('optSubContainer'));
}

function renderScheduledTaskList(box = document.getElementById('optSubContainer')) {
  if (!box || !Array.isArray(window._scheduledTaskRows)) return;
  const search = (window._scheduledTaskSearch || '').trim().toLocaleLowerCase('pt-BR');
  const showMissing = Boolean(window._scheduledTaskShowMissing);
  const tasks = window._scheduledTaskRows.filter(task => {
    if (!showMissing && !task.exists) return false;
    return [task.name, task.desc, task.group, task.path].some(value =>
      String(value || '').toLocaleLowerCase('pt-BR').includes(search)
    );
  });
  const availableCount = window._scheduledTaskRows.filter(task => task.exists).length;
  const groupNames = [...new Set(window._scheduledTaskRows.map(task => task.group))];
  const escapedSearch = escapeScheduledTaskHtml(window._scheduledTaskSearch || '');
  let html = '<div class="section-header scheduled-tasks-header"><div><h2>Tarefas em segundo plano</h2>' +
    '<p>Consulte os estados reais e gerencie os grupos de tarefas do Windows.</p></div>' +
    '<button class="btn-glass" data-action="refreshScheduledTasks">Atualizar</button></div>';
  html += '<div class="scheduled-tasks-toolbar"><input id="scheduledTaskSearch" class="search-input" placeholder="Pesquisar tarefas..." value="' +
    escapedSearch + '" data-action="filterScheduledTasks" data-action-event="input" data-arg0="__this_value__" />' +
    '<span class="scheduled-task-count">' + window._scheduledTaskRows.length + ' grupos · ' + availableCount + ' presentes</span>' +
    '<button class="btn-glass" data-action="toggleMissingScheduledTasks">' +
    (showMissing ? 'Ocultar ausentes' : 'Mostrar ausentes') +
    (!showMissing && availableCount < window._scheduledTaskRows.length ? ' (' + (window._scheduledTaskRows.length - availableCount) + ')' : '') +
    '</button></div>';

  if (!tasks.length) {
    html += '<div class="scheduled-tasks-message">Nenhuma tarefa corresponde à busca atual.</div>';
    box.innerHTML = html;
    return;
  }

  for (const group of groupNames) {
    const groupTasks = tasks.filter(task => task.group === group);
    if (!groupTasks.length) continue;
    const enabledCount = groupTasks.filter(task => task.exists && task.enabled).length;
    const existingCount = groupTasks.filter(task => task.exists).length;
    const groupState = existingCount > 0 && enabledCount === 0 ? 'Todas desativadas' : 'Tarefas do grupo';
    html += '<section class="scheduled-task-group"><div class="scheduled-task-group-header"><h3>' +
      escapeScheduledTaskHtml(group) + '</h3><span>' + groupTasks.length + ' tarefa(s)</span>' +
      '<span class="scheduled-task-group-state">' + groupState + '</span></div>';
    html += groupTasks.map(task => {
      const statusText = !task.exists ? 'Ausente' : task.state === 'Running' ? 'Em execução' : task.enabled ? 'Ativada' : 'Desativada';
      const statusClass = !task.exists ? 'missing' : task.enabled ? 'enabled' : 'disabled';
      const action = task.exists
        ? '<button class="btn-glass scheduled-task-action" data-action="reviewScheduledTaskChange" data-arg0="@closestDataset:.scheduled-task-item:taskPath" data-arg1="@bool:' + String(!task.enabled) + '">' + (task.enabled ? 'Desativar' : 'Ativar') + '</button>'
        : '';
      const path = escapeScheduledTaskHtml(task.path);
      return '<article class="scheduled-task-item" data-task-path="' + path + '">' +
        '<div class="scheduled-task-row"><button class="scheduled-task-expand" aria-expanded="false" data-action="toggleScheduledTaskDetails" data-arg0="__this__">' +
        '<span class="scheduled-task-copy"><strong>' + escapeScheduledTaskHtml(task.name) + '</strong><span>' +
        escapeScheduledTaskHtml(task.desc) + '</span></span><span class="scheduled-task-chevron">⌄</span></button>' +
        '<span class="scheduled-task-state ' + statusClass + '">' + statusText + '</span>' + action + '</div>' +
        '<div class="scheduled-task-details" hidden><span>Local: ' + path + '</span><span>Estado do Windows: ' +
        escapeScheduledTaskHtml(task.state || 'Não disponível') + '</span>' +
        (!task.exists ? '<span>Esta tarefa não está presente nesta instalação do Windows.</span>' : '') +
        '</div></article>';
    }).join('');
    html += '</section>';
  }

  box.innerHTML = html;
}

function escapeScheduledTaskHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function toggleScheduledTaskDetails(button) {
  const card = button.closest('.scheduled-task-item');
  const details = card?.querySelector('.scheduled-task-details');
  if (!details) return;
  details.hidden = !details.hidden;
  button.setAttribute('aria-expanded', String(!details.hidden));
}

function reviewScheduledTaskChange(taskPath, enabled) {
  const task = (window._scheduledTaskRows || []).find(item => item.path === taskPath);
  if (!task || !task.exists || typeof enabled !== 'boolean') {
    showToast('Não foi possível identificar a tarefa selecionada.');
    return;
  }
  if (window._criticalActionRunning) {
    showToast('Uma ação crítica já está em execução.');
    return;
  }

  window._pendingScheduledTask = { path: task.path, enabled, name: task.name };
  const action = enabled ? 'Ativar' : 'Desativar';
  openModal(
    '<div class="section-header"><div><h3>' + action + ' ' + escapeScheduledTaskHtml(task.name) +
    '</h3><p style="font-size:12px;color:var(--text-muted)">Revise a alteração antes de aplicá-la.</p></div>' +
    '<button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="item-row"><div class="item-info"><h4>Sobre esta tarefa</h4><p>' +
    escapeScheduledTaskHtml(task.desc) + '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Impacto</h4><p>' +
    (enabled ? 'Permite que o Windows volte a executar esta tarefa conforme o agendamento.' :
      'Impede novas execuções agendadas deste recurso do Windows. Alguns recursos relacionados podem deixar de atualizar ou funcionar.') +
    '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Local</h4><p>' + escapeScheduledTaskHtml(task.path) +
    '</p></div></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Cancelar</button>' +
    '<button class="btn-neon" data-action="confirmScheduledTaskChange">Confirmar alteração</button></div>'
  );
}

async function confirmScheduledTaskChange() {
  const task = window._pendingScheduledTask;
  if (!task || window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  closeModal();
  try {
    const result = await ipc.invoke('set-scheduled-task', { path: task.path, enabled: task.enabled });
    let historySaved = true;
    try {
      await window.AppStateManager.recordOperation('Tarefas em segundo plano',
        (task.enabled ? 'Ativar ' : 'Desativar ') + task.name, Boolean(result.ok));
    } catch (error) {
      historySaved = false;
      console.error('Falha ao registrar a alteração da tarefa:', error);
    }
    showToast(result.ok
      ? task.name + (task.enabled ? ' ativada.' : ' desativada.') +
        (historySaved ? '' : ' Não foi possível salvar no histórico.')
      : 'Falha ao alterar a tarefa: ' + (result.stderr || 'verifique as permissões do Windows.'));
    if (result.ok && document.querySelector('.sub-sidebar .side-btn.active')?.dataset.sub === 'tarefas') {
      await loadScheduledTasks();
    }
  } catch (error) {
    console.error('Falha ao alterar tarefa agendada:', error);
    showToast('Erro ao alterar a tarefa. Consulte o registro de operações.');
  } finally {
    window._pendingScheduledTask = null;
    window._criticalActionRunning = false;
  }
}

function renderStartupFiltered(box, tab = 'todos', search = '') {
  const all = window._startupCache || [];
  window._startupFilter = tab;
  window._startupSearch = search;
  const normalizedSearch = search.toLowerCase();
  const filtered = all.map((app, index) => ({ app, index })).filter(({ app }) => {
    const matchesSearch = (app.Name || '').toLowerCase().includes(normalizedSearch) ||
      (app.Command || '').toLowerCase().includes(normalizedSearch);
    const matchesStatus = tab === 'todos' ||
      (tab === 'ativos' ? app.Enabled : !app.Enabled);
    return matchesSearch && matchesStatus;
  });

  let html = '<div class="section-header"><div><h2>Inicialização (' + filtered.length + ')</h2><p style="font-size:12px;color:var(--text-muted)">Aplicativos que iniciam com o Windows. Itens sem estado compatível são exibidos apenas para consulta.</p></div>';
  html += '<div style="display:flex;gap:6px;">';
  html += '<button class="pill ' + (tab === 'todos' ? 'active' : '') + '" data-action="renderStartupFiltered" data-arg0="@byId:optSubContainer" data-arg1="todos" data-arg2="@winOr:_startupSearch:">Todos</button>';
  html += '<button class="pill ' + (tab === 'ativos' ? 'active' : '') + '" data-action="renderStartupFiltered" data-arg0="@byId:optSubContainer" data-arg1="ativos" data-arg2="@winOr:_startupSearch:">Ativados</button>';
  html += '<button class="pill ' + (tab === 'desativados' ? 'active' : '') + '" data-action="renderStartupFiltered" data-arg0="@byId:optSubContainer" data-arg1="desativados" data-arg2="@winOr:_startupSearch:">Desativados</button></div></div>';
  html += '<div class="toolbar"><input class="search-input" style="flex:1;" placeholder="Buscar aplicativo..." value="' + escapeScheduledTaskHtml(search) + '" data-action="renderStartupFiltered" data-action-event="input" data-arg0="@byId:optSubContainer" data-arg1="@winOr:_startupFilter:todos" data-arg2="__this_value__" /></div>';

  html += filtered.map(({ app, index }) => {
    const status = app.Enabled ? 'Ativado' : 'Desativado';
    return '<div class="item-row">' +
      '<div class="item-info" style="flex:1;"><h4>' + escapeScheduledTaskHtml(app.Name) + '</h4><p>' + escapeScheduledTaskHtml(app.Command) + '</p>' +
      '<div class="startup-status">' + status + (app.Location ? ' • ' + escapeScheduledTaskHtml(app.Location) : '') + '</div>' +
      '<button class="details-toggle" data-action="togglePanelById" data-arg0="st-opt-' + index + '">Mais opções ▾</button>' +
      '<div class="details-box" id="st-opt-' + index + '">' +
        '<button class="btn-glass" style="padding:4px 8px;font-size:11px;margin-right:6px;" data-action="copyStartupValue" data-arg0=" + index + " data-arg1="Name">Copiar nome</button>' +
        '<button class="btn-glass" style="padding:4px 8px;font-size:11px;margin-right:6px;" data-action="copyStartupValue" data-arg0=" + index + " data-arg1="Command">Copiar comando</button>' +
      '</div></div>' +
      (app.CanToggle
        ? '<label class="switch" title="Alterar estado de inicialização"><input type="checkbox" ' + (app.Enabled ? 'checked' : '') + ' data-action="toggleStartupApp" data-action-event="change" data-arg0=" + index + " data-arg1="__this_checked__"><span class="slider"></span></label>'
        : '<span class="startup-status" title="O Windows não expõe um controle seguro para este item">Somente leitura</span>') +
    '</div>';
  }).join('');

  box.innerHTML = html;
}

function copyStartupValue(index, property) {
  const app = (window._startupCache || [])[index];
  const value = app && (property === 'Name' || property === 'Command') ? app[property] : null;
  if (value == null) {
    showToast('Não foi possível localizar o item de inicialização.');
    return;
  }
  navigator.clipboard.writeText(String(value))
    .then(() => showToast(property === 'Name' ? 'Nome copiado!' : 'Comando copiado!'))
    .catch(error => {
      console.error('Falha ao copiar item de inicialização:', error);
      showToast('Não foi possível copiar este item.');
    });
}
function renderServicesFiltered(box, filter = 'todos', search = '') {
  if (!box) return;
  const all = window._servicesCache || [];
  window._servicesFilter = filter;
  window._servicesSearch = search;
  const query = search.toLowerCase();
  const filtered = all.map((s, sourceIndex) => ({ s, sourceIndex })).filter(({ s }) => {
    const m = (s.DisplayName || '').toLowerCase().includes(query) ||
              (s.Name || '').toLowerCase().includes(query);
    if (filter === 'execucao') return m && s.Status === 'Running';
    if (filter === 'parados') return m && s.Status === 'Stopped';
    return m;
  });

  let html = '<div class="section-header"><div><h2>Serviços do Windows (' + filtered.length + ')</h2><p style="font-size:12px;color:var(--text-muted)">Gerencie os serviços do sistema.</p></div>';
  html += '<div style="display:flex;gap:6px;">';
  html += '<button class="pill ' + (filter === 'todos' ? 'active' : '') + '" data-action="renderServicesFiltered" data-arg0="@byId:optSubContainer" data-arg1="todos" data-arg2="@winOr:_servicesSearch:">Todos</button>';
  html += '<button class="pill ' + (filter === 'execucao' ? 'active' : '') + '" data-action="renderServicesFiltered" data-arg0="@byId:optSubContainer" data-arg1="execucao" data-arg2="@winOr:_servicesSearch:">Em execução</button>';
  html += '<button class="pill ' + (filter === 'parados' ? 'active' : '') + '" data-action="renderServicesFiltered" data-arg0="@byId:optSubContainer" data-arg1="parados" data-arg2="@winOr:_servicesSearch:">Parados</button></div></div>';
  html += '<div class="toolbar"><input id="servicesSearchInput" class="search-input" style="flex:1;" placeholder="Buscar serviço..." value="' + escapeBackupText(search) + '" data-action="renderServicesFiltered" data-action-event="input" data-arg0="@byId:optSubContainer" data-arg1="@winOr:_servicesFilter:todos" data-arg2="__this_value__" /></div>';

  html += filtered.map(({ s, sourceIndex }) => {
    const stColor = s.Status === 'Running' ? '#10b981' : '#94a3b8';
    const stText = s.Status === 'Running' ? 'Em execução' : 'Parado';
    const actBtn = s.Status === 'Running' ? 'Parar' : 'Iniciar';
    return '<div class="item-row">' +
      '<div class="item-info"><h4>' + escapeBackupText(s.DisplayName) + '</h4><p>' + escapeBackupText(s.Name) + ' • <strong style="color:' + stColor + '">' + stText + '</strong></p></div>' +
      '<div style="display:flex;gap:6px;">' +
        '<select class="select-dark" data-action="openServiceStartTypeReviewByIndex" data-action-event="change" data-arg0=" + sourceIndex + " data-arg1="__this_value__">' +
          '<option value="auto"' + (s.StartType === 'Automatic' ? ' selected' : '') + '>Automático</option>' +
          '<option value="demand"' + (s.StartType === 'Manual' ? ' selected' : '') + '>Manual</option>' +
          '<option value="disabled"' + (s.StartType === 'Disabled' ? ' selected' : '') + '>Desativado</option>' +
        '</select>' +
        '<button class="btn-glass" data-action="openServiceStateReviewByIndex" data-arg0=" + sourceIndex + ">' + actBtn + '</button>' +
      '</div></div>';
  }).join('');

  box.innerHTML = html;
  const searchInput = document.getElementById('servicesSearchInput');
  if (searchInput && search) {
    searchInput.focus();
    searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
  }
}

async function renderCleanupList(box, cat = 'todas') {
  const items = await ipc.invoke('scan-cleanup');
  window._cleanupCache = Array.isArray(items) ? items : [];
  const filtered = window._cleanupCache.map((item, sourceIndex) => ({ item, sourceIndex }))
    .filter(({ item }) => cat === 'todas' || item.cat === cat);
  const totalMB = filtered.reduce((acc, { item }) => acc + parseFloat(item.sizeMB || 0), 0).toFixed(1);

  let html = '<div class="section-header"><div><h2>Liberar espaço</h2><p style="font-size:12px;color:var(--text-muted)">Apague temporários e cache.</p></div>';
  html += '<div style="display:flex;gap:8px;align-items:center;"><span style="color:var(--purple-bright);font-weight:700;">' + totalMB + ' MB</span>';
  html += '<button class="btn-neon" data-action="cleanAllItems" data-arg0="' + escapeBackupText(cat) + '">' + iconSvg('clean') + ' Limpar categoria</button></div></div>';
  html += '<div class="toolbar"><select class="select-dark" data-action="renderCleanupList" data-action-event="change" data-arg0="@byId:optSubContainer" data-arg1="__this_value__">';
  html += '<option value="todas"' + (cat === 'todas' ? ' selected' : '') + '>Todas as categorias</option>';
  html += '<option value="temporarios"' + (cat === 'temporarios' ? ' selected' : '') + '>Arquivos temporários</option>';
  html += '<option value="navegadores"' + (cat === 'navegadores' ? ' selected' : '') + '>Navegadores</option>';
  html += '<option value="aplicativos"' + (cat === 'aplicativos' ? ' selected' : '') + '>Aplicativos</option>';
  html += '<option value="sistema"' + (cat === 'sistema' ? ' selected' : '') + '>Registros do sistema</option>';
  html += '<option value="graficos"' + (cat === 'graficos' ? ' selected' : '') + '>Gráficos de jogos</option></select></div>';

  html += filtered.map(({ item: i, sourceIndex }) =>
    '<div class="item-row"><div class="item-info"><h4>' + escapeBackupText(i.name) + '</h4><p>' + escapeBackupText(i.desc) + ' (' + i.fileCount + ' arquivos)</p></div>' +
    '<div style="display:flex;align-items:center;gap:12px;"><span style="color:var(--purple-bright);font-weight:700;">' + escapeBackupText(i.sizeMB) + ' MB</span>' +
    '<button class="btn-glass" data-action="cleanSingleByIndex" data-arg0="@num:' + sourceIndex + '" data-arg1="' + escapeBackupText(cat) + '">Limpar</button></div></div>'
  ).join('');

  box.innerHTML = html;
}

async function cleanSingleByIndex(index, cat) {
  const target = (window._cleanupCache || [])[index];
  if (!target?.path) return showToast('Pasta de limpeza indisponível.');
  openCleanupReview([target.path], cat, 'Limpeza de uma categoria');
}

async function cleanSingle(folderPath, cat) {
  openCleanupReview([folderPath], cat, 'Limpeza de uma categoria');
}

async function cleanAllItems(cat) {
  const items = await ipc.invoke('scan-cleanup');
  const selected = items.filter(i => cat === 'todas' || i.cat === cat);
  openCleanupReview(selected.map(i => i.path).filter(Boolean), cat, cat === 'todas' ? 'Limpeza completa' : 'Limpeza da categoria');
}

function openCleanupReview(paths, cat, title) {
  const unique = Array.from(new Set(paths));
  window._cleanupReviewPaths = unique;
  window._cleanupReviewCat = cat;
  openModal(
    '<div class="section-header"><div><h3>' + escapeBackupText(title) + '</h3><p style="font-size:12px;color:var(--text-muted)">Ação limitada a arquivos temporários e caches conhecidos.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card"><strong>Pastas selecionadas:</strong><ul style="font-size:12px;margin:8px 0 0;padding-left:18px;max-height:180px;overflow-y:auto;">' +
      (unique.length ? unique.map(p => '<li style="margin:4px 0;">' + escapeBackupText(p) + '</li>').join('') : '<li>Nenhuma pasta encontrada</li>') +
    '</ul></div>' +
    '<p style="font-size:12px;color:var(--text-muted);margin:12px 0;">Arquivos em uso podem permanecer intactos.</p>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmCleanup" ' + (unique.length ? '' : 'disabled') + '>Confirmar limpeza</button></div>'
  );
}

async function confirmCleanup() {
  closeModal();
  const paths = window._cleanupReviewPaths || [];
  const cat = window._cleanupReviewCat || 'todas';
  let failures = 0;
  for (const folderPath of paths) {
    const result = await ipc.invoke('clean-target', folderPath);
    if (!result.ok) failures++;
  }
  await window.AppStateManager.recordOperation('Limpeza', cat === 'todas' ? 'Limpeza completa' : 'Limpeza da categoria', failures === 0);
  showToast(failures === 0 ? 'Limpeza concluída.' : 'Algumas pastas não puderam ser limpas.');
  renderCleanupList(document.getElementById('optSubContainer'), cat);
}

function openServiceStartTypeReviewByIndex(index, startType) {
  const s = (window._servicesCache || [])[index];
  if (!s) return;
  openServiceStartTypeReview(s.Name, s.DisplayName, startType);
}

function openServiceStateReviewByIndex(index) {
  const s = (window._servicesCache || [])[index];
  if (!s) return;
  const running = s.Status === 'Running';
  const verb = running ? 'stop' : 'start';
  openWindowsActionReview(
    'Serviços',
    (running ? 'Parar ' : 'Iniciar ') + s.Name,
    running ? 'Pode interromper recursos associados a este serviço.' : 'Pode iniciar recursos associados a este serviço.',
    'sc ' + verb + ' "' + s.Name + '"',
    true,
    s.DisplayName || s.Name
  );
}

function openServiceStartTypeReview(name, displayName, startType) {
  const labels = { auto: 'Automático', demand: 'Manual', disabled: 'Desativado' };
  openWindowsActionReview(
    'Serviços',
    'Alterar inicialização: ' + displayName,
    'Muda como o serviço será iniciado pelo Windows. O modo Desativado pode impedir recursos associados.',
    'sc config "' + name + '" start= ' + startType,
    true,
    'Novo tipo: ' + (labels[startType] || startType) + ' • Serviço: ' + name
  );
}

function openWindowsActionReview(module, title, impact, cmd, reversible, details) {
  if (window._criticalActionRunning) {
    showToast('Uma ação crítica já está em execução.');
    return;
  }
  window._pendingWindowsAction = { module, title, impact, cmd, reversible, details };
  openModal(
    '<div class="section-header"><div><h3>' + escapeBackupText(title) + '</h3><p style="font-size:12px;color:var(--text-muted)">Revise a ação antes de alterar o Windows.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card" style="margin-bottom:10px;"><strong>Módulo:</strong> ' + escapeBackupText(module) + '</div>' +
    '<div class="item-row"><div class="item-info"><h4>Impacto</h4><p>' + escapeBackupText(impact) + '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Detalhes</h4><p>' + escapeBackupText(details || 'Nenhum detalhe adicional.') + '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Reversibilidade</h4><p>' + (reversible ? 'Esta ação deverá ser revertida manualmente ou pela própria tela.' : 'Esta ação pode exigir reinstalação ou restauração.') + '</p></div></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmWindowsAction">Confirmar alteração</button></div>'
  );
}

async function confirmWindowsAction() {
  const action = window._pendingWindowsAction;
  if (!action) return;
  if (window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  closeModal();
  try {
    const result = await ipc.invoke('exec-command', action.cmd);
    await window.AppStateManager.recordOperation(action.module, action.title, Boolean(result.ok));
    showToast(result.ok ? action.title + ': concluído.' : 'Falha ao executar: ' + action.title);
    if (result.ok) {
      if (window._gameSwitchCheckbox) {
        window._gameSwitchCheckbox.checked = Boolean(window._gameSwitchEnabled);
      }
      if (window._gameSwitchTweakId) {
        const tw = (window.TweaksDB || []).find(t => t.id === window._gameSwitchTweakId);
        if (tw) {
          tw.active = Boolean(window._gameSwitchEnabled);
          await saveTweakState(tw.id, tw.active);
          updateOptPercentage();
        }
      }
    }
    const sub = document.querySelector('.sub-sidebar .side-btn.active')?.dataset.sub;
    if (sub) renderOptSub(sub);
  } finally {
    window._gameSwitchCheckbox = null;
    window._gameSwitchTweakId = null;
    window._pendingWindowsAction = null;
    window._criticalActionRunning = false;
  }
}

function activatePowerPlanByIndex(index) {
  const plan = (window._powerPlansCache || [])[index];
  if (!plan) return;
  activatePowerPlan(plan.guid, plan.name);
}

async function activatePowerPlan(guid, name) {
  openWindowsActionReview(
    'Plano de energia',
    'Usar plano ' + name,
    'Altera a política de energia ativa do Windows. Pode afetar consumo, desempenho e ruído térmico.',
    'powercfg /setactive ' + guid,
    true,
    'GUID: ' + guid
  );
}

async function addUltimatePlan() {
  openWindowsActionReview(
    'Plano de energia',
    'Adicionar plano Desempenho Máximo',
    'Pode duplicar um plano de energia fornecido pelo Windows e aumentar consumo e aquecimento.',
    'powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61',
    true,
    'O plano poderá ser ativado ou removido posteriormente.'
  );
}

async function importPowPlan() {
  const r = await ipc.invoke('import-pow-plan');
  if (!r.canceled) {
    showToast(r.ok ? 'Plano .pow importado!' : 'Erro ao importar');
    renderSystemSub(document.getElementById('optSubContainer'), 'energia');
  }
}

function toggleStartupApp(index, enable) {
  const app = (window._startupCache || [])[index];
  if (!app || !app.CanToggle || !app.ApprovalPath) {
    showToast('O Windows não oferece um controle compatível para este item.');
    renderStartupFiltered(document.getElementById('optSubContainer'), window._startupFilter || 'todos', window._startupSearch || '');
    return;
  }
  window._pendingStartupChange = { index, enabled: Boolean(enable) };
  openModal(
    '<div class="section-header"><div><h3>' + (enable ? 'Ativar na inicialização' : 'Desativar na inicialização') +
    '</h3><p style="font-size:12px;color:var(--text-muted)">Revise a alteração antes de confirmar.</p></div>' +
    '<button class="win-btn" data-action="cancelStartupAppChange">✕</button></div>' +
    '<div class="glass-card"><h4>' + escapeScheduledTaskHtml(app.Name) + '</h4><p style="font-size:12px;color:var(--text-muted);margin-top:5px;">' +
    (enable ? 'Este aplicativo poderá iniciar junto com o Windows.' : 'Este aplicativo deixará de iniciar automaticamente.') +
    '</p></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">' +
    '<button class="btn-glass" data-action="cancelStartupAppChange">Cancelar</button>' +
    '<button class="btn-neon" data-action="confirmStartupAppChange">Confirmar alteração</button></div>'
  );
}

function cancelStartupAppChange() {
  window._pendingStartupChange = null;
  closeModal();
  renderStartupFiltered(document.getElementById('optSubContainer'), window._startupFilter || 'todos', window._startupSearch || '');
}

async function confirmStartupAppChange() {
  const pending = window._pendingStartupChange;
  const app = pending && (window._startupCache || [])[pending.index];
  if (!app || !app.CanToggle || window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  closeModal();
  try {
    const result = await ipc.invoke('set-startup-app-enabled', {
      name: app.Name,
      approvalPath: app.ApprovalPath,
      enabled: pending.enabled
    });
    if (!result.ok) {
      showToast('Falha ao alterar a inicialização: ' + (result.stderr || 'verifique as permissões do Windows.'));
      renderStartupFiltered(document.getElementById('optSubContainer'), window._startupFilter || 'todos', window._startupSearch || '');
      return;
    }
    app.Enabled = pending.enabled;
    try {
      await window.AppStateManager.recordOperation(
        'Inicialização',
        (pending.enabled ? 'Ativado: ' : 'Desativado: ') + app.Name,
        true
      );
    } catch (error) {
      console.error('Falha ao registrar alteração de inicialização:', error);
    }
    renderStartupFiltered(document.getElementById('optSubContainer'), window._startupFilter || 'todos', window._startupSearch || '');
    showToast(app.Name + (pending.enabled ? ' ativado.' : ' desativado.'));
  } catch (error) {
    console.error('Falha ao alterar item de inicialização:', error);
    showToast('Erro ao alterar item de inicialização.');
    renderStartupFiltered(document.getElementById('optSubContainer'), window._startupFilter || 'todos', window._startupSearch || '');
  } finally {
    window._pendingStartupChange = null;
    window._criticalActionRunning = false;
  }
}

async function freeMemory() {
  await openMemoryReview();
}

async function openMemoryReview() {
  const m = await ipc.invoke('get-metrics');
  openModal(
    '<div class="section-header"><div><h3>Atualização de memória</h3><p style="font-size:12px;color:var(--text-muted)">A leitura será atualizada sem forçar processos ou encerramentos.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card"><div class="card-label">Uso atual da RAM</div><div class="card-val">' + m.ramPct + '%</div><div class="card-sub">' + m.ramUsedGB + ' / ' + m.ramTotalGB + ' GB</div></div>' +
    '<p style="font-size:12px;color:var(--text-muted);margin:12px 0;line-height:1.5;">O Windows controla a memória disponível automaticamente. Esta ação atualiza os indicadores e não promete liberar uma quantidade fixa de RAM.</p>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn-glass" data-action="closeModal">Fechar</button><button class="btn-neon" data-action="refreshMemoryMetrics">Atualizar métricas</button></div>'
  );
}

async function refreshMemoryMetrics() {
  await updateAllMetricsNow();
  closeModal();
  showToast('Métricas de memória atualizadas!');
}
const DNS_PROBE_COUNT = 5;
const DNS_PROVIDERS = [
  { name: 'Quad9', primary: '9.9.9.9', secondary: '149.112.112.112' },
  { name: 'Cloudflare', primary: '1.1.1.1', secondary: '1.0.0.1' },
  { name: 'AdGuard DNS', primary: '94.140.14.14', secondary: '94.140.15.15' },
  { name: 'OpenDNS', primary: '208.67.222.222', secondary: '208.67.220.220' },
  { name: 'Google Public DNS', primary: '8.8.8.8', secondary: '8.8.4.4' }
];
let fastestDns = null;
let dnsBenchmarkRunning = false;
let showDnsNetworkDetails = false;

function medianDnsLatency(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function formatDnsLatency(value) {
  return Number.isFinite(value) ? value.toFixed(1) + ' ms' : '--';
}

async function runDnsBenchmark() {
  const listEl = document.getElementById('dnsList');
  if (!listEl || dnsBenchmarkRunning) return;
  dnsBenchmarkRunning = true;
  const measureButton = document.getElementById('dnsMeasureButton');
  const bestNameEl = document.getElementById('bestDnsName');
  const bestPingEl = document.getElementById('bestDnsPing');
  const summaryEl = document.getElementById('dnsTestSummary');
  const applyBestButton = document.getElementById('applyBestDnsButton');
  if (measureButton) {
    measureButton.disabled = true;
    measureButton.textContent = 'Medindo...';
  }
  if (applyBestButton) applyBestButton.disabled = true;
  if (bestNameEl) bestNameEl.textContent = 'Medindo servidores...';
  if (bestPingEl) bestPingEl.textContent = '-- ms';
  if (summaryEl) summaryEl.textContent = 'Consultas DNS reais em andamento.';
  listEl.innerHTML = '<div class="dns-loading">Consultando cada servidor DNS cinco vezes...</div>';

  try {
    const networkInfo = await refreshNetworkInfo();
    const results = [];
    for (const provider of DNS_PROVIDERS) {
      const samples = [];
      for (let index = 0; index < DNS_PROBE_COUNT; index++) {
        listEl.innerHTML = '<div class="dns-loading">Testando ' + escapeBackupText(provider.name) +
          ' (' + (index + 1) + '/' + DNS_PROBE_COUNT + ')...</div>';
        const probe = await ipc.invoke('ping-dns', provider.primary);
        if (probe?.ok && Number.isFinite(probe.ms) && probe.ms >= 0 &&
          Number.isInteger(probe.answers) && probe.answers > 0) samples.push(probe.ms);
      }
      results.push({
        ...provider,
        samples,
        validCount: samples.length,
        median: medianDnsLatency(samples),
        min: samples.length ? Math.min(...samples) : null,
        max: samples.length ? Math.max(...samples) : null
      });
    }

    fastestDns = results
      .filter(result => result.validCount > 0)
      .sort((a, b) => b.validCount - a.validCount || a.median - b.median || (a.max - a.min) - (b.max - b.min))[0] || null;
    const validQueries = results.reduce((total, result) => total + result.validCount, 0);
    const measuredAt = new Date().toLocaleTimeString('pt-BR');
    if (bestNameEl) bestNameEl.textContent = fastestDns
      ? fastestDns.name + ' (' + fastestDns.primary + ')'
      : 'Nenhum servidor respondeu';
    if (bestPingEl) bestPingEl.textContent = fastestDns ? formatDnsLatency(fastestDns.median) : '-- ms';
    if (summaryEl) {
      summaryEl.textContent = validQueries + '/' + (DNS_PROVIDERS.length * DNS_PROBE_COUNT) +
        ' respostas válidas; classificação por respostas, mediana e estabilidade · ' + measuredAt +
        (networkInfo?.ok ? '' : ' · conexão local indisponível: ' + (networkInfo?.error || 'erro desconhecido'));
    }
    if (applyBestButton) applyBestButton.disabled = !fastestDns;

    listEl.innerHTML = results.map(result => {
      const spread = result.validCount > 1
        ? formatDnsLatency(result.min) + ' - ' + formatDnsLatency(result.max)
        : '--';
      return '<div class="item-row dns-server-row"><div class="item-info dns-provider-info"><h4>' +
        escapeBackupText(result.name) + '</h4><p>Primário: ' + result.primary + ' · Secundário: ' + result.secondary +
        '</p></div><div class="dns-metric"><span>Respostas</span><strong>' + result.validCount + '/' + DNS_PROBE_COUNT +
        '</strong></div><div class="dns-metric"><span>Mediana</span><strong>' + formatDnsLatency(result.median) +
        '</strong></div><div class="dns-metric"><span>Variação</span><strong>' + spread +
        '</strong></div><button class="btn-glass" data-action="applySpecificDns" data-arg0="' + escapeBackupText(result.name) + '" data-arg1="' + escapeBackupText(result.primary) + '" data-arg2="' + escapeBackupText(result.secondary) + '" data-arg3="@num:' + result.validCount + '">Aplicar</button></div>';
    }).join('');
  } catch (error) {
    console.error('Falha no benchmark DNS:', error);
    fastestDns = null;
    if (bestNameEl) bestNameEl.textContent = 'Medição indisponível';
    if (bestPingEl) bestPingEl.textContent = '-- ms';
    if (summaryEl) summaryEl.textContent = 'Não foi possível concluir as consultas DNS. Tente medir novamente.';
    listEl.innerHTML = '<div class="dns-loading">Falha ao medir os servidores DNS. Tente novamente.</div>';
    showToast('Falha ao executar o benchmark DNS.');
  } finally {
    if (measureButton) {
      measureButton.disabled = false;
      measureButton.textContent = 'Medir novamente';
    }
    dnsBenchmarkRunning = false;
  }
}

function applyBestDns() {
  if (!fastestDns) {
    showToast('Meça os servidores DNS antes de aplicar uma recomendação.');
    return;
  }
  applySpecificDns(fastestDns.name, fastestDns.primary, fastestDns.secondary, fastestDns.validCount);
}

function applySpecificDns(name, primary, secondary, validCount) {
  openDnsReview(name, primary, secondary, validCount);
}

function setDnsPrivateValue(elementId, buttonId, value) {
  const element = document.getElementById(elementId);
  const button = document.getElementById(buttonId);
  if (!element) return;
  const rawValue = value || '--';
  element.dataset.rawValue = rawValue;
  element.textContent = showDnsNetworkDetails || rawValue === '--' ? rawValue : '***.***.***.***';
  if (button) {
    button.textContent = showDnsNetworkDetails ? 'Ocultar' : 'Mostrar';
    button.disabled = rawValue === '--';
  }
}

function toggleDnsNetworkDetails() {
  showDnsNetworkDetails = !showDnsNetworkDetails;
  for (const [elementId, buttonId] of [['dnsLocalIp', 'dnsIpToggle'], ['networkGateway', 'dnsGatewayToggle']]) {
    const element = document.getElementById(elementId);
    if (element) setDnsPrivateValue(elementId, buttonId, element.dataset.rawValue || '--');
  }
}

async function refreshNetworkInfo() {
  const adapterEl = document.getElementById('networkAdapterName');
  const dnsEl = document.getElementById('currentDnsDisplay');
  const localIpEl = document.getElementById('dnsLocalIp');
  const gatewayEl = document.getElementById('networkGateway');
  let info;
  try {
    info = await ipc.invoke('get-network-info');
  } catch (error) {
    console.error('Falha ao consultar a conexão de rede:', error);
    info = { ok: false, error: error?.message || 'Falha ao consultar a rede.' };
  }

  if (!info?.ok) {
    if (adapterEl) adapterEl.textContent = 'Indisponível';
    if (dnsEl) dnsEl.textContent = 'Indisponível';
    setDnsPrivateValue('dnsLocalIp', 'dnsIpToggle', '--');
    setDnsPrivateValue('networkGateway', 'dnsGatewayToggle', '--');
  } else {
    if (adapterEl) adapterEl.textContent = info.name;
    const servers = Array.isArray(info.dns) ? info.dns.filter(isValidDnsIPv4ForRenderer) : [];
    if (dnsEl) dnsEl.textContent = servers.length ? servers.join(', ') : 'Automático (DHCP)';
    setDnsPrivateValue('dnsLocalIp', 'dnsIpToggle', info.localIp || '--');
    const gateways = Array.isArray(info.gateway) ? info.gateway.filter(isValidDnsIPv4ForRenderer) : [];
    setDnsPrivateValue('networkGateway', 'dnsGatewayToggle', gateways.length ? gateways.join(', ') : '--');
  }

  const restoreButton = document.getElementById('restoreDnsButton');
  if (restoreButton) {
    try {
      restoreButton.disabled = !(await ipc.invoke('get-dns-backup'));
    } catch (error) {
      console.error('Falha ao consultar o backup DNS:', error);
      restoreButton.disabled = true;
    }
  }
  return info;
}

function isValidDnsIPv4ForRenderer(value) {
  return typeof value === 'string' &&
    /^(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(value);
}

async function openDnsReview(name, primary, secondary, validCount) {
  const provider = DNS_PROVIDERS.find(item =>
    item.name === name && item.primary === primary && item.secondary === secondary
  );
  if (!provider || !isValidDnsIPv4ForRenderer(primary) || !isValidDnsIPv4ForRenderer(secondary)) {
    showToast('O provedor ou os endereços DNS selecionados são inválidos.');
    return;
  }
  const info = await refreshNetworkInfo();
  if (!info?.ok || !Number.isSafeInteger(info.interfaceIndex)) {
    showToast(info?.error || 'Nenhum adaptador ativo disponível para aplicar o DNS.');
    return;
  }
  window._pendingDnsChange = {
    name: provider.name,
    primary,
    secondary,
    validCount: Number.isInteger(validCount) ? validCount : 0,
    adapterName: info.name,
    interfaceIndex: info.interfaceIndex
  };
  const previousDns = Array.isArray(info.dns) && info.dns.length ? info.dns.join(', ') : 'Automático (DHCP)';
  const measurementNote = validCount > 0
    ? 'O provedor respondeu a ' + validCount + '/' + DNS_PROBE_COUNT + ' consultas durante a medição.'
    : 'Este provedor não respondeu durante a medição; a aplicação continuará somente após sua confirmação.';
  openModal(
    '<div class="section-header"><div><h3>Aplicar DNS ' + escapeBackupText(provider.name) +
    '</h3><p style="font-size:12px;color:var(--text-muted)">Revise o adaptador e os dois endereços antes de confirmar.</p></div>' +
    '<button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card"><div class="card-label">Adaptador</div><div class="card-val" style="font-size:16px;">' +
    escapeBackupText(info.name) + '</div></div>' +
    '<div class="item-row"><div class="item-info"><h4>DNS anterior</h4><p>' + escapeBackupText(previousDns) +
    '</p></div></div><div class="item-row"><div class="item-info"><h4>Novo DNS IPv4</h4><p>Primário: ' +
    primary + ' · Secundário: ' + secondary + '</p></div></div>' +
    '<p class="dns-review-note">' + measurementNote + ' O DNS anterior será salvo para restauração.</p>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn-glass" data-action="closeModal">Cancelar</button>' +
    '<button class="btn-neon" data-action="confirmDnsChange">Confirmar e aplicar</button></div>'
  );
}

async function confirmDnsChange() {
  const pending = window._pendingDnsChange;
  if (!pending || window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  closeModal();
  try {
    const info = await refreshNetworkInfo();
    if (!info?.ok || info.interfaceIndex !== pending.interfaceIndex || info.name !== pending.adapterName) {
      showToast('A conexão mudou desde a revisão. Confira o adaptador e tente novamente.');
      return;
    }
    const saved = await ipc.invoke('save-dns-backup', {
      adapterName: info.name,
      interfaceIndex: info.interfaceIndex,
      dns: Array.isArray(info.dns) ? info.dns.filter(isValidDnsIPv4ForRenderer) : [],
      savedAt: new Date().toISOString()
    });
    if (!saved?.ok) {
      showToast(saved?.error || 'Não foi possível salvar o backup DNS; a alteração foi cancelada.');
      return;
    }
    const result = await ipc.invoke('set-network-dns', {
      adapterName: info.name,
      interfaceIndex: info.interfaceIndex,
      servers: [pending.primary, pending.secondary]
    });
    await window.AppStateManager.recordOperation('Rede e DNS', 'DNS ' + pending.name + ': ' +
      (result.ok ? 'Aplicado' : 'Falha'), Boolean(result.ok));
    showToast(result.ok
      ? 'DNS ' + pending.name + ' aplicado.'
      : 'Falha ao aplicar DNS: ' + (result.error || 'verifique as permissões do Windows.'));
    await refreshNetworkInfo();
  } catch (error) {
    console.error('Falha ao aplicar configuração DNS:', error);
    showToast('Erro ao aplicar o DNS. Consulte o registro de operações.');
  } finally {
    window._pendingDnsChange = null;
    window._criticalActionRunning = false;
  }
}

async function openRestoreDnsReview() {
  let backup = null;
  try {
    backup = await ipc.invoke('get-dns-backup');
  } catch (error) {
    console.error('Falha ao carregar o backup DNS:', error);
    showToast('Não foi possível carregar o backup DNS.');
    return;
  }
  const current = await refreshNetworkInfo();
  const validDns = Array.isArray(backup?.dns) && backup.dns.every(isValidDnsIPv4ForRenderer)
    ? backup.dns
    : null;
  const legacyAdapterMatches = backup && !Number.isSafeInteger(backup.interfaceIndex) &&
    current?.ok && backup.adapterName === current.name;
  const interfaceIndex = Number.isSafeInteger(backup?.interfaceIndex)
    ? backup.interfaceIndex
    : legacyAdapterMatches ? current.interfaceIndex : null;
  const adapterName = backup?.adapterName || (legacyAdapterMatches ? current.name : '');
  const canRestore = Boolean(backup && validDns && Number.isSafeInteger(interfaceIndex) && adapterName);
  window._pendingDnsRestore = canRestore ? { adapterName, interfaceIndex, servers: validDns } : null;
  const status = !backup
    ? 'Nenhum backup registrado.'
    : !validDns
      ? 'O backup contém endereços inválidos.'
      : !canRestore
        ? 'O adaptador salvo não está disponível para restauração.'
        : 'Adaptador salvo: ' + adapterName;
  const dnsText = validDns && validDns.length ? validDns.join(', ') : 'Automático (DHCP)';
  openModal(
    '<div class="section-header"><div><h3>Restaurar DNS anterior</h3><p style="font-size:12px;color:var(--text-muted)">A restauração será feita no mesmo adaptador salvo no backup.</p></div>' +
    '<button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="item-row"><div class="item-info"><h4>Configuração salva</h4><p>' + escapeBackupText(dnsText) +
    '</p></div></div><div class="item-row"><div class="item-info"><h4>Destino</h4><p>' +
    escapeBackupText(status) + '</p></div></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn-glass" data-action="closeModal">Cancelar</button>' +
    '<button class="btn-neon" data-action="confirmRestoreDns" ' + (canRestore ? '' : 'disabled') + '>Restaurar</button></div>'
  );
}

async function confirmRestoreDns() {
  const pending = window._pendingDnsRestore;
  if (!pending || window._criticalActionRunning) {
    showToast('Não há um backup DNS válido para restaurar.');
    return;
  }
  window._criticalActionRunning = true;
  closeModal();
  try {
    const backup = await ipc.invoke('get-dns-backup');
    if (!backup || backup.adapterName !== pending.adapterName ||
      (Number.isSafeInteger(backup.interfaceIndex) && backup.interfaceIndex !== pending.interfaceIndex)) {
      showToast('O backup mudou desde a revisão. Abra a restauração novamente.');
      return;
    }
    const result = await ipc.invoke('restore-network-dns', {
      adapterName: pending.adapterName,
      interfaceIndex: pending.interfaceIndex,
      servers: pending.servers
    });
    await window.AppStateManager.recordOperation('Rede e DNS', 'DNS anterior restaurado', Boolean(result.ok));
    showToast(result.ok
      ? 'DNS anterior restaurado.'
      : 'Falha ao restaurar DNS: ' + (result.error || 'verifique as permissões do Windows.'));
    await refreshNetworkInfo();
  } catch (error) {
    console.error('Falha ao restaurar configuração DNS:', error);
    showToast('Erro ao restaurar o DNS. Consulte o registro de operações.');
  } finally {
    window._pendingDnsRestore = null;
    window._criticalActionRunning = false;
  }
}
let trackedGames = [];

function renderTrackedGames() {
  const b = document.getElementById('trackedGamesTags');
  if (!b) return;
  b.innerHTML = trackedGames
    .map(g => '<span class="pill active">' + escapeBackupText(g) + '</span>')
    .join('');
}

function addCustomGameExe() {
  const i = document.getElementById('customGameExe');
  const val = i?.value.trim();
  if (val) {
    if (!trackedGames.some(item => item.toLowerCase() === val.toLowerCase())) {
      trackedGames.push(val);
    }
    i.value = '';
    renderTrackedGames();
    ipc.invoke('save-game-state', {
      library: window._installedGames || [],
      preferences: window._gamePreferences || {},
      trackedExecutables: trackedGames
    });
    showToast('Executável adicionado!');
  }
}

async function scanRunningGames(silent = false) {
  const extra = trackedGames.map(g => g.replace(/\.exe$/i, '')).filter(Boolean);
  const status = await ipc.invoke('get-live-game-status', extra);
  window._lastDetectedGameStatus = status;
  const f = status.detected;
  const s = document.getElementById('detectedGameStatus');
  if (s) {
    s.textContent = f
      ? 'Jogo ativo detectado: ' + f + (status.processId ? ' • PID ' + status.processId : '')
      : 'Nenhum jogo ativo no momento.';
  }
  if (!silent) showToast(f ? 'Detectado: ' + f : 'Nenhum jogo ativo.');
  return status;
}

setInterval(async () => {
  const enabled = document.getElementById('chkAutoDetectGame');
  const gamesPage = document.getElementById('page-jogos');
  const liveBoostView = document.getElementById('viewLiveBoost');
  if (!document.hidden && gamesPage?.classList.contains('active') && liveBoostView?.style.display !== 'none' && enabled?.checked) {
    await scanRunningGames(true);
  }
}, 10000);

function syncGameControls() {
  const globalPrefs = window._gamePreferences?.global || {};
  document.querySelectorAll('[data-game-pref]').forEach(input => {
    const key = input.dataset.gamePref;
    if (Object.prototype.hasOwnProperty.call(globalPrefs, key)) {
      input.checked = Boolean(globalPrefs[key]);
    }
  });
  const delaySelect = document.getElementById('gameStartDelaySelect');
  if (delaySelect && Object.prototype.hasOwnProperty.call(globalPrefs, 'startDelay')) {
    delaySelect.value = String(globalPrefs.startDelay);
  }
  const livePrefs = window._gamePreferences?.liveBoost || {};
  const liveIds = {
    autodetect: 'chkAutoDetectGame',
    cores: 'lbCores',
    bgapps: 'lbBgApps',
    services: 'lbServices',
    ram: 'lbRam',
    audio: 'lbAudio',
    updates: 'lbUpdates'
  };
  for (const [key, id] of Object.entries(liveIds)) {
    const el = document.getElementById(id);
    if (el && Object.prototype.hasOwnProperty.call(livePrefs, key)) {
      el.checked = Boolean(livePrefs[key]);
    }
  }
}

function toggleLiveBoostOption(opt, en) {
  if (opt === 'explorer') {
    showToast('Fechar o Explorer foi desativado nesta versão segura.');
    return;
  }
  window._gamePreferences = window._gamePreferences || {};
  window._gamePreferences.liveBoost = window._gamePreferences.liveBoost || {};
  window._gamePreferences.liveBoost[opt] = Boolean(en);
  ipc.invoke('save-game-state', {
    library: window._installedGames || [],
    preferences: window._gamePreferences,
    trackedExecutables: trackedGames
  });
  if (opt === 'autodetect') {
    showToast(en ? 'Detecção automática ativada.' : 'Detecção automática pausada.');
  } else if (opt === 'updates') {
    showToast(en ? 'Preferência de atualizações em segundo plano registrada.' : 'Preferência de atualizações restaurada.');
  } else if (opt === 'ram' && en) {
    showToast('A liberação de RAM usa coleta segura quando disponível.');
  } else {
    showToast('Live Boost (' + opt + '): ' + (en ? 'Ativado' : 'Desativado'));
  }
}

function toggleLiveBoostDisclosure(button) {
  const card = button.closest('.liveboost-card');
  if (!card) return;
  const content = card.querySelector('.liveboost-content');
  const arrow = button.querySelector('i');
  if (!content) return;
  const hidden = content.style.display === 'none';
  content.style.display = hidden ? '' : 'none';
  if (arrow) arrow.textContent = hidden ? '⌃' : '⌄';
}

async function openWindowsSettings(uri) {
  const result = await ipc.invoke('open-windows-settings', uri);
  if (!result?.ok) showToast(result?.error || 'Não foi possível abrir as Configurações do Windows.');
}

async function loadInstalledGames() {
  const el = document.getElementById('installedGamesList');
  if (!el) return;
  const st = document.getElementById('gameStoreFilter')?.value || 'todas';
  const q = (document.getElementById('gameSearchInput')?.value || '').toLowerCase();
  el.innerHTML = '<p style="color:var(--text-muted);font-size:12px;padding:12px;">Lendo biblioteca instalada...</p>';
  const games = await ipc.invoke('get-installed-games');
  window._installedGames = Array.isArray(games) ? games : [];
  for (const game of window._installedGames) {
    if (game.name === 'PUBG: BATTLEGROUNDS' && !trackedGames.includes('TslGame.exe')) {
      trackedGames.push('TslGame.exe');
    }
  }
  await ipc.invoke('save-game-state', {
    library: window._installedGames,
    preferences: window._gamePreferences || {},
    trackedExecutables: trackedGames
  });

  const selectEl = document.getElementById('modeExecutableSelect');
  if (selectEl) {
    const previousValue = selectEl.value;
    selectEl.innerHTML = window._installedGames.length
      ? window._installedGames.map((g, idx) =>
        '<option value="' + idx + '">' + escapeBackupText(g.name + ' (' + g.store + ')') + '</option>'
      ).join('')
      : '<option value="">Nenhum jogo detectado</option>';
    if (previousValue && selectEl.querySelector('option[value="' + previousValue + '"]')) {
      selectEl.value = previousValue;
    }
  }

  const gs = window._installedGames
    .map((g, sourceIndex) => ({ g, sourceIndex }))
    .filter(({ g }) => (st === 'todas' || g.store === st) && g.name.toLowerCase().includes(q));

  el.innerHTML = gs.length ? gs.map(({ g, sourceIndex }) =>
    '<div class="item-row">' +
      '<div class="item-info"><h4>' + escapeBackupText(g.name) + '</h4><p>' + escapeBackupText(g.store) + (g.executable ? ' • ' + escapeBackupText(g.executable) : '') + '</p></div>' +
      '<button class="btn-neon" data-action="launchInstalledGameByIndex" data-arg0=" + sourceIndex + ">Executar</button>' +
    '</div>'
  ).join('') : '<div class="item-row"><div class="item-info"><h4>Nenhum jogo detectado</h4><p>Verifique as lojas suportadas (Steam, Epic, GOG, Riot, Ubisoft) ou use o Live Boost para jogos em execução.</p></div></div>';
}

async function launchInstalledGameByIndex(index) {
  const game = (window._installedGames || [])[index];
  if (!game) return showToast('Jogo não localizado.');
  const delaySeconds = Math.max(0, Math.min(20, parseInt(window._gamePreferences?.global?.startDelay || '0', 10) || 0));
  if (delaySeconds > 0) {
    showToast('Iniciando ' + game.name + ' em ' + delaySeconds + 's...');
    await new Promise(resolve => setTimeout(resolve, delaySeconds * 1000));
  }
  const result = await ipc.invoke('launch-installed-game', game);
  await window.AppStateManager.recordOperation('Modo Jogos', 'Iniciar ' + game.name, Boolean(result?.ok));
  showToast(result.ok ? 'Iniciando ' + game.name : 'Não foi possível iniciar o jogo.');
}

async function launchInstalledGame(name) {
  const index = (window._installedGames || []).findIndex(g => g.name === name);
  if (index < 0) return showToast('Jogo não localizado.');
  await launchInstalledGameByIndex(index);
}

async function launchSelectedGame() {
  const games = window._installedGames || [];
  if (!games.length) {
    showToast('Nenhum jogo instalado foi detectado.');
    return;
  }
  const selectedIndex = parseInt(document.getElementById('modeExecutableSelect')?.value ?? '0', 10);
  await launchInstalledGameByIndex(Number.isInteger(selectedIndex) && games[selectedIndex] ? selectedIndex : 0);
}

function toggleModeDisclosure(button) {
  const card = button.closest('.glass-card');
  if (!card) return;
  const arrow = button.querySelector('i');
  const content = Array.from(card.children).filter(child => child !== button);
  const hidden = content.some(child => child.style.display === 'none');
  content.forEach(child => { child.style.display = hidden ? '' : 'none'; });
  if (arrow) arrow.textContent = hidden ? '⌃' : '⌄';
}

async function saveGamePreference(gameName, preference, value) {
  window._gamePreferences = window._gamePreferences || {};
  window._gamePreferences[gameName] = window._gamePreferences[gameName] || {};
  window._gamePreferences[gameName][preference] = typeof value === 'string' ? value : Boolean(value);
  await ipc.invoke('save-game-state', {
    library: window._installedGames || [],
    preferences: window._gamePreferences,
    trackedExecutables: trackedGames
  });
  showToast('Preferência de jogo salva!');
}

function switchJogosTab(tab) {
  ['AjusteJogos', 'ModoJogos', 'LiveBoost'].forEach(k => {
    const active = k.toLowerCase() === tab;
    document.getElementById('pill' + k)?.classList.toggle('active', active);
    const v = document.getElementById('view' + k);
    if (v) v.style.display = active ? 'block' : 'none';
  });
  if (tab === 'liveboost') scanRunningGames(true);
}

function openGameTweakReview(tweakId, enabled, checkbox) {
  if (checkbox) checkbox.checked = !enabled;
  const tweak = (window.TweaksDB || []).find(t => t.id === tweakId);
  if (!tweak) return;
  window._gameSwitchCheckbox = checkbox;
  window._gameSwitchEnabled = enabled;
  window._gameSwitchTweakId = tweakId;
  openWindowsActionReview(
    'Ajustes para jogos',
    (enabled ? 'Ativar' : 'Restaurar') + ' ' + tweak.title,
    tweak.impact || tweak.desc,
    enabled ? tweak.onCmd : tweak.offCmd,
    true,
    tweak.warn || 'A configuração pode ser revertida.'
  );
}

async function activateGameBoost() {
  if (window._criticalActionRunning) {
    showToast('Uma ação crítica já está em execução.');
    return;
  }
  const status = await scanRunningGames(true);
  const boostPriority = Boolean(document.getElementById('lbCores')?.checked);
  const pid = boostPriority && status?.processId ? Number(status.processId) : null;
  window._pendingLiveBoost = {
    pid,
    gameName: status?.detected || null,
    boostPriority: Boolean(pid),
    flushDns: true
  };
  const actionsList = [
    pid ? '<li>Definir prioridade alta para <strong>' + escapeBackupText(status.detected) + '</strong> (PID ' + escapeBackupText(pid) + ')</li>'
      : '<li>Nenhum jogo ativo detectado; a prioridade de processo será ignorada.</li>',
    '<li>Limpar cache DNS local (<code>ipconfig /flushdns</code>)</li>'
  ].join('');
  openModal(
    '<div class="section-header"><div><h3>Ativar Live Boost</h3><p style="font-size:12px;color:var(--text-muted)">Revise as ações que serão aplicadas agora.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card"><ul style="padding-left:18px;font-size:12px;line-height:1.6;">' + actionsList + '</ul></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmLiveBoost">Confirmar e ativar</button></div>'
  );
}

async function confirmLiveBoost() {
  const pending = window._pendingLiveBoost;
  if (!pending || window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  closeModal();
  try {
    const result = await ipc.invoke('apply-live-boost', pending);
    await window.AppStateManager.recordOperation(
      'Live Boost',
      pending.gameName ? 'Live Boost: ' + pending.gameName : 'Live Boost (DNS)',
      Boolean(result?.ok)
    );
    showToast(result?.ok
      ? 'Live Boost aplicado: ' + (result.actions?.join(' + ') || 'concluído')
      : 'Falha no Live Boost: ' + (result?.error || 'erro desconhecido'));
  } finally {
    window._pendingLiveBoost = null;
    window._criticalActionRunning = false;
  }
}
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
  const o = benchRuns.map((r, i) => '<option value="' + i + '">' + escapeBackupText(r.label || ('Teste ' + (i + 1))) + '</option>').join('');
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
      escapeBackupText(date) + '</span><b>' + run.total.toLocaleString('pt-BR') + ' pts</b></div>';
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
    showToast('Benchmark real concluído!');
  } catch (error) {
    console.error('Falha ao executar o benchmark:', error);
    document.getElementById('benchStage').textContent = 'Falha no benchmark';
    document.getElementById('benchPctLabel').textContent = 'Nenhum resultado foi registrado';
    showToast('Falha no benchmark: ' + (error.message || 'consulte o console para mais detalhes.'));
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

function switchCorrecoesTab(tab) {
  const map = { ListaCorr: 'lista', Ferramentas: 'ferramentas', Backup: 'backup' };
  ['ListaCorr', 'Ferramentas', 'Backup'].forEach(k => {
    const active = map[k] === tab;
    document.getElementById('pill' + k)?.classList.toggle('active', active);
    const v = document.getElementById('view' + k);
    if (v) v.style.display = active ? (k === 'ListaCorr' ? 'grid' : 'block') : 'none';
  });
  if (tab === 'lista') renderCorrecoesList(window._currCorrCat || 'Todas', document.getElementById('corrSearchInput')?.value || '');
  if (tab === 'ferramentas') renderTools();
  if (tab === 'backup') {
    loadTweakBackups();
    loadRestorePoints();
  }
}

function createRestorePoint() {
  const cmd = 'powershell -NoProfile -Command "Checkpoint-Computer -Description \'FelipeFPS_Backup\' -RestorePointType \'MODIFY_SETTINGS\'"';
  openWindowsActionReview(
    'Restauração',
    'Criar ponto de restauração',
    'Cria uma referência do Windows que pode permitir recuperar ajustes e componentes anteriores.',
    cmd,
    true,
    'O recurso depende da Proteção do Sistema estar habilitada.'
  );
}

async function loadCorrectionHistory() {
  const history = await ipc.invoke('get-correction-history');
  const el = document.getElementById('correctionHistoryList');
  if (!el) return;
  if (!history.length) {
    el.innerHTML = '<p style="color:var(--text-muted);font-size:12px;">Nenhuma correção registrada.</p>';
    return;
  }
  el.innerHTML = history.map(item =>
    '<div class="item-row"><div class="item-info"><h4>' + escapeBackupText(item.title) + '</h4><p>' + escapeBackupText(item.category) + ' • ' + escapeBackupText(new Date(item.createdAt).toLocaleString('pt-BR')) + '</p></div>' +
    '<span style="color:' + (item.success ? '#10b981' : '#ef4444') + ';font-size:11px;font-weight:700;">' + (item.success ? 'OK' : 'FALHA') + '</span></div>'
  ).join('');
}

function renderTools() {
  renderToolsFiltered('Todas');
}
async function openHostsEditor() {
  const txt = await ipc.invoke('read-hosts');
  let m = '<div class="section-header">';
  m += '<h3>Editor de Hosts</h3>';
  m += '<button class="win-btn" data-action="closeModal">✕</button>';
  m += '</div>';
  m += '<textarea id="hostsArea" style="width:100%;height:260px;background:#0b0b12;color:#e2e8f0;border:1px solid var(--border-subtle);border-radius:8px;padding:10px;font-family:monospace;font-size:12px;"></textarea>';
  m += '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">';
  m += '<button class="btn-glass" data-action="closeModal">Cancelar</button>';
  m += '<button class="btn-neon" data-action="saveHostsFile">Salvar</button>';
  m += '</div>';
  openModal(m);
  const hostsArea = document.getElementById('hostsArea');
  if (hostsArea) hostsArea.value = txt;
}

async function saveHostsFile() {
  const val = document.getElementById('hostsArea').value;
  const r = await ipc.invoke('save-hosts', val);
  showToast(r.ok ? 'Hosts salvo!' : 'Abra como Admin!');
  closeModal();
}

async function openEventViewer(logName = 'System') {
  const allowedLogs = ['System', 'Application', 'Setup'];
  const activeLog = allowedLogs.includes(logName) ? logName : 'System';
  const evs = await ipc.invoke('get-events', activeLog);
  let rows = '';
  for (const e of (Array.isArray(evs) ? evs : [])) {
    const lvl = e.LevelDisplayName || 'Info';
    const provider = e.ProviderName || 'Windows';
    const msg = (e.Message || '').slice(0, 140);
    const time = e.TimeCreated ? formatRestorePointDate(e.TimeCreated) : '';
    rows += '<div class="item-row"><div class="item-info">';
    rows += '<h4>' + escapeBackupText(lvl) + ' • ' + escapeBackupText(provider) + (time ? ' • ' + escapeBackupText(time) : '') + '</h4>';
    rows += '<p>' + escapeBackupText(msg) + '</p>';
    rows += '</div></div>';
  }
  const select = '<select class="select-dark" style="margin-right:8px;" data-action="openEventViewer" data-action-event="change" data-arg0="__this_value__">' +
    allowedLogs.map(log => '<option value="' + log + '"' + (activeLog === log ? ' selected' : '') + '>' + log + '</option>').join('') +
    '</select>';
  const head = '<div class="section-header"><h3>Event Viewer</h3><div style="display:flex;align-items:center;">' + select +
    '<button class="win-btn" data-action="closeModal">✕</button></div></div>';
  openModal(head + '<div style="max-height:340px;overflow-y:auto;">' + (rows || '<p style="color:var(--text-muted);font-size:12px;">Nenhum evento recente encontrado.</p>') + '</div>');
}

async function openDefragModal() {
  const m = await ipc.invoke('get-metrics');
  const rows = (m.disks || []).map(d => {
    const validDrive = /^[A-Z]:$/i.test(String(d.DeviceID || ''));
    return '<div class="item-row">' +
      '<div class="item-info"><h4>' + escapeBackupText(d.DeviceID) + '</h4><p>' + (d.TotalGB == null || d.UsedGB == null ? 'Tamanho indisponível' : escapeBackupText(d.UsedGB) + ' / ' + escapeBackupText(d.TotalGB) + ' GB (' + escapeBackupText(d.Pct ?? '--') + '%)') + '</p></div>' +
      (validDrive
        ? '<button class="btn-neon" data-action="runCmdToast" data-arg0="defrag ' + d.DeviceID.toUpperCase() + ' /O" data-arg1="Otimizado!">Otimizar</button>'
        : '') +
    '</div>';
  }).join('');
  openModal('<div class="section-header"><h3>Desfragmentar Disco</h3><button class="win-btn" data-action="closeModal">✕</button></div>' + rows);
}

function reviewNetworkReset() {
  openWindowsActionReview(
    'Rede',
    'Resetar Rede',
    'Redefine Winsock e TCP/IP. A conexão pode cair temporariamente e o Windows pode exigir uma reinicialização.',
    'netsh winsock reset && netsh int ip reset',
    true,
    'A alteração pode ser revertida pelas configurações de rede do Windows.'
  );
}

function reviewPrintSpoolerCleanup() {
  const command = 'net stop spooler && del /q /f "%systemroot%\\System32\\spool\\PRINTERS\\*.*" && net start spooler';
  openWindowsActionReview(
    'Limpeza',
    'Limpar Spooler de Impressão',
    'Para o serviço de impressão, remove os trabalhos pendentes da fila e inicia o serviço novamente.',
    command,
    false,
    'Os trabalhos removidos da fila não poderão ser recuperados.'
  );
}

function openTaskManager() {
  runCmdToast('taskmgr.exe', 'Abrir Gerenciador de Tarefas');
}

function getCorrectionSettingsAreas() {
  return [
    { value: 'otimizacao', label: 'Otimização', description: 'Ajustes gerais do Windows.', page: 'otimizacao', sub: 'ajustes' },
    { value: 'jogos', label: 'Ajustes para jogos', description: 'Preferências de desempenho para jogos.', page: 'jogos', sub: 'ajustejogos' },
    { value: 'inicializacao', label: 'Inicialização', description: 'Aplicativos que iniciam com o Windows.', page: 'otimizacao', sub: 'inicializacao' },
    { value: 'servicos', label: 'Serviços', description: 'Consulte e gerencie serviços do Windows.', page: 'otimizacao', sub: 'servicos' },
    { value: 'privacidade', label: 'Privacidade', description: 'Ajustes de coleta, sugestões e permissões.', page: 'otimizacao', sub: 'privacidade' },
    { value: 'monitor', label: 'Monitor do sistema', description: 'Acompanhe métricas e diagnósticos.', page: 'analise', sub: 'monitor' },
    { value: 'benchmark', label: 'Benchmark', description: 'Execute e compare testes de desempenho.', page: 'analise', sub: 'bench' },
    { value: 'configuracoes', label: 'Configurações', description: 'Preferências do FelipeFPS.', page: 'config' }
  ];
}

function openCorrectionSettingsCenter() {
  const areas = getCorrectionSettingsAreas();
  const options = areas.map(area =>
    '<option value="' + area.value + '">' + area.label + '</option>'
  ).join('');
  openModal(
    '<div class="section-header"><div><h3>Central de ajustes</h3><p style="font-size:12px;color:var(--text-muted)">Escolha uma área do FelipeFPS para abrir.</p></div>' +
    '<button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<select class="select-dark correction-settings-select" id="correctionSettingsArea" data-action="describeCorrectionSettingsArea" data-action-event="change" data-arg0="__this_value__">' +
    options + '</select>' +
    '<div class="glass-card correction-settings-description"><p id="correctionSettingsDescription">' +
    areas[0].description + '</p></div>' +
    '<div style="display:flex;justify-content:flex-end;margin-top:12px;"><button class="btn-neon" data-action="openCorrectionSettingsArea">Abrir</button></div>'
  );
}

function describeCorrectionSettingsArea(value) {
  const area = getCorrectionSettingsAreas().find(item => item.value === value);
  const description = document.getElementById('correctionSettingsDescription');
  if (area && description) description.textContent = area.description;
}

function openCorrectionSettingsArea() {
  const value = document.getElementById('correctionSettingsArea')?.value;
  const area = getCorrectionSettingsAreas().find(item => item.value === value);
  if (!area) {
    showToast('Selecione uma área válida.');
    return;
  }
  closeModal();
  goPage(area.page, area.sub);
}

updateOptPercentage();
renderCorrecoesList('Todas', '');
initHardwareAndMetrics();
initializeAppState();
setInterval(() => {
  if (!document.hidden) updateAllMetricsNow();
}, 1500);

function renderCorrecoesList(cat = 'Todas', search = '') {
  window._currCorrCat = cat;
  const db = window.CorrecoesDB || [];
  const cats = [
    { value: 'Todas', label: 'Todas as correções', icon: 'list' },
    { value: 'Aplicativos', label: 'Aplicativos', icon: 'package' },
    { value: 'Áudio e vídeo', label: 'Áudio e vídeo', icon: 'audio' },
    { value: 'Contas e acesso', label: 'Contas e acesso', icon: 'user' },
    { value: 'Dispositivos', label: 'Dispositivos', icon: 'memory' },
    { value: 'Interface', label: 'Interface', icon: 'monitor' },
    { value: 'Jogos', label: 'Jogos', icon: 'gamepad' },
    { value: 'Rede', label: 'Rede', icon: 'network' },
    { value: 'Segurança', label: 'Segurança', icon: 'shield' },
    { value: 'Sistema', label: 'Sistema', icon: 'settings' }
  ];
  const side = document.getElementById('corrCatsSide');
  if (side) {
    side.innerHTML = '<div class="correction-category-label">Categorias</div><nav class="correction-category-list">' +
      cats.map(item => {
        const count = item.value === 'Todas' ? db.length : db.filter(x => x.cat === item.value).length;
        return '<button type="button" class="correction-category-button ' +
          (cat === item.value ? 'active' : '') +
          '" aria-current="' + (cat === item.value ? 'true' : 'false') +
          '" data-action="renderCorrecoesList" data-arg0="' + item.value.replace(/"/g, '&quot;') + '" data-arg1="@byIdValue:corrSearchInput">' +
          '<span class="correction-category-icon">' + iconSvg(item.icon) + '</span>' +
          '<span class="correction-category-name">' + item.label + '</span>' +
          '<span class="correction-category-count">' + count + '</span></button>';
      }).join('') + '</nav>';
  }
  const query = search.trim().toLocaleLowerCase();
  const filtered = db.filter(x => (cat === 'Todas' || x.cat === cat) &&
    [x.title, x.desc, x.cat, x.change].join(' ').toLocaleLowerCase().includes(query));
  const countLabel = document.getElementById('corrSub');
  if (countLabel) countLabel.textContent = filtered.length + ' de ' + db.length + ' correções';
  const searchInput = document.getElementById('corrSearchInput');
  if (searchInput && searchInput.value !== search) searchInput.value = search;
  const list = document.getElementById('corrItemsList');
  if (!list) return;
  if (!filtered.length) {
    list.innerHTML = '<div class="correction-catalog-empty">Nenhuma correção encontrada.</div>';
    return;
  }
  list.innerHTML = filtered.map((x, idx) => {
    const detailsId = 'correction-change-' + idx;
    const expanded = idx === 0;
    return '<article class="correction-card"><div class="correction-card-body">' +
      '<h3>' + x.title + '</h3><p class="correction-card-description">' + x.desc + '</p>' +
      '<div class="correction-card-meta"><span>' + x.cat + '</span><span>' + x.os + '</span></div>' +
      '<button type="button" class="details-toggle" aria-expanded="' + expanded +
      '" aria-controls="' + detailsId + '" data-action="toggleCorrectionDetails" data-arg0="' + detailsId + '" data-arg1="__this__">' +
      '<span>O que vai mudar</span><span class="correction-details-chevron">' + iconSvg('chevronDown') + '</span></button>' +
      '<div class="details-box correction-details-box' + (expanded ? ' open' : '') +
      '" id="' + detailsId + '">' + x.change + '</div></div>' +
      '<button class="btn-glass correction-card-action" data-action="openCorrectionReview" data-arg0="' + JSON.stringify(x).replace(/"/g, '&quot;') + '">Corrigir</button></article>';
  }).join('');
}

function toggleCorrectionDetails(id, button) {
  const details = document.getElementById(id);
  if (!details) return;
  const expanded = details.classList.toggle('open');
  button.setAttribute('aria-expanded', String(expanded));
}

function openCorrectionReview(serialized) {
  let correction;
  try {
    correction = JSON.parse(serialized);
  } catch {
    return showToast('Não foi possível carregar esta correção.');
  }
  window._pendingCorrection = correction;
  openModal(
    '<div class="section-header"><div><h3>' + escapeBackupText(correction.title) + '</h3><p style="font-size:12px;color:var(--text-muted)">Correção compatível com ' + escapeBackupText(correction.os) + '</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card" style="margin-bottom:10px;"><strong>Problema indicado:</strong><p style="font-size:12px;color:var(--text-muted);margin-top:5px;">' + escapeBackupText(correction.desc) + '</p></div>' +
    '<div class="item-row"><div class="item-info"><h4>O que será alterado</h4><p>' + escapeBackupText(correction.change) + '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Categoria</h4><p>' + escapeBackupText(correction.cat) + ' • ' + escapeBackupText(correction.os) + '</p></div></div>' +
    '<p style="font-size:12px;color:var(--text-muted);margin:12px 0;">Crie um ponto de restauração antes de executar correções sensíveis. O resultado será registrado no histórico.</p>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmCorrection">Confirmar correção</button></div>'
  );
}

function escapeBackupText(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[character]));
}

async function loadTweakBackups() {
  const list = document.getElementById('tweakBackupList');
  let backups;
  let initialBackup;
  try {
    [backups, initialBackup] = await Promise.all([
      ipc.invoke('get-tweak-backups'),
      ipc.invoke('get-initial-tweak-backup')
    ]);
  } catch (error) {
    console.error('Falha ao carregar backups dos ajustes:', error);
    if (list) list.innerHTML = '<p style="color:var(--text-muted);font-size:12px;">Não foi possível carregar os backups.</p>';
    showToast('Não foi possível carregar os backups dos ajustes.');
    return;
  }
  const tweaks = window.TweaksDB || [];
  const currentCount = document.getElementById('backupCurrentCount');
  const activeCount = tweaks.filter(tweak => tweak.active).length;
  if (currentCount) currentCount.textContent = activeCount + '/' + tweaks.length + ' estados ativos agora';

  const initialDate = document.getElementById('initialTweakBackupDate');
  const initialCount = document.getElementById('initialTweakBackupCount');
  const initialCreatedAt = initialBackup?.createdAt ? new Date(initialBackup.createdAt) : null;
  if (initialDate) {
    initialDate.textContent = initialCreatedAt && !Number.isNaN(initialCreatedAt.getTime())
      ? initialCreatedAt.toLocaleString('pt-BR')
      : 'Snapshot indisponível';
  }
  if (initialCount) {
    initialCount.textContent = initialBackup?.tweaks ? Object.keys(initialBackup.tweaks).length + ' estados salvos' : 'Nenhum estado salvo';
  }

  const latest = Array.isArray(backups) ? backups[0] : null;
  const latestDate = document.getElementById('latestTweakBackup');
  const latestCount = document.getElementById('latestTweakBackupCount');
  const compareButton = document.getElementById('compareTweakBackupButton');
  const clearButton = document.getElementById('clearTweakBackupsButton');
  const latestCreatedAt = latest?.createdAt ? new Date(latest.createdAt) : null;
  if (latestDate) {
    latestDate.textContent = latestCreatedAt && !Number.isNaN(latestCreatedAt.getTime())
      ? latestCreatedAt.toLocaleString('pt-BR')
      : 'Nenhuma cópia salva';
  }
  if (latestCount) {
    const savedCount = latest?.tweaks ? Object.keys(latest.tweaks).length : 0;
    latestCount.textContent = latest ? savedCount + ' estados salvos' : 'Ainda sem dados para comparar.';
  }
  if (compareButton) compareButton.disabled = !latest;
  if (clearButton) clearButton.disabled = !Array.isArray(backups) || !backups.length;
  if (!list) return;
  if (!Array.isArray(backups) || !backups.length) {
    list.innerHTML = '<p style="color:var(--text-muted);font-size:12px;">Nenhum backup salvo ainda.</p>';
    return;
  }

  list.innerHTML = backups.map(backup => {
    const date = new Date(backup.createdAt);
    const dateLabel = Number.isNaN(date.getTime()) ? 'Data indisponível' : date.toLocaleString('pt-BR');
    const count = backup.tweaks && typeof backup.tweaks === 'object' ? Object.keys(backup.tweaks).length : 0;
    return '<div class="item-row">' +
      '<div class="item-info"><h4>Backup manual</h4><p>' + escapeBackupText(dateLabel) + ' • ' + count + ' estados registrados</p></div>' +
      '<div class="backup-actions"><button class="btn-glass" data-action="openTweakBackupRestore" data-arg0="' + escapeBackupText(backup.id) + '">Escolher ajustes</button><button class="btn-neon" data-action="openTweakBackupRestore" data-arg0="' + escapeBackupText(backup.id) + '">Restaurar</button></div>' +
    '</div>';
  }).join('');
}

async function createTweakBackup() {
  const tweaks = Object.fromEntries((window.TweaksDB || []).map(tweak => [tweak.id, Boolean(tweak.active)]));
  try {
    const result = await ipc.invoke('save-tweak-backup', tweaks);
    if (!result.ok) {
      showToast(result.error || 'Não foi possível criar o backup.');
      return;
    }
    await loadTweakBackups();
    showToast('Backup local dos ajustes criado.');
  } catch (error) {
    console.error('Falha ao criar backup dos ajustes:', error);
    showToast('Não foi possível criar o backup dos ajustes.');
  }
}

async function openInitialTweakBackupRestore() {
  const backup = await ipc.invoke('get-initial-tweak-backup');
  if (!backup || !backup.tweaks || typeof backup.tweaks !== 'object') {
    showToast('Snapshot inicial indisponível.');
    return;
  }
  showTweakBackupRestoreDialog(backup, null, 'Restaurar do backup inicial');
}

async function openTweakBackupRestore(backupId) {
  if (typeof backupId !== 'string' || !/^[0-9a-f-]{36}$/i.test(backupId)) {
    showToast('Identificador de backup inválido.');
    return;
  }
  const backups = await ipc.invoke('get-tweak-backups');
  const backup = (backups || []).find(item => item.id === backupId);
  if (!backup || !backup.tweaks || typeof backup.tweaks !== 'object') {
    showToast('Backup não encontrado ou inválido.');
    return;
  }
  showTweakBackupRestoreDialog(backup, null, 'Escolher ajustes para restaurar');
}

function showTweakBackupRestoreDialog(backup, selectedTweaks, title) {
  const available = (window.TweaksDB || []).filter(tweak =>
    Object.prototype.hasOwnProperty.call(backup.tweaks, tweak.id) &&
    typeof backup.tweaks[tweak.id] === 'boolean' &&
    (!selectedTweaks || selectedTweaks.includes(tweak))
  );
  if (!available.length) {
    showToast('Este backup não contém ajustes compatíveis com esta versão.');
    return;
  }
  window._pendingTweakBackup = backup;
  const rows = available.map(tweak =>
    '<label class="item-row backup-restore-choice"><span class="item-info"><h4>' + escapeBackupText(tweak.title) + '</h4><p>' +
      (selectedTweaks ? 'Atual: ' + (tweak.active ? 'ativado' : 'desativado') + ' → backup: ' : 'Restaurar como ') +
      (backup.tweaks[tweak.id] ? 'ativado' : 'desativado') +
      '</p></span><input type="checkbox" value="' + escapeBackupText(tweak.id) + '" checked></label>'
  ).join('');
  openModal(
    '<div class="section-header"><div><h3>' + escapeBackupText(title) + '</h3><p style="font-size:12px;color:var(--text-muted)">A restauração executa os comandos correspondentes do catálogo no Windows.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="backup-restore-list">' + rows + '</div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmTweakBackupRestore">Restaurar selecionados</button></div>'
  );
}

async function compareAndRevertLatestBackup() {
  const backups = await ipc.invoke('get-tweak-backups');
  const backup = Array.isArray(backups) ? backups[0] : null;
  if (!backup) {
    showToast('Crie um backup manual antes de comparar.');
    return;
  }
  const differences = (window.TweaksDB || []).filter(tweak =>
    typeof backup.tweaks?.[tweak.id] === 'boolean' &&
    Boolean(tweak.active) !== backup.tweaks[tweak.id]
  );
  if (!differences.length) {
    openModal(
      '<div class="section-header"><h3>Comparar e reverter</h3><button class="win-btn" data-action="closeModal">✕</button></div>' +
      '<p class="bench-note">Os estados atuais do catálogo já correspondem ao último backup manual.</p>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Fechar</button></div>'
    );
    return;
  }
  showTweakBackupRestoreDialog(backup, differences, 'Comparar e reverter');
}

function confirmClearTweakBackups() {
  openModal(
    '<div class="section-header"><h3>Limpar backups manuais?</h3><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<p class="bench-note">Esta ação apaga a lista de backups manuais. O snapshot inicial do FelipeFPS será preservado.</p>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="clearTweakBackups">Limpar lista</button></div>'
  );
}

async function clearTweakBackups() {
  try {
    const result = await ipc.invoke('clear-tweak-backups');
    closeModal();
    if (!result.ok) {
      showToast('Não foi possível limpar os backups manuais.');
      return;
    }
    await loadTweakBackups();
    showToast('Backups manuais removidos; o snapshot inicial foi preservado.');
  } catch (error) {
    console.error('Falha ao limpar backups manuais:', error);
    showToast('Não foi possível limpar os backups manuais.');
  }
}

async function loadRestorePoints() {
  const select = document.getElementById('restorePointSelect');
  const restoreButton = document.getElementById('restoreWindowsButton');
  const status = document.getElementById('restorePointsStatus');
  if (!select) return;
  if (restoreButton) {
    select.onchange = () => { restoreButton.disabled = !/^\d+$/.test(select.value); };
  }
  if (restoreButton) restoreButton.disabled = true;
  select.innerHTML = '<option value="">Consultando o Windows...</option>';
  try {
    const result = await ipc.invoke('get-restore-points');
    if (!result?.ok) {
      select.innerHTML = '<option value="">Não foi possível carregar</option>';
      if (status) status.textContent = result?.error || 'Não foi possível consultar os pontos do Windows.';
      return;
    }
    const points = Array.isArray(result.points) ? result.points : [];
    if (!points.length) {
      select.innerHTML = '<option value="">Nenhum ponto encontrado</option>';
      if (status) status.textContent = 'Nenhum ponto disponível. Verifique se a Proteção do Sistema está habilitada no Windows.';
      return;
    }
    select.innerHTML = '<option value="">Selecione um ponto de restauração</option>' + points.map(point => {
      const sequence = Number(point.SequenceNumber);
      const date = formatRestorePointDate(point.CreationTime);
      const description = typeof point.Description === 'string' ? point.Description : 'Ponto de restauração';
      return '<option value="' + sequence + '">' + escapeBackupText(date + ' • ' + description) + '</option>';
    }).join('');
    if (restoreButton) restoreButton.disabled = true;
    if (status) status.textContent = points.length + ' ponto(s) de restauração disponíveis no Windows.';
  } catch (error) {
    console.error('Falha ao carregar pontos de restauração do Windows:', error);
    select.innerHTML = '<option value="">Erro ao consultar os pontos</option>';
    if (status) status.textContent = 'Erro ao consultar os pontos de restauração. Consulte o console do aplicativo.';
    showToast('Não foi possível consultar os pontos de restauração.');
  }
}

function formatRestorePointDate(value) {
  const dotNetDate = typeof value === 'string' ? value.match(/^\/Date\((\d+)\)\/$/) : null;
  const date = dotNetDate ? new Date(Number(dotNetDate[1])) : new Date(value);
  return Number.isNaN(date.getTime()) ? 'Data indisponível' : date.toLocaleString('pt-BR');
}

function restoreSelectedWindowsPoint() {
  const select = document.getElementById('restorePointSelect');
  const sequence = select?.value || '';
  const sequenceNumber = Number(sequence);
  if (!/^\d+$/.test(sequence) || !Number.isSafeInteger(sequenceNumber) || sequenceNumber <= 0) {
    showToast('Selecione um ponto de restauração válido.');
    return;
  }
  openWindowsActionReview(
    'Restauração do Windows',
    'Restaurar o Windows para o ponto selecionado',
    'O Windows tentará reverter arquivos do sistema, configurações e programas instalados depois do ponto. Esta ação pode reiniciar o computador.',
    'powershell -NoProfile -Command "Restore-Computer -RestorePoint ' + sequenceNumber + ' -Confirm:$false -ErrorAction Stop"',
    true,
    'Salve seu trabalho e confirme que selecionou a data correta. A disponibilidade depende da Proteção do Sistema e de permissões de administrador.'
  );
}

async function openSystemProtection() {
  try {
    const result = await ipc.invoke('open-system-protection');
    if (!result.ok) {
      console.error('Não foi possível abrir a Proteção do Sistema:', result.error);
      showToast(result.error || 'Não foi possível abrir a Proteção do Sistema.');
      return;
    }
    showToast('Proteção do Sistema aberta.');
  } catch (error) {
    console.error('Falha ao abrir a Proteção do Sistema:', error);
    showToast('Não foi possível abrir a Proteção do Sistema.');
  }
}

async function confirmTweakBackupRestore() {
  const backup = window._pendingTweakBackup;
  if (!backup) return;
  const selectedIds = Array.from(document.querySelectorAll('.backup-restore-choice input:checked')).map(input => input.value);
  if (!selectedIds.length) {
    showToast('Selecione ao menos um ajuste.');
    return;
  }
  if (window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  closeModal();
  let failures = 0;
  try {
    for (let index = 0; index < selectedIds.length; index++) {
      const id = selectedIds[index];
      const tweak = (window.TweaksDB || []).find(item => item.id === id);
      if (!tweak || typeof backup.tweaks[id] !== 'boolean') {
        failures++;
        continue;
      }
      const enabled = backup.tweaks[id];
      const command = enabled ? tweak.onCmd : tweak.offCmd;
      if (!command) {
        failures++;
        continue;
      }
      const result = await ipc.invoke('exec-command', command);
      if (result.ok) {
        tweak.active = enabled;
        await saveTweakState(tweak.id, enabled);
      } else {
        failures++;
      }
    }
    updateOptPercentage();
    await window.AppStateManager.recordOperation('Backup/Reversão', 'Restauração de ajustes', failures === 0);
    showToast(failures ? failures + ' ajuste(s) não puderam ser restaurados.' : 'Ajustes do backup restaurados.');
    const sub = document.querySelector('.sub-sidebar .side-btn.active')?.dataset.sub;
    if (sub) renderOptSub(sub);
  } catch (error) {
    console.error('Falha ao restaurar backup de ajustes:', error);
    showToast('Erro ao restaurar o backup. Consulte o registro de operações.');
  } finally {
    window._criticalActionRunning = false;
    window._pendingTweakBackup = null;
  }
}

async function confirmCorrection() {
  const correction = window._pendingCorrection;
  if (!correction) return;
  if (window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  closeModal();
  try {
    const result = await ipc.invoke('exec-command', correction.cmd);
    await ipc.invoke('save-correction-history', {
      id: Date.now().toString(),
      title: correction.title,
      category: correction.cat,
      success: Boolean(result.ok),
      createdAt: new Date().toISOString()
    });
    await window.AppStateManager.recordOperation('Correções', correction.title, Boolean(result.ok));
    showToast(result.ok ? 'Correção aplicada: ' + correction.title : 'Falha ao executar: ' + correction.title);
  } finally {
    window._criticalActionRunning = false;
  }
}


function renderToolsFiltered(cat = 'Todas') {
  const g = document.getElementById('toolsGrid');
  if (!g) return;
  const all = [
    { cat: 'Reparo', title: 'Ponto de Restauração', desc: 'Cria um ponto do Windows antes de alterações importantes.', action: 'createRestorePoint' },
    { cat: 'Reparo', title: 'Verificar Arquivos (SFC)', desc: 'Verifica e repara arquivos protegidos do Windows.', action: 'runCmdToast', args: ['sfc /scannow', 'SFC iniciado!'] },
    { cat: 'Reparo', title: 'Reparar Imagem (DISM)', desc: 'Verifica e repara a imagem local do Windows.', action: 'runCmdToast', args: ['DISM /Online /Cleanup-Image /RestoreHealth', 'DISM iniciado!'] },
    { cat: 'Rede', title: 'Limpar Cache DNS', desc: 'Limpa o cache local de resolução de nomes.', action: 'runCmdToast', args: ['ipconfig /flushdns', 'Cache DNS limpo!'] },
    { cat: 'Rede', title: 'Resetar Rede', desc: 'Redefine Winsock e TCP/IP; pode ser necessário reiniciar o PC.', action: 'reviewNetworkReset' },
    { cat: 'Rede', title: 'Editor de Hosts', desc: 'Visualiza e edita o arquivo hosts do Windows.', action: 'openHostsEditor' },
    { cat: 'Limpeza', title: 'Limpar Prefetch', desc: 'Remove os arquivos de pré-carregamento do Windows.', action: 'cleanAllItems', args: ['sistema'] },
    { cat: 'Limpeza', title: 'Limpar Arquivos Temporários', desc: 'Revisa temporários do Windows e do usuário antes de limpar.', action: 'cleanAllItems', args: ['temporarios'] },
    { cat: 'Limpeza', title: 'Limpar Spooler de Impressão', desc: 'Remove trabalhos pendentes da fila e reinicia o serviço de impressão.', action: 'reviewPrintSpoolerCleanup' },
    { cat: 'Diagnóstico', title: 'Gerenciador de Tarefas', desc: 'Abre o Gerenciador de Tarefas do Windows.', action: 'openTaskManager' },
    { cat: 'Diagnóstico', title: 'Event Viewer', desc: 'Consulta eventos recentes do sistema ou de aplicativos.', action: 'openEventViewer', args: ['System'] },
    { cat: 'Utilitários', title: 'Central de ajustes', desc: 'Acesse rapidamente as áreas principais do FelipeFPS.', action: 'openCorrectionSettingsCenter' },
    { cat: 'Utilitários', title: 'Desfragmentar Disco', desc: 'O Windows identifica a otimização adequada para cada unidade.', action: 'openDefragModal' },
    { cat: 'Utilitários', title: 'Configurações de Energia', desc: 'Consulte e altere os planos de energia disponíveis.', action: 'goPage', args: ['otimizacao', 'energia'] }
  ];
  const filtered = cat === 'Todas' ? all : all.filter(x => x.cat === cat);
  const categories = ['Reparo', 'Rede', 'Limpeza', 'Diagnóstico', 'Utilitários'];
  let html = '<div class="correction-tool-filter"><label for="correctionToolCategory">Categoria</label>' +
    '<select class="select-dark" id="correctionToolCategory" data-action="renderToolsFiltered" data-action-event="change" data-arg0="__this_value__">' +
    '<option value="Todas"' + (cat === 'Todas' ? ' selected' : '') + '>Visão geral</option>' +
    categories.map(category => '<option value="' + category + '"' + (cat === category ? ' selected' : '') + '>' + category + '</option>').join('') +
    '</select></div>';

  for (const category of categories) {
    if (cat !== 'Todas' && cat !== category) continue;
    const items = filtered.filter(item => item.cat === category);
    html += '<section class="glass-card correction-tool-group"><div class="correction-tool-heading"><h3>' +
      category + '</h3><span>' + items.length + ' ferramentas</span></div>' +
      items.map(item => '<div class="item-row clickable" data-action="' + item.action + '"' + (item.args || []).map((arg, argIndex) => ' data-arg' + argIndex + '="' + String(arg).replace(/"/g, '&quot;') + '"').join('') + '">' +
        '<div class="item-info"><h4>' + item.title + '</h4><p>' + item.desc + '</p></div><span>›</span></div>').join('') +
      '</section>';
  }
  g.innerHTML = html;
}





