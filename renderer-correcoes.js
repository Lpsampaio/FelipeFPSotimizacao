// Correcoes e ferramentas: catalogo, editor de hosts/eventos, backups de ajustes e pontos de restauracao.
(function () {
  window.FelipeApp = window.FelipeApp || {};
  const ipc = window.felipeApi;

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
  window.FelipeApp.openWindowsActionReview(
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
  window.FelipeApp.openModal(m);
  const hostsArea = document.getElementById('hostsArea');
  if (hostsArea) hostsArea.value = txt;
}

async function saveHostsFile() {
  const val = document.getElementById('hostsArea').value;
  const r = await ipc.invoke('save-hosts', val);
  window.FelipeApp.showToast(r.ok ? 'Hosts salvo!' : 'Abra como Admin!');
  window.FelipeApp.closeModal();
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
  window.FelipeApp.openModal(head + '<div style="max-height:340px;overflow-y:auto;">' + (rows || '<p style="color:var(--text-muted);font-size:12px;">Nenhum evento recente encontrado.</p>') + '</div>');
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
  window.FelipeApp.openModal('<div class="section-header"><h3>Desfragmentar Disco</h3><button class="win-btn" data-action="closeModal">✕</button></div>' + rows);
}

function reviewNetworkReset() {
  window.FelipeApp.openWindowsActionReview(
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
  window.FelipeApp.openWindowsActionReview(
    'Limpeza',
    'Limpar Spooler de Impressão',
    'Para o serviço de impressão, remove os trabalhos pendentes da fila e inicia o serviço novamente.',
    command,
    false,
    'Os trabalhos removidos da fila não poderão ser recuperados.'
  );
}

function openTaskManager() {
  window.FelipeApp.runCmdToast('taskmgr.exe', 'Abrir Gerenciador de Tarefas');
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
  window.FelipeApp.openModal(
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
    window.FelipeApp.showToast('Selecione uma área válida.');
    return;
  }
  window.FelipeApp.closeModal();
  window.FelipeApp.goPage(area.page, area.sub);
}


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
    return window.FelipeApp.showToast('Não foi possível carregar esta correção.');
  }
  window._pendingCorrection = correction;
  window.FelipeApp.openModal(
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
    window.FelipeApp.showToast('Não foi possível carregar os backups dos ajustes.');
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
      window.FelipeApp.showToast(result.error || 'Não foi possível criar o backup.');
      return;
    }
    await loadTweakBackups();
    window.FelipeApp.showToast('Backup local dos ajustes criado.');
  } catch (error) {
    console.error('Falha ao criar backup dos ajustes:', error);
    window.FelipeApp.showToast('Não foi possível criar o backup dos ajustes.');
  }
}

async function openInitialTweakBackupRestore() {
  const backup = await ipc.invoke('get-initial-tweak-backup');
  if (!backup || !backup.tweaks || typeof backup.tweaks !== 'object') {
    window.FelipeApp.showToast('Snapshot inicial indisponível.');
    return;
  }
  showTweakBackupRestoreDialog(backup, null, 'Restaurar do backup inicial');
}

async function openTweakBackupRestore(backupId) {
  if (typeof backupId !== 'string' || !/^[0-9a-f-]{36}$/i.test(backupId)) {
    window.FelipeApp.showToast('Identificador de backup inválido.');
    return;
  }
  const backups = await ipc.invoke('get-tweak-backups');
  const backup = (backups || []).find(item => item.id === backupId);
  if (!backup || !backup.tweaks || typeof backup.tweaks !== 'object') {
    window.FelipeApp.showToast('Backup não encontrado ou inválido.');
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
    window.FelipeApp.showToast('Este backup não contém ajustes compatíveis com esta versão.');
    return;
  }
  window._pendingTweakBackup = backup;
  const rows = available.map(tweak =>
    '<label class="item-row backup-restore-choice"><span class="item-info"><h4>' + escapeBackupText(tweak.title) + '</h4><p>' +
      (selectedTweaks ? 'Atual: ' + (tweak.active ? 'ativado' : 'desativado') + ' → backup: ' : 'Restaurar como ') +
      (backup.tweaks[tweak.id] ? 'ativado' : 'desativado') +
      '</p></span><input type="checkbox" value="' + escapeBackupText(tweak.id) + '" checked></label>'
  ).join('');
  window.FelipeApp.openModal(
    '<div class="section-header"><div><h3>' + escapeBackupText(title) + '</h3><p style="font-size:12px;color:var(--text-muted)">A restauração executa os comandos correspondentes do catálogo no Windows.</p></div><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="backup-restore-list">' + rows + '</div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="confirmTweakBackupRestore">Restaurar selecionados</button></div>'
  );
}

async function compareAndRevertLatestBackup() {
  const backups = await ipc.invoke('get-tweak-backups');
  const backup = Array.isArray(backups) ? backups[0] : null;
  if (!backup) {
    window.FelipeApp.showToast('Crie um backup manual antes de comparar.');
    return;
  }
  const differences = (window.TweaksDB || []).filter(tweak =>
    typeof backup.tweaks?.[tweak.id] === 'boolean' &&
    Boolean(tweak.active) !== backup.tweaks[tweak.id]
  );
  if (!differences.length) {
    window.FelipeApp.openModal(
      '<div class="section-header"><h3>Comparar e reverter</h3><button class="win-btn" data-action="closeModal">✕</button></div>' +
      '<p class="bench-note">Os estados atuais do catálogo já correspondem ao último backup manual.</p>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Fechar</button></div>'
    );
    return;
  }
  showTweakBackupRestoreDialog(backup, differences, 'Comparar e reverter');
}

function confirmClearTweakBackups() {
  window.FelipeApp.openModal(
    '<div class="section-header"><h3>Limpar backups manuais?</h3><button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<p class="bench-note">Esta ação apaga a lista de backups manuais. O snapshot inicial do FelipeFPS será preservado.</p>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;"><button class="btn-glass" data-action="closeModal">Cancelar</button><button class="btn-neon" data-action="clearTweakBackups">Limpar lista</button></div>'
  );
}

async function clearTweakBackups() {
  try {
    const result = await ipc.invoke('clear-tweak-backups');
    window.FelipeApp.closeModal();
    if (!result.ok) {
      window.FelipeApp.showToast('Não foi possível limpar os backups manuais.');
      return;
    }
    await loadTweakBackups();
    window.FelipeApp.showToast('Backups manuais removidos; o snapshot inicial foi preservado.');
  } catch (error) {
    console.error('Falha ao limpar backups manuais:', error);
    window.FelipeApp.showToast('Não foi possível limpar os backups manuais.');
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
    window.FelipeApp.showToast('Não foi possível consultar os pontos de restauração.');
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
    window.FelipeApp.showToast('Selecione um ponto de restauração válido.');
    return;
  }
  window.FelipeApp.openWindowsActionReview(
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
      window.FelipeApp.showToast(result.error || 'Não foi possível abrir a Proteção do Sistema.');
      return;
    }
    window.FelipeApp.showToast('Proteção do Sistema aberta.');
  } catch (error) {
    console.error('Falha ao abrir a Proteção do Sistema:', error);
    window.FelipeApp.showToast('Não foi possível abrir a Proteção do Sistema.');
  }
}

async function confirmTweakBackupRestore() {
  const backup = window._pendingTweakBackup;
  if (!backup) return;
  const selectedIds = Array.from(document.querySelectorAll('.backup-restore-choice input:checked')).map(input => input.value);
  if (!selectedIds.length) {
    window.FelipeApp.showToast('Selecione ao menos um ajuste.');
    return;
  }
  if (window._criticalActionRunning) return;
  window._criticalActionRunning = true;
  window.FelipeApp.closeModal();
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
        await window.FelipeApp.saveTweakState(tweak.id, enabled);
      } else {
        failures++;
      }
    }
    window.FelipeApp.updateOptPercentage();
    await window.AppStateManager.recordOperation('Backup/Reversão', 'Restauração de ajustes', failures === 0);
    window.FelipeApp.showToast(failures ? failures + ' ajuste(s) não puderam ser restaurados.' : 'Ajustes do backup restaurados.');
    const sub = document.querySelector('.sub-sidebar .side-btn.active')?.dataset.sub;
    if (sub) window.FelipeApp.renderOptSub(sub);
  } catch (error) {
    console.error('Falha ao restaurar backup de ajustes:', error);
    window.FelipeApp.showToast('Erro ao restaurar o backup. Consulte o registro de operações.');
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
  window.FelipeApp.closeModal();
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
    window.FelipeApp.showToast(result.ok ? 'Correção aplicada: ' + correction.title : 'Falha ao executar: ' + correction.title);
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

  window.FelipeApp.switchCorrecoesTab = switchCorrecoesTab;
  window.FelipeApp.createRestorePoint = createRestorePoint;
  window.FelipeApp.loadCorrectionHistory = loadCorrectionHistory;
  window.FelipeApp.renderTools = renderTools;
  window.FelipeApp.openHostsEditor = openHostsEditor;
  window.FelipeApp.saveHostsFile = saveHostsFile;
  window.FelipeApp.openEventViewer = openEventViewer;
  window.FelipeApp.openDefragModal = openDefragModal;
  window.FelipeApp.reviewNetworkReset = reviewNetworkReset;
  window.FelipeApp.reviewPrintSpoolerCleanup = reviewPrintSpoolerCleanup;
  window.FelipeApp.openTaskManager = openTaskManager;
  window.FelipeApp.getCorrectionSettingsAreas = getCorrectionSettingsAreas;
  window.FelipeApp.openCorrectionSettingsCenter = openCorrectionSettingsCenter;
  window.FelipeApp.describeCorrectionSettingsArea = describeCorrectionSettingsArea;
  window.FelipeApp.openCorrectionSettingsArea = openCorrectionSettingsArea;
  window.FelipeApp.renderCorrecoesList = renderCorrecoesList;
  window.FelipeApp.toggleCorrectionDetails = toggleCorrectionDetails;
  window.FelipeApp.openCorrectionReview = openCorrectionReview;
  window.FelipeApp.escapeBackupText = escapeBackupText;
  window.FelipeApp.loadTweakBackups = loadTweakBackups;
  window.FelipeApp.createTweakBackup = createTweakBackup;
  window.FelipeApp.openInitialTweakBackupRestore = openInitialTweakBackupRestore;
  window.FelipeApp.openTweakBackupRestore = openTweakBackupRestore;
  window.FelipeApp.showTweakBackupRestoreDialog = showTweakBackupRestoreDialog;
  window.FelipeApp.compareAndRevertLatestBackup = compareAndRevertLatestBackup;
  window.FelipeApp.confirmClearTweakBackups = confirmClearTweakBackups;
  window.FelipeApp.clearTweakBackups = clearTweakBackups;
  window.FelipeApp.loadRestorePoints = loadRestorePoints;
  window.FelipeApp.formatRestorePointDate = formatRestorePointDate;
  window.FelipeApp.restoreSelectedWindowsPoint = restoreSelectedWindowsPoint;
  window.FelipeApp.openSystemProtection = openSystemProtection;
  window.FelipeApp.confirmTweakBackupRestore = confirmTweakBackupRestore;
  window.FelipeApp.confirmCorrection = confirmCorrection;
  window.FelipeApp.renderToolsFiltered = renderToolsFiltered;
})();
