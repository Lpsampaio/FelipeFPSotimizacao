// Rede: benchmark de DNS e troca/restauracao de DNS com revisao e backup.
(function () {
  window.FelipeApp = window.FelipeApp || {};
  const ipc = window.felipeApi;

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
        listEl.innerHTML = '<div class="dns-loading">Testando ' + window.FelipeApp.escapeBackupText(provider.name) +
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
        window.FelipeApp.escapeBackupText(result.name) + '</h4><p>Primário: ' + result.primary + ' · Secundário: ' + result.secondary +
        '</p></div><div class="dns-metric"><span>Respostas</span><strong>' + result.validCount + '/' + DNS_PROBE_COUNT +
        '</strong></div><div class="dns-metric"><span>Mediana</span><strong>' + formatDnsLatency(result.median) +
        '</strong></div><div class="dns-metric"><span>Variação</span><strong>' + spread +
        '</strong></div><button class="btn-glass" data-action="applySpecificDns" data-arg0="' + window.FelipeApp.escapeBackupText(result.name) + '" data-arg1="' + window.FelipeApp.escapeBackupText(result.primary) + '" data-arg2="' + window.FelipeApp.escapeBackupText(result.secondary) + '" data-arg3="@num:' + result.validCount + '">Aplicar</button></div>';
    }).join('');
  } catch (error) {
    console.error('Falha no benchmark DNS:', error);
    fastestDns = null;
    if (bestNameEl) bestNameEl.textContent = 'Medição indisponível';
    if (bestPingEl) bestPingEl.textContent = '-- ms';
    if (summaryEl) summaryEl.textContent = 'Não foi possível concluir as consultas DNS. Tente medir novamente.';
    listEl.innerHTML = '<div class="dns-loading">Falha ao medir os servidores DNS. Tente novamente.</div>';
    window.FelipeApp.showToast('Falha ao executar o benchmark DNS.');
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
    window.FelipeApp.showToast('Meça os servidores DNS antes de aplicar uma recomendação.');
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
    window.FelipeApp.showToast('O provedor ou os endereços DNS selecionados são inválidos.');
    return;
  }
  const info = await refreshNetworkInfo();
  if (!info?.ok || !Number.isSafeInteger(info.interfaceIndex)) {
    window.FelipeApp.showToast(info?.error || 'Nenhum adaptador ativo disponível para aplicar o DNS.');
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
  window.FelipeApp.openModal(
    '<div class="section-header"><div><h3>Aplicar DNS ' + window.FelipeApp.escapeBackupText(provider.name) +
    '</h3><p style="font-size:12px;color:var(--text-muted)">Revise o adaptador e os dois endereços antes de confirmar.</p></div>' +
    '<button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="glass-card"><div class="card-label">Adaptador</div><div class="card-val" style="font-size:16px;">' +
    window.FelipeApp.escapeBackupText(info.name) + '</div></div>' +
    '<div class="item-row"><div class="item-info"><h4>DNS anterior</h4><p>' + window.FelipeApp.escapeBackupText(previousDns) +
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
  window.FelipeApp.closeModal();
  try {
    const info = await refreshNetworkInfo();
    if (!info?.ok || info.interfaceIndex !== pending.interfaceIndex || info.name !== pending.adapterName) {
      window.FelipeApp.showToast('A conexão mudou desde a revisão. Confira o adaptador e tente novamente.');
      return;
    }
    const saved = await ipc.invoke('save-dns-backup', {
      adapterName: info.name,
      interfaceIndex: info.interfaceIndex,
      dns: Array.isArray(info.dns) ? info.dns.filter(isValidDnsIPv4ForRenderer) : [],
      savedAt: new Date().toISOString()
    });
    if (!saved?.ok) {
      window.FelipeApp.showToast(saved?.error || 'Não foi possível salvar o backup DNS; a alteração foi cancelada.');
      return;
    }
    const result = await ipc.invoke('set-network-dns', {
      adapterName: info.name,
      interfaceIndex: info.interfaceIndex,
      servers: [pending.primary, pending.secondary]
    });
    await window.AppStateManager.recordOperation('Rede e DNS', 'DNS ' + pending.name + ': ' +
      (result.ok ? 'Aplicado' : 'Falha'), Boolean(result.ok));
    window.FelipeApp.showToast(result.ok
      ? 'DNS ' + pending.name + ' aplicado.'
      : 'Falha ao aplicar DNS: ' + (result.error || 'verifique as permissões do Windows.'));
    await refreshNetworkInfo();
  } catch (error) {
    console.error('Falha ao aplicar configuração DNS:', error);
    window.FelipeApp.showToast('Erro ao aplicar o DNS. Consulte o registro de operações.');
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
    window.FelipeApp.showToast('Não foi possível carregar o backup DNS.');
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
  window.FelipeApp.openModal(
    '<div class="section-header"><div><h3>Restaurar DNS anterior</h3><p style="font-size:12px;color:var(--text-muted)">A restauração será feita no mesmo adaptador salvo no backup.</p></div>' +
    '<button class="win-btn" data-action="closeModal">✕</button></div>' +
    '<div class="item-row"><div class="item-info"><h4>Configuração salva</h4><p>' + window.FelipeApp.escapeBackupText(dnsText) +
    '</p></div></div><div class="item-row"><div class="item-info"><h4>Destino</h4><p>' +
    window.FelipeApp.escapeBackupText(status) + '</p></div></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;"><button class="btn-glass" data-action="closeModal">Cancelar</button>' +
    '<button class="btn-neon" data-action="confirmRestoreDns" ' + (canRestore ? '' : 'disabled') + '>Restaurar</button></div>'
  );
}

async function confirmRestoreDns() {
  const pending = window._pendingDnsRestore;
  if (!pending || window._criticalActionRunning) {
    window.FelipeApp.showToast('Não há um backup DNS válido para restaurar.');
    return;
  }
  window._criticalActionRunning = true;
  window.FelipeApp.closeModal();
  try {
    const backup = await ipc.invoke('get-dns-backup');
    if (!backup || backup.adapterName !== pending.adapterName ||
      (Number.isSafeInteger(backup.interfaceIndex) && backup.interfaceIndex !== pending.interfaceIndex)) {
      window.FelipeApp.showToast('O backup mudou desde a revisão. Abra a restauração novamente.');
      return;
    }
    const result = await ipc.invoke('restore-network-dns', {
      adapterName: pending.adapterName,
      interfaceIndex: pending.interfaceIndex,
      servers: pending.servers
    });
    await window.AppStateManager.recordOperation('Rede e DNS', 'DNS anterior restaurado', Boolean(result.ok));
    window.FelipeApp.showToast(result.ok
      ? 'DNS anterior restaurado.'
      : 'Falha ao restaurar DNS: ' + (result.error || 'verifique as permissões do Windows.'));
    await refreshNetworkInfo();
  } catch (error) {
    console.error('Falha ao restaurar configuração DNS:', error);
    window.FelipeApp.showToast('Erro ao restaurar o DNS. Consulte o registro de operações.');
  } finally {
    window._pendingDnsRestore = null;
    window._criticalActionRunning = false;
  }
}

  window.FelipeApp.medianDnsLatency = medianDnsLatency;
  window.FelipeApp.formatDnsLatency = formatDnsLatency;
  window.FelipeApp.runDnsBenchmark = runDnsBenchmark;
  window.FelipeApp.applyBestDns = applyBestDns;
  window.FelipeApp.applySpecificDns = applySpecificDns;
  window.FelipeApp.setDnsPrivateValue = setDnsPrivateValue;
  window.FelipeApp.toggleDnsNetworkDetails = toggleDnsNetworkDetails;
  window.FelipeApp.refreshNetworkInfo = refreshNetworkInfo;
  window.FelipeApp.isValidDnsIPv4ForRenderer = isValidDnsIPv4ForRenderer;
  window.FelipeApp.openDnsReview = openDnsReview;
  window.FelipeApp.confirmDnsChange = confirmDnsChange;
  window.FelipeApp.openRestoreDnsReview = openRestoreDnsReview;
  window.FelipeApp.confirmRestoreDns = confirmRestoreDns;
})();
