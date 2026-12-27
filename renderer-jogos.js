// Jogos: biblioteca instalada, execucao ao vivo e live-boost por jogo.
(function () {
  window.FelipeApp = window.FelipeApp || {};
  const ipc = window.felipeApi;

window.FelipeApp.trackedGames = window.FelipeApp.trackedGames || [];

function renderTrackedGames() {
  const b = document.getElementById('trackedGamesTags');
  if (!b) return;
  b.innerHTML = window.FelipeApp.trackedGames
    .map(g => '<span class="pill active">' + window.FelipeApp.escapeBackupText(g) + '</span>')
    .join('');
}

function addCustomGameExe() {
  const i = document.getElementById('customGameExe');
  const val = i?.value.trim();
  if (val) {
    if (!window.FelipeApp.trackedGames.some(item => item.toLowerCase() === val.toLowerCase())) {
      window.FelipeApp.trackedGames.push(val);
    }
    i.value = '';
    renderTrackedGames();
    ipc.invoke('save-game-state', {
      library: window._installedGames || [],
      preferences: window._gamePreferences || {},
      trackedExecutables: window.FelipeApp.trackedGames
    });
    window.FelipeApp.showToast('Executável adicionado!');
  }
}

async function scanRunningGames(silent = false) {
  const extra = window.FelipeApp.trackedGames.map(g => g.replace(/\.exe$/i, '')).filter(Boolean);
  const status = await ipc.invoke('get-live-game-status', extra);
  window._lastDetectedGameStatus = status;
  const f = status.detected;
  const s = document.getElementById('detectedGameStatus');
  if (s) {
    s.textContent = f
      ? 'Jogo ativo detectado: ' + f + (status.processId ? ' • PID ' + status.processId : '')
      : 'Nenhum jogo ativo no momento.';
  }
  if (!silent) window.FelipeApp.showToast(f ? 'Detectado: ' + f : 'Nenhum jogo ativo.');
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
    window.FelipeApp.showToast('Fechar o Explorer foi desativado nesta versão segura.');
    return;
  }
  window._gamePreferences = window._gamePreferences || {};
  window._gamePreferences.liveBoost = window._gamePreferences.liveBoost || {};
  window._gamePreferences.liveBoost[opt] = Boolean(en);
  ipc.invoke('save-game-state', {
    library: window._installedGames || [],
    preferences: window._gamePreferences,
    trackedExecutables: window.FelipeApp.trackedGames
  });
  if (opt === 'autodetect') {
    window.FelipeApp.showToast(en ? 'Detecção automática ativada.' : 'Detecção automática pausada.');
  } else if (opt === 'updates') {
    window.FelipeApp.showToast(en ? 'Preferência de atualizações em segundo plano registrada.' : 'Preferência de atualizações restaurada.');
  } else if (opt === 'ram' && en) {
    window.FelipeApp.showToast('A liberação de RAM usa coleta segura quando disponível.');
  } else {
    window.FelipeApp.showToast('Live Boost (' + opt + '): ' + (en ? 'Ativado' : 'Desativado'));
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
  if (!result?.ok) window.FelipeApp.showToast(result?.error || 'Não foi possível abrir as Configurações do Windows.');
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
    if (game.name === 'PUBG: BATTLEGROUNDS' && !window.FelipeApp.trackedGames.includes('TslGame.exe')) {
      window.FelipeApp.trackedGames.push('TslGame.exe');
    }
  }
  await ipc.invoke('save-game-state', {
    library: window._installedGames,
    preferences: window._gamePreferences || {},
    trackedExecutables: window.FelipeApp.trackedGames
  });

  const selectEl = document.getElementById('modeExecutableSelect');
  if (selectEl) {
    const previousValue = selectEl.value;
    selectEl.innerHTML = window._installedGames.length
      ? window._installedGames.map((g, idx) =>
        '<option value="' + idx + '">' + window.FelipeApp.escapeBackupText(g.name + ' (' + g.store + ')') + '</option>'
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
      '<div class="item-info"><h4>' + window.FelipeApp.escapeBackupText(g.name) + '</h4><p>' + window.FelipeApp.escapeBackupText(g.store) + (g.executable ? ' • ' + window.FelipeApp.escapeBackupText(g.executable) : '') + '</p></div>' +
      '<button class="btn-neon" data-action="launchInstalledGameByIndex" data-arg0="' + sourceIndex + '">Executar</button>' +
    '</div>'
  ).join('') : '<div class="item-row"><div class="item-info"><h4>Nenhum jogo detectado</h4><p>Verifique as lojas suportadas (Steam, Epic, GOG, Riot, Ubisoft) ou use o Live Boost para jogos em execução.</p></div></div>';
}

async function launchInstalledGameByIndex(index) {
  const game = (window._installedGames || [])[index];
  if (!game) return window.FelipeApp.showToast('Jogo não localizado.');
  const delaySeconds = Math.max(0, Math.min(20, parseInt(window._gamePreferences?.global?.startDelay || '0', 10) || 0));
  if (delaySeconds > 0) {
    window.FelipeApp.showToast('Iniciando ' + game.name + ' em ' + delaySeconds + 's...');
    await new Promise(resolve => setTimeout(resolve, delaySeconds * 1000));
  }
  const result = await ipc.invoke('launch-installed-game', game);
  await window.AppStateManager.recordOperation('Modo Jogos', 'Iniciar ' + game.name, Boolean(result?.ok));
  window.FelipeApp.showToast(result.ok ? 'Iniciando ' + game.name : 'Não foi possível iniciar o jogo.');
}

async function launchInstalledGame(name) {
  const index = (window._installedGames || []).findIndex(g => g.name === name);
  if (index < 0) return window.FelipeApp.showToast('Jogo não localizado.');
  await launchInstalledGameByIndex(index);
}

async function launchSelectedGame() {
  const games = window._installedGames || [];
  if (!games.length) {
    window.FelipeApp.showToast('Nenhum jogo instalado foi detectado.');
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
    trackedExecutables: window.FelipeApp.trackedGames
  });
  window.FelipeApp.showToast('Preferência de jogo salva!');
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
  window.FelipeApp.openWindowsActionReview(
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
    window.FelipeApp.showToast('Uma ação crítica já está em execução.');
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
    pid ? '<li>Definir prioridade alta para <strong>' + window.FelipeApp.escapeBackupText(status.detected) + '</strong> (PID ' + window.FelipeApp.escapeBackupText(pid) + ')</li>'
      : '<li>Nenhum jogo ativo detectado; a prioridade de processo será ignorada.</li>',
    '<li>Limpar cache DNS local (<code>ipconfig /flushdns</code>)</li>'
  ].join('');
  window.FelipeApp.openModal(
    '<div class="section-header"><div><h3>Ativar Live Boost</h3><p style="font-size:12px;color:var(--text-muted)">Revise as ações que serão aplicadas agora.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card"><ul style="padding-left:18px;font-size:12px;line-height:1.6;">' + actionsList + '</ul></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmLiveBoost">Confirmar e ativar</button></div>'
  );
}

async function confirmLiveBoost() {
  const pending = window._pendingLiveBoost;
  if (!pending || window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  window.FelipeApp.closeModal();
  try {
    const result = await ipc.invoke('apply-live-boost', pending);
    await window.AppStateManager.recordOperation(
      'Live Boost',
      pending.gameName ? 'Live Boost: ' + pending.gameName : 'Live Boost (DNS)',
      Boolean(result?.ok)
    );
    window.FelipeApp.showToast(result?.ok
      ? 'Live Boost aplicado: ' + (result.actions?.join(' + ') || 'concluído')
      : 'Falha no Live Boost: ' + (result?.error || 'erro desconhecido'));
  } finally {
    window._pendingLiveBoost = null;
    window._criticalActionRunning = false;
  }
}

  window.FelipeApp.renderTrackedGames = renderTrackedGames;
  window.FelipeApp.addCustomGameExe = addCustomGameExe;
  window.FelipeApp.scanRunningGames = scanRunningGames;
  window.FelipeApp.syncGameControls = syncGameControls;
  window.FelipeApp.toggleLiveBoostOption = toggleLiveBoostOption;
  window.FelipeApp.toggleLiveBoostDisclosure = toggleLiveBoostDisclosure;
  window.FelipeApp.openWindowsSettings = openWindowsSettings;
  window.FelipeApp.loadInstalledGames = loadInstalledGames;
  window.FelipeApp.launchInstalledGameByIndex = launchInstalledGameByIndex;
  window.FelipeApp.launchInstalledGame = launchInstalledGame;
  window.FelipeApp.launchSelectedGame = launchSelectedGame;
  window.FelipeApp.toggleModeDisclosure = toggleModeDisclosure;
  window.FelipeApp.saveGamePreference = saveGamePreference;
  window.FelipeApp.switchJogosTab = switchJogosTab;
  window.FelipeApp.openGameTweakReview = openGameTweakReview;
  window.FelipeApp.activateGameBoost = activateGameBoost;
  window.FelipeApp.confirmLiveBoost = confirmLiveBoost;
})();
