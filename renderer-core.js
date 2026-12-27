// Nucleo do renderer: delegacao de eventos (data-action), navegacao,
// modal/toast, inicializacao de estado e preferencias. Exporta via window.FelipeApp.
(function () {
  window.FelipeApp = window.FelipeApp || {};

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
  if (!action.includes('.') && window.FelipeApp && typeof window.FelipeApp[action] === 'function') {
    return window.FelipeApp[action];
  }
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
  if (details && details.open) window.FelipeApp.refreshSystemDiagnostics();
}

function refreshBackupsAndRestorePoints() {
  window.FelipeApp.loadTweakBackups();
  window.FelipeApp.loadRestorePoints();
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
    window.FelipeApp.trackedGames = state.games.trackedExecutables;
  }
  window.FelipeApp.renderTrackedGames();
  window.FelipeApp.syncGameControls();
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
  window.FelipeApp.updateOptPercentage();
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
  window.FelipeApp.openWindowsActionReview(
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

  if (pageName === 'otimizacao') window.FelipeApp.renderOptSub(subName || 'oneclick');
  if (pageName === 'rede') window.FelipeApp.runDnsBenchmark();
  if (pageName === 'jogos') { window.FelipeApp.renderTrackedGames(); window.FelipeApp.loadInstalledGames(); window.FelipeApp.switchJogosTab(subName || 'ajustejogos'); }
  if (pageName === 'analise') {
    window.FelipeApp.initBenchHistory();
    if (subName) window.FelipeApp.switchAnaliseTab(subName);
    else window.FelipeApp.refreshSystemDiagnostics();
  }
  if (pageName === 'correcoes') { window.FelipeApp.renderTools(); window.FelipeApp.loadCorrectionHistory(); window.FelipeApp.switchCorrecoesTab(subName || 'lista'); }
  if (pageName === 'config') {
    renderOperationHistory();
    refreshElevationStatus();
  }
}

document.querySelectorAll('.nav-btn').forEach(btn => { btn.onclick = () => goPage(btn.dataset.page); });
document.querySelectorAll('.sub-sidebar .side-btn').forEach(btn => { btn.onclick = () => window.FelipeApp.renderOptSub(btn.dataset.sub); });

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
      '<div class="item-info"><h4>' + window.FelipeApp.escapeBackupText(entry.action) + '</h4><p>' + window.FelipeApp.escapeBackupText(entry.module) + ' • ' + window.FelipeApp.escapeBackupText(date) + '</p></div>' +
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

  window.FelipeApp.decodeActionArg = decodeActionArg;
  window.FelipeApp.resolveActionFunction = resolveActionFunction;
  window.FelipeApp.dispatchDelegatedAction = dispatchDelegatedAction;
  window.FelipeApp.handleDelegatedAction = handleDelegatedAction;
  window.FelipeApp.togglePanelById = togglePanelById;
  window.FelipeApp.refreshDiagnosticsIfOpen = refreshDiagnosticsIfOpen;
  window.FelipeApp.refreshBackupsAndRestorePoints = refreshBackupsAndRestorePoints;
  window.FelipeApp.initializeAppState = initializeAppState;
  window.FelipeApp.syncConfigControls = syncConfigControls;
  window.FelipeApp.refreshElevationStatus = refreshElevationStatus;
  window.FelipeApp.showToast = showToast;
  window.FelipeApp.runCmdToast = runCmdToast;
  window.FelipeApp.openModal = openModal;
  window.FelipeApp.closeModal = closeModal;
  window.FelipeApp.goPage = goPage;
  window.FelipeApp.setNavPosition = setNavPosition;
  window.FelipeApp.setGlassOpacity = setGlassOpacity;
  window.FelipeApp.setCompactMode = setCompactMode;
  window.FelipeApp.renderOperationHistory = renderOperationHistory;
  window.FelipeApp.clearOperationHistory = clearOperationHistory;
  window.FelipeApp.exportAppPreferences = exportAppPreferences;
  window.FelipeApp.importAppPreferences = importAppPreferences;
  window.FelipeApp.openAppStateFolder = openAppStateFolder;
  window.FelipeApp.openResetPreferencesReview = openResetPreferencesReview;
  window.FelipeApp.confirmResetPreferences = confirmResetPreferences;
})();
