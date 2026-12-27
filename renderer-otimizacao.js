// Otimizacao: lista de ajustes/privacidade, revisao e aplicacao, 1-clique.
(function () {
  window.FelipeApp = window.FelipeApp || {};
  const ipc = window.felipeApi;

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
    window.FelipeApp.renderSystemSub(box, sub);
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

  html += '<div class="toolbar"><input id="tweaksSearchInput" class="search-input" placeholder="Buscar ajustes..." value="' + window.FelipeApp.escapeBackupText(search) + '" data-action="renderTweaksList" data-action-event="input" data-arg0="@byId:optSubContainer" data-arg1="@winOr:_tweaksFilterCat:todos" data-arg2="__this_value__" />';
  html += cats.map(c => '<button class="pill ' + (filterCat === c ? 'active' : '') + '" data-action="renderTweaksList" data-arg0="@byId:optSubContainer" data-arg1="' + window.FelipeApp.escapeBackupText(c) + '" data-arg2="@winOr:_tweaksSearch:">' + c.toUpperCase() + '</button>').join('');
  html += '</div>';

  html += list.map(t =>
    '<div class="item-row">' +
      '<div class="item-info" style="flex:1;">' +
        '<h4>' + window.FelipeApp.escapeBackupText(t.title) + '</h4><p>' + window.FelipeApp.escapeBackupText(t.desc) + '</p>' +
        '<div style="font-size:10.5px;color:var(--text-muted);margin-top:5px;">Compatível: Windows 10 / 11 • ' + window.FelipeApp.escapeBackupText(t.risk || 'Reversível') + '</div>' +
        '<button class="details-toggle" data-action="togglePanelById" data-arg0="det-' + t.id + '">Detalhes ▾</button>' +
        '<div class="details-box" id="det-' + t.id + '"><strong>Impacto:</strong> ' + window.FelipeApp.escapeBackupText(t.impact) + '<br/><strong>Atenção:</strong> ' + window.FelipeApp.escapeBackupText(t.warn) + '</div>' +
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
    '<div class="item-row"><div class="item-info" style="flex:1;"><h4>' + window.FelipeApp.escapeBackupText(t.title) + '</h4><p>' + window.FelipeApp.escapeBackupText(t.desc) + '</p></div>' +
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
  window.FelipeApp.openModal(
    '<div class="section-header"><div><h3>' + (state ? 'Aplicar ajuste' : 'Restaurar ajuste') + '</h3><p style="font-size:12px;color:var(--text-muted)">Revise o impacto antes de continuar.</p></div><button class="win-btn" data-action="cancelTweakReview" data-arg0="' + tw.id + '">✕</button></div>' +
    '<div class="glass-card" style="margin-bottom:10px;"><h4 style="margin-bottom:5px;">' + window.FelipeApp.escapeBackupText(tw.title) + '</h4><p style="font-size:12px;color:var(--text-muted);">' + window.FelipeApp.escapeBackupText(tw.desc) + '</p></div>' +
    '<div class="item-row"><div class="item-info"><h4>Impacto esperado</h4><p>' + window.FelipeApp.escapeBackupText(tw.impact || 'Pode variar conforme o hardware e o Windows.') + '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Atenção</h4><p>' + window.FelipeApp.escapeBackupText(tw.warn || 'Este ajuste é reversível quando o comando de restauração estiver disponível.') + '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Compatibilidade</h4><p>Windows 10 / 11 • Estado anterior será salvo</p></div></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">' +
      '<button class="btn-glass" data-action="cancelTweakReview" data-arg0="' + tw.id + '">Cancelar</button>' +
      '<button class="btn-neon" data-action="confirmTweak" data-arg0="' + tw.id + '" data-arg1="@bool:' + state + '">' + (state ? 'Confirmar aplicação' : 'Confirmar restauração') + '</button>' +
    '</div>'
  );
}

function cancelTweakReview(_id) {
  window.FelipeApp.closeModal();
  rerenderActiveTweaksSub();
}

async function confirmTweak(id, state) {
  const tw = (window.TweaksDB || []).find(t => t.id === id);
  if (!tw) return;
  if (window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  window.FelipeApp.closeModal();
  try {
    const result = await ipc.invoke('exec-command', state ? tw.onCmd : tw.offCmd);
    if (result.ok) tw.active = state;
    await saveTweakState(id, tw.active);
    await window.AppStateManager.recordOperation('Ajustes do Windows', tw.title + ': ' + (tw.active ? 'Ativado' : 'Restaurado'), Boolean(result.ok));
    updateOptPercentage();
    window.FelipeApp.showToast(result.ok ? tw.title + ': ' + (state ? 'Ativado' : 'Restaurado') : 'Falha ao alterar o ajuste.');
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
    window.FelipeApp.showToast('Uma ação crítica já está em execução.');
    return;
  }
  window._criticalActionRunning = true;

  window.FelipeApp.closeModal();
  window.FelipeApp.openModal(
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
        window.FelipeApp.closeModal();
        window.FelipeApp.showToast('Otimização cancelada: não foi possível criar o ponto de restauração.');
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
    return tw ? '<li style="margin:5px 0;">' + window.FelipeApp.escapeBackupText(tw.title) + '</li>' : '';
  }).join('');

  window.FelipeApp.openModal(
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
    '<div class="item-row"><div class="item-info"><h4>' + window.FelipeApp.escapeBackupText(r.title) + '</h4><p>' + window.FelipeApp.escapeBackupText(r.message) + '</p></div>' +
    '<span style="color:' + (r.success ? '#10b981' : '#ef4444') + ';font-size:11px;font-weight:700;">' + (r.success ? 'OK' : 'ERRO') + '</span></div>'
  ).join('');
  const dateEl = document.getElementById('oneClickLastDate');
  const summaryEl = document.getElementById('oneClickLastSummary');
  if (dateEl) dateEl.textContent = new Date(report.appliedAt).toLocaleString('pt-BR');
  if (summaryEl) {
    const success = (report.results || []).filter(r => r.success).length;
    summaryEl.textContent = success + ' ajuste(s) concluído(s) e ' + ((report.results || []).length - success) + ' com erro ou atenção.';
  }

  window.FelipeApp.openModal(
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
  if (!oneClick?.originals) return window.FelipeApp.showToast('Não há execução para reverter.');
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
    window.FelipeApp.closeModal();
    window.FelipeApp.showToast(failures === 0 ? 'Ajustes desta execução revertidos.' : 'Alguns ajustes não puderam ser revertidos.');
  } finally {
    window._criticalActionRunning = false;
  }
}

async function restoreAllDefaults() {
  window.FelipeApp.openModal(
    '<div class="section-header"><div><h3>Restaurar ajustes do Windows</h3><p style="font-size:12px;color:var(--text-muted)">Esta ação reverte todos os ajustes conhecidos pelo aplicativo.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<p style="font-size:12px;color:var(--text-muted);margin:12px 0;">Os comandos de restauração serão aplicados aos ajustes disponíveis no catálogo.</p>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmRestoreAllDefaults">Confirmar restauração</button></div>'
  );
}

async function confirmRestoreAllDefaults() {
  window.FelipeApp.closeModal();
  if (window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  window.FelipeApp.showToast('Restaurando padrões...');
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
    window.FelipeApp.showToast(failures ? failures + ' ajuste(s) não puderam ser restaurados.' : 'Ajustes restaurados ao padrão.');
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

  window.FelipeApp.renderOptSub = renderOptSub;
  window.FelipeApp.renderTweaksList = renderTweaksList;
  window.FelipeApp.renderPrivacyList = renderPrivacyList;
  window.FelipeApp.rerenderActiveTweaksSub = rerenderActiveTweaksSub;
  window.FelipeApp.toggleTweak = toggleTweak;
  window.FelipeApp.openTweakReview = openTweakReview;
  window.FelipeApp.cancelTweakReview = cancelTweakReview;
  window.FelipeApp.confirmTweak = confirmTweak;
  window.FelipeApp.saveTweakState = saveTweakState;
  window.FelipeApp.applyAllOneClick = applyAllOneClick;
  window.FelipeApp.toggleOneClickDetails = toggleOneClickDetails;
  window.FelipeApp.openOneClickReview = openOneClickReview;
  window.FelipeApp.renderOneClickReport = renderOneClickReport;
  window.FelipeApp.rollbackOneClick = rollbackOneClick;
  window.FelipeApp.restoreAllDefaults = restoreAllDefaults;
  window.FelipeApp.confirmRestoreAllDefaults = confirmRestoreAllDefaults;
  window.FelipeApp.updateOptPercentage = updateOptPercentage;
  window.FelipeApp.syncGameTweakCheckboxes = syncGameTweakCheckboxes;
  window.FelipeApp.updateHomeOptimizationSummary = updateHomeOptimizationSummary;
})();
