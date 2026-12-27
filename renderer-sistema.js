// Sistema: aplicativos, tarefas agendadas, startup, servicos, limpeza, energia e memoria.
(function () {
  window.FelipeApp = window.FelipeApp || {};
  const ipc = window.felipeApi;

async function renderSystemSub(box, sub) {
  if (sub === 'energia') {
    const plans = await ipc.invoke('get-power-plans');
    window._powerPlansCache = Array.isArray(plans) ? plans : [];
    let html = '<div class="section-header"><div><h2>Energia</h2><p style="font-size:12px;color:var(--text-muted)">Gerencie planos de energia e desempenho.</p></div>';
    html += '<div style="display:flex;gap:8px;"><button class="btn-glass" data-action="importPowPlan">' + iconSvg('folder') + ' Importar .pow</button>';
    html += '<button class="btn-neon" data-action="addUltimatePlan">+ Adicionar plano</button></div></div><div style="margin-top:14px;">';
    html += window._powerPlansCache.map((p, idx) =>
      '<div class="item-row"><div class="item-info"><h4>' + window.FelipeApp.escapeBackupText(p.name) + '</h4><p>GUID: ' + window.FelipeApp.escapeBackupText(p.guid) + '</p></div>' +
      '<button class="' + (p.active ? 'btn-neon' : 'btn-glass') + '" data-action="activatePowerPlanByIndex" data-arg0="' + idx + '">' + (p.active ? 'Em uso' : 'Usar plano') + '</button></div>'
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
    window.FelipeApp.escapeBackupText(window._installedAppsSearch || '') + '" data-action="filterInstalledApps" data-action-event="input" data-arg0="__this_value__" />' +
    '<button class="pill ' + (filter === 'todos' ? 'active' : '') + '" data-action="setInstalledAppsFilter" data-arg0="todos">TODOS</button>' +
    '<button class="pill ' + (filter === 'desktop' ? 'active' : '') + '" data-action="setInstalledAppsFilter" data-arg0="desktop">DESKTOP</button>' +
    '<button class="pill ' + (filter === 'store' ? 'active' : '') + '" data-action="setInstalledAppsFilter" data-arg0="store">MICROSOFT STORE</button>' +
    '</div>' +
    (filtered.length ? filtered.map((app) => {
      const sourceIndex = apps.indexOf(app);
      const name = window.FelipeApp.escapeBackupText(app.Name || 'Nome indisponível');
      const publisher = window.FelipeApp.escapeBackupText(app.Publisher || 'Fornecedor indisponível');
      const version = window.FelipeApp.escapeBackupText(app.Version || 'Versão indisponível');
      const kindLabel = app.Kind === 'desktop' ? 'Desktop' : 'Microsoft Store';
      const removeEnabled = Boolean(app.RemoveCommand);
      return '<div class="item-row">' +
        '<div class="item-info" style="flex:1;"><h4>' + name + '</h4>' +
        '<p>' + kindLabel + ' • ' + publisher + ' • ' + version + '</p></div>' +
        '<button class="btn-glass" ' + (removeEnabled ? '' : 'disabled ') +
        'data-action="openInstalledAppRemovalReview" data-arg0="' + sourceIndex + '">Remover</button></div>';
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
  if (!app || !app.RemoveCommand) return window.FelipeApp.showToast('Este aplicativo não informou um desinstalador seguro.');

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
    window.FelipeApp.showToast('Não foi possível identificar a tarefa selecionada.');
    return;
  }
  if (window._criticalActionRunning) {
    window.FelipeApp.showToast('Uma ação crítica já está em execução.');
    return;
  }

  window._pendingScheduledTask = { path: task.path, enabled, name: task.name };
  const action = enabled ? 'Ativar' : 'Desativar';
  window.FelipeApp.openModal(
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
  window.FelipeApp.closeModal();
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
    window.FelipeApp.showToast(result.ok
      ? task.name + (task.enabled ? ' ativada.' : ' desativada.') +
        (historySaved ? '' : ' Não foi possível salvar no histórico.')
      : 'Falha ao alterar a tarefa: ' + (result.stderr || 'verifique as permissões do Windows.'));
    if (result.ok && document.querySelector('.sub-sidebar .side-btn.active')?.dataset.sub === 'tarefas') {
      await loadScheduledTasks();
    }
  } catch (error) {
    console.error('Falha ao alterar tarefa agendada:', error);
    window.FelipeApp.showToast('Erro ao alterar a tarefa. Consulte o registro de operações.');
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
        '<button class="btn-glass" style="padding:4px 8px;font-size:11px;margin-right:6px;" data-action="copyStartupValue" data-arg0="' + index + '" data-arg1="Name">Copiar nome</button>' +
        '<button class="btn-glass" style="padding:4px 8px;font-size:11px;margin-right:6px;" data-action="copyStartupValue" data-arg0="' + index + '" data-arg1="Command">Copiar comando</button>' +
      '</div></div>' +
      (app.CanToggle
        ? '<label class="switch" title="Alterar estado de inicialização"><input type="checkbox" ' + (app.Enabled ? 'checked' : '') + ' data-action="toggleStartupApp" data-action-event="change" data-arg0="' + index + '" data-arg1="__this_checked__"><span class="slider"></span></label>'
        : '<span class="startup-status" title="O Windows não expõe um controle seguro para este item">Somente leitura</span>') +
    '</div>';
  }).join('');

  box.innerHTML = html;
}

function copyStartupValue(index, property) {
  const app = (window._startupCache || [])[index];
  const value = app && (property === 'Name' || property === 'Command') ? app[property] : null;
  if (value == null) {
    window.FelipeApp.showToast('Não foi possível localizar o item de inicialização.');
    return;
  }
  navigator.clipboard.writeText(String(value))
    .then(() => window.FelipeApp.showToast(property === 'Name' ? 'Nome copiado!' : 'Comando copiado!'))
    .catch(error => {
      console.error('Falha ao copiar item de inicialização:', error);
      window.FelipeApp.showToast('Não foi possível copiar este item.');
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
  html += '<div class="toolbar"><input id="servicesSearchInput" class="search-input" style="flex:1;" placeholder="Buscar serviço..." value="' + window.FelipeApp.escapeBackupText(search) + '" data-action="renderServicesFiltered" data-action-event="input" data-arg0="@byId:optSubContainer" data-arg1="@winOr:_servicesFilter:todos" data-arg2="__this_value__" /></div>';

  html += filtered.map(({ s, sourceIndex }) => {
    const stColor = s.Status === 'Running' ? '#10b981' : '#94a3b8';
    const stText = s.Status === 'Running' ? 'Em execução' : 'Parado';
    const actBtn = s.Status === 'Running' ? 'Parar' : 'Iniciar';
    return '<div class="item-row">' +
      '<div class="item-info"><h4>' + window.FelipeApp.escapeBackupText(s.DisplayName) + '</h4><p>' + window.FelipeApp.escapeBackupText(s.Name) + ' • <strong style="color:' + stColor + '">' + stText + '</strong></p></div>' +
      '<div style="display:flex;gap:6px;">' +
        '<select class="select-dark" data-action="openServiceStartTypeReviewByIndex" data-action-event="change" data-arg0="' + sourceIndex + '" data-arg1="__this_value__">' +
          '<option value="auto"' + (s.StartType === 'Automatic' ? ' selected' : '') + '>Automático</option>' +
          '<option value="demand"' + (s.StartType === 'Manual' ? ' selected' : '') + '>Manual</option>' +
          '<option value="disabled"' + (s.StartType === 'Disabled' ? ' selected' : '') + '>Desativado</option>' +
        '</select>' +
        '<button class="btn-glass" data-action="openServiceStateReviewByIndex" data-arg0="' + sourceIndex + '">' + actBtn + '</button>' +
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
  html += '<button class="btn-neon" data-action="cleanAllItems" data-arg0="' + window.FelipeApp.escapeBackupText(cat) + '">' + iconSvg('clean') + ' Limpar categoria</button></div></div>';
  html += '<div class="toolbar"><select class="select-dark" data-action="renderCleanupList" data-action-event="change" data-arg0="@byId:optSubContainer" data-arg1="__this_value__">';
  html += '<option value="todas"' + (cat === 'todas' ? ' selected' : '') + '>Todas as categorias</option>';
  html += '<option value="temporarios"' + (cat === 'temporarios' ? ' selected' : '') + '>Arquivos temporários</option>';
  html += '<option value="navegadores"' + (cat === 'navegadores' ? ' selected' : '') + '>Navegadores</option>';
  html += '<option value="aplicativos"' + (cat === 'aplicativos' ? ' selected' : '') + '>Aplicativos</option>';
  html += '<option value="sistema"' + (cat === 'sistema' ? ' selected' : '') + '>Registros do sistema</option>';
  html += '<option value="graficos"' + (cat === 'graficos' ? ' selected' : '') + '>Gráficos de jogos</option></select></div>';

  html += filtered.map(({ item: i, sourceIndex }) =>
    '<div class="item-row"><div class="item-info"><h4>' + window.FelipeApp.escapeBackupText(i.name) + '</h4><p>' + window.FelipeApp.escapeBackupText(i.desc) + ' (' + i.fileCount + ' arquivos)</p></div>' +
    '<div style="display:flex;align-items:center;gap:12px;"><span style="color:var(--purple-bright);font-weight:700;">' + window.FelipeApp.escapeBackupText(i.sizeMB) + ' MB</span>' +
    '<button class="btn-glass" data-action="cleanSingleByIndex" data-arg0="@num:' + sourceIndex + '" data-arg1="' + window.FelipeApp.escapeBackupText(cat) + '">Limpar</button></div></div>'
  ).join('');

  box.innerHTML = html;
}

async function cleanSingleByIndex(index, cat) {
  const target = (window._cleanupCache || [])[index];
  if (!target?.path) return window.FelipeApp.showToast('Pasta de limpeza indisponível.');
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
  window.FelipeApp.openModal(
    '<div class="section-header"><div><h3>' + window.FelipeApp.escapeBackupText(title) + '</h3><p style="font-size:12px;color:var(--text-muted)">Ação limitada a arquivos temporários e caches conhecidos.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card"><strong>Pastas selecionadas:</strong><ul style="font-size:12px;margin:8px 0 0;padding-left:18px;max-height:180px;overflow-y:auto;">' +
      (unique.length ? unique.map(p => '<li style="margin:4px 0;">' + window.FelipeApp.escapeBackupText(p) + '</li>').join('') : '<li>Nenhuma pasta encontrada</li>') +
    '</ul></div>' +
    '<p style="font-size:12px;color:var(--text-muted);margin:12px 0;">Arquivos em uso podem permanecer intactos.</p>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmCleanup" ' + (unique.length ? '' : 'disabled') + '>Confirmar limpeza</button></div>'
  );
}

async function confirmCleanup() {
  window.FelipeApp.closeModal();
  const paths = window._cleanupReviewPaths || [];
  const cat = window._cleanupReviewCat || 'todas';
  let failures = 0;
  for (const folderPath of paths) {
    const result = await ipc.invoke('clean-target', folderPath);
    if (!result.ok) failures++;
  }
  await window.AppStateManager.recordOperation('Limpeza', cat === 'todas' ? 'Limpeza completa' : 'Limpeza da categoria', failures === 0);
  window.FelipeApp.showToast(failures === 0 ? 'Limpeza concluída.' : 'Algumas pastas não puderam ser limpas.');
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
    window.FelipeApp.showToast('Uma ação crítica já está em execução.');
    return;
  }
  window._pendingWindowsAction = { module, title, impact, cmd, reversible, details };
  window.FelipeApp.openModal(
    '<div class="section-header"><div><h3>' + window.FelipeApp.escapeBackupText(title) + '</h3><p style="font-size:12px;color:var(--text-muted)">Revise a ação antes de alterar o Windows.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card" style="margin-bottom:10px;"><strong>Módulo:</strong> ' + window.FelipeApp.escapeBackupText(module) + '</div>' +
    '<div class="item-row"><div class="item-info"><h4>Impacto</h4><p>' + window.FelipeApp.escapeBackupText(impact) + '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Detalhes</h4><p>' + window.FelipeApp.escapeBackupText(details || 'Nenhum detalhe adicional.') + '</p></div></div>' +
    '<div class="item-row"><div class="item-info"><h4>Reversibilidade</h4><p>' + (reversible ? 'Esta ação deverá ser revertida manualmente ou pela própria tela.' : 'Esta ação pode exigir reinstalação ou restauração.') + '</p></div></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmWindowsAction">Confirmar alteração</button></div>'
  );
}

async function confirmWindowsAction() {
  const action = window._pendingWindowsAction;
  if (!action) return;
  if (window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  window.FelipeApp.closeModal();
  try {
    const result = await ipc.invoke('exec-command', action.cmd);
    await window.AppStateManager.recordOperation(action.module, action.title, Boolean(result.ok));
    window.FelipeApp.showToast(result.ok ? action.title + ': concluído.' : 'Falha ao executar: ' + action.title);
    if (result.ok) {
      if (window._gameSwitchCheckbox) {
        window._gameSwitchCheckbox.checked = Boolean(window._gameSwitchEnabled);
      }
      if (window._gameSwitchTweakId) {
        const tw = (window.TweaksDB || []).find(t => t.id === window._gameSwitchTweakId);
        if (tw) {
          tw.active = Boolean(window._gameSwitchEnabled);
          await window.FelipeApp.saveTweakState(tw.id, tw.active);
          window.FelipeApp.updateOptPercentage();
        }
      }
    }
    const sub = document.querySelector('.sub-sidebar .side-btn.active')?.dataset.sub;
    if (sub) window.FelipeApp.renderOptSub(sub);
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
    window.FelipeApp.showToast(r.ok ? 'Plano .pow importado!' : 'Erro ao importar');
    renderSystemSub(document.getElementById('optSubContainer'), 'energia');
  }
}

function toggleStartupApp(index, enable) {
  const app = (window._startupCache || [])[index];
  if (!app || !app.CanToggle || !app.ApprovalPath) {
    window.FelipeApp.showToast('O Windows não oferece um controle compatível para este item.');
    renderStartupFiltered(document.getElementById('optSubContainer'), window._startupFilter || 'todos', window._startupSearch || '');
    return;
  }
  window._pendingStartupChange = { index, enabled: Boolean(enable) };
  window.FelipeApp.openModal(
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
  window.FelipeApp.closeModal();
  renderStartupFiltered(document.getElementById('optSubContainer'), window._startupFilter || 'todos', window._startupSearch || '');
}

async function confirmStartupAppChange() {
  const pending = window._pendingStartupChange;
  const app = pending && (window._startupCache || [])[pending.index];
  if (!app || !app.CanToggle || window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  window.FelipeApp.closeModal();
  try {
    const result = await ipc.invoke('set-startup-app-enabled', {
      name: app.Name,
      approvalPath: app.ApprovalPath,
      enabled: pending.enabled
    });
    if (!result.ok) {
      window.FelipeApp.showToast('Falha ao alterar a inicialização: ' + (result.stderr || 'verifique as permissões do Windows.'));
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
    window.FelipeApp.showToast(app.Name + (pending.enabled ? ' ativado.' : ' desativado.'));
  } catch (error) {
    console.error('Falha ao alterar item de inicialização:', error);
    window.FelipeApp.showToast('Erro ao alterar item de inicialização.');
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
  window.FelipeApp.openModal(
    '<div class="section-header"><div><h3>Atualização de memória</h3><p style="font-size:12px;color:var(--text-muted)">A leitura será atualizada sem forçar processos ou encerramentos.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card"><div class="card-label">Uso atual da RAM</div><div class="card-val">' + m.ramPct + '%</div><div class="card-sub">' + m.ramUsedGB + ' / ' + m.ramTotalGB + ' GB</div></div>' +
    '<p style="font-size:12px;color:var(--text-muted);margin:12px 0;line-height:1.5;">O Windows controla a memória disponível automaticamente. Esta ação atualiza os indicadores e não promete liberar uma quantidade fixa de RAM.</p>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn-glass" data-action="closeModal">Fechar</button><button class="btn-neon" data-action="refreshMemoryMetrics">Atualizar métricas</button></div>'
  );
}

async function refreshMemoryMetrics() {
  await window.FelipeApp.updateAllMetricsNow();
  window.FelipeApp.closeModal();
  window.FelipeApp.showToast('Métricas de memória atualizadas!');
}

  window.FelipeApp.renderSystemSub = renderSystemSub;
  window.FelipeApp.filterInstalledApps = filterInstalledApps;
  window.FelipeApp.setInstalledAppsFilter = setInstalledAppsFilter;
  window.FelipeApp.renderInstalledApps = renderInstalledApps;
  window.FelipeApp.openInstalledAppRemovalReview = openInstalledAppRemovalReview;
  window.FelipeApp.loadScheduledTasks = loadScheduledTasks;
  window.FelipeApp.refreshScheduledTasks = refreshScheduledTasks;
  window.FelipeApp.filterScheduledTasks = filterScheduledTasks;
  window.FelipeApp.toggleMissingScheduledTasks = toggleMissingScheduledTasks;
  window.FelipeApp.renderScheduledTaskList = renderScheduledTaskList;
  window.FelipeApp.escapeScheduledTaskHtml = escapeScheduledTaskHtml;
  window.FelipeApp.toggleScheduledTaskDetails = toggleScheduledTaskDetails;
  window.FelipeApp.reviewScheduledTaskChange = reviewScheduledTaskChange;
  window.FelipeApp.confirmScheduledTaskChange = confirmScheduledTaskChange;
  window.FelipeApp.renderStartupFiltered = renderStartupFiltered;
  window.FelipeApp.copyStartupValue = copyStartupValue;
  window.FelipeApp.renderServicesFiltered = renderServicesFiltered;
  window.FelipeApp.renderCleanupList = renderCleanupList;
  window.FelipeApp.cleanSingleByIndex = cleanSingleByIndex;
  window.FelipeApp.cleanSingle = cleanSingle;
  window.FelipeApp.cleanAllItems = cleanAllItems;
  window.FelipeApp.openCleanupReview = openCleanupReview;
  window.FelipeApp.confirmCleanup = confirmCleanup;
  window.FelipeApp.openServiceStartTypeReviewByIndex = openServiceStartTypeReviewByIndex;
  window.FelipeApp.openServiceStateReviewByIndex = openServiceStateReviewByIndex;
  window.FelipeApp.openServiceStartTypeReview = openServiceStartTypeReview;
  window.FelipeApp.openWindowsActionReview = openWindowsActionReview;
  window.FelipeApp.confirmWindowsAction = confirmWindowsAction;
  window.FelipeApp.activatePowerPlanByIndex = activatePowerPlanByIndex;
  window.FelipeApp.activatePowerPlan = activatePowerPlan;
  window.FelipeApp.addUltimatePlan = addUltimatePlan;
  window.FelipeApp.importPowPlan = importPowPlan;
  window.FelipeApp.toggleStartupApp = toggleStartupApp;
  window.FelipeApp.cancelStartupAppChange = cancelStartupAppChange;
  window.FelipeApp.confirmStartupAppChange = confirmStartupAppChange;
  window.FelipeApp.freeMemory = freeMemory;
  window.FelipeApp.openMemoryReview = openMemoryReview;
  window.FelipeApp.refreshMemoryMetrics = refreshMemoryMetrics;
})();
