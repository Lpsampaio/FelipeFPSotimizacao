const fs = require('fs');
const vm = require('vm');
const { average, scoreFromDuration, variationPercent, benchmarkPhaseProgress } = require('./benchmark-utils');

const files = ['app.js', 'main.js', 'benchmark-utils.js', 'icons.js', 'tela-analise-correcoes.js', 'tela-jogos-rede.js', 'tela-otimizacao.js', 'correcoes-db.js', 'tweaks-db.js', 'ipc-context.js', 'ipc-benchmark.js', 'ipc-estado.js', 'ipc-comandos.js', 'ipc-hardware.js', 'ipc-jogos.js', 'ipc-limpeza.js', 'ipc-energia.js', 'ipc-rede.js', 'sensores.js', 'renderer-core.js', 'renderer-monitor.js', 'renderer-otimizacao.js', 'renderer-sistema.js', 'renderer-rede.js', 'renderer-jogos.js', 'renderer-analise.js', 'renderer-correcoes.js'];
const uiFiles = [
  'app.js', 'icons.js', 'index.html', 'tela-inicio.js', 'tela-otimizacao.js',
  'tela-sistema.js', 'tela-jogos-rede.js', 'tela-analise-correcoes.js', 'correcoes-db.js', 'tweaks-db.js',
  'renderer-core.js', 'renderer-monitor.js', 'renderer-otimizacao.js', 'renderer-sistema.js', 'renderer-rede.js', 'renderer-jogos.js', 'renderer-analise.js', 'renderer-correcoes.js'
];
const sensitivePatterns = [
  /net stop\s+\w+/i,
  /taskkill\s+\/f/i,
  /Remove-AppxPackage/i,
  /bcdedit/i,
  /Disable\w+/i,
  /Set-DnsClientServerAddress/i
];

let findings = 0;
for (const file of files) {
  if (!fs.existsSync(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  for (const pattern of sensitivePatterns) {
    if (pattern.test(text)) {
      findings++;
      console.log('Sensitivo:', file, pattern.toString());
    }
  }
}

const app = [
  fs.readFileSync('app.js', 'utf8'),
  ...['renderer-core.js', 'renderer-monitor.js', 'renderer-otimizacao.js', 'renderer-sistema.js', 'renderer-rede.js', 'renderer-jogos.js', 'renderer-analise.js', 'renderer-correcoes.js']
    .map(file => fs.readFileSync(file, 'utf8'))
].join('\n');
const mainCore = fs.readFileSync('main.js', 'utf8');
const main = [
  mainCore,
  ...['ipc-context.js', 'ipc-benchmark.js', 'ipc-estado.js', 'ipc-comandos.js', 'ipc-hardware.js', 'ipc-jogos.js', 'ipc-limpeza.js', 'ipc-energia.js', 'ipc-rede.js', 'sensores.js']
    .map(file => fs.readFileSync(file, 'utf8'))
].join('\n');
const index = fs.readFileSync('index.html', 'utf8');
const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const iconContext = vm.createContext({ window: { document: { querySelectorAll: () => [] } } });
vm.runInContext(fs.readFileSync('icons.js', 'utf8'), iconContext);
const homeIcon = iconContext.window.iconSvg('home');
const correctionCategories = ['Reparo', 'Rede', 'Limpeza', 'Diagnóstico', 'Utilitários'];
const toolRendererSource = app.match(/function renderToolsFiltered\(cat = 'Todas'\) \{[\s\S]*?\n\}/);
const toolsGrid = { innerHTML: '' };
let correctionToolCatalog = false;
if (toolRendererSource) {
  const rendererContext = vm.createContext({
    document: { getElementById: id => id === 'toolsGrid' ? toolsGrid : null }
  });
  vm.runInContext(toolRendererSource[0] + "\nrenderToolsFiltered('Todas');", rendererContext);
  const overviewHtml = toolsGrid.innerHTML;
  const toolCount = (overviewHtml.match(/class="item-row clickable"/g) || []).length;
  const groupCount = (overviewHtml.match(/class="glass-card correction-tool-group"/g) || []).length;
  vm.runInContext("renderToolsFiltered('Rede');", rendererContext);
  const networkToolCount = (toolsGrid.innerHTML.match(/class="item-row clickable"/g) || []).length;
  correctionToolCatalog = toolCount === 14 && groupCount === correctionCategories.length && networkToolCount === 3;
}
const correctionRendererSource = app.match(/function renderCorrecoesList\(cat = 'Todas', search = ''\) \{[\s\S]*?\n\}/);
let correctionCatalogLayout = false;
if (correctionRendererSource) {
  const categoryPanel = { innerHTML: '' };
  const correctionList = { innerHTML: '' };
  const correctionCount = { textContent: '' };
  const searchInput = { value: '' };
  const elements = {
    corrCatsSide: categoryPanel,
    corrItemsList: correctionList,
    corrSub: correctionCount,
    corrSearchInput: searchInput
  };
  const correctionContext = vm.createContext({
    document: { getElementById: id => elements[id] || null },
    window: {
      CorrecoesDB: [
        { cat: 'Interface', title: 'Alt Tab', desc: 'Restaurar a alternância entre janelas.', os: 'Windows 11', change: 'Redefine as opções da interface.' },
        { cat: 'Sistema', title: 'Áudio', desc: 'Restaurar o áudio do Windows.', os: 'Windows 10 / 11', change: 'Reativa os serviços de áudio.' }
      ]
    },
    iconSvg: name => '<svg data-icon="' + name + '"></svg>'
  });
  vm.runInContext(correctionRendererSource[0] +
    "\nrenderCorrecoesList('Todas', '');", correctionContext);
  const initialCardCount = (correctionList.innerHTML.match(/class="correction-card"/g) || []).length;
  const firstCardExpanded = correctionList.innerHTML.includes('aria-expanded="true"') &&
    correctionList.innerHTML.includes('correction-details-box open');
  const secondCardCollapsed = correctionList.innerHTML.includes('aria-expanded="false"');
  const initialLayout = categoryPanel.innerHTML.includes('Categorias') &&
    categoryPanel.innerHTML.includes('Todas as correções') &&
    correctionList.innerHTML.includes('Interface') &&
    correctionList.innerHTML.includes('Windows 11') &&
    correctionList.innerHTML.includes('Corrigir') &&
    correctionCount.textContent === '2 de 2 correções';
  vm.runInContext("renderCorrecoesList('Interface', 'Alt');", correctionContext);
  const filteredCardCount = (correctionList.innerHTML.match(/class="correction-card"/g) || []).length;
  correctionCatalogLayout = initialCardCount === 2 && firstCardExpanded && secondCardCollapsed &&
    initialLayout && filteredCardCount === 1 && correctionCount.textContent === '1 de 2 correções';
}
const medianFunctionSource = app.match(/function medianDnsLatency\(samples\) \{[\s\S]*?\n\}/);
let dnsMedianCases = false;
if (medianFunctionSource) {
  const medianDnsLatency = vm.runInNewContext('(' + medianFunctionSource[0] + ')');
  dnsMedianCases = medianDnsLatency([10, 2, 8]) === 8 &&
    medianDnsLatency([4, 8]) === 6 && medianDnsLatency([]) === null;
}
const startupRendererSource = app.match(/function renderStartupFiltered\(box, tab = 'todos', search = ''\) \{[\s\S]*?\n\}/);
let startupStatusFilters = false;
if (startupRendererSource) {
  const startupBox = { innerHTML: '' };
  const startupContext = vm.createContext({
    startupBox,
    document: { getElementById: () => startupBox },
    window: {
      _startupCache: [
        { Name: 'Enabled App', Command: 'enabled.exe', Enabled: true, CanToggle: true },
        { Name: 'Disabled App', Command: 'disabled.exe', Enabled: false, CanToggle: true }
      ]
    },
    escapeScheduledTaskHtml: value => String(value == null ? '' : value)
  });
  vm.runInContext(startupRendererSource[0] +
    "\nrenderStartupFiltered(startupBox, 'ativos', '');", startupContext);
  const activeItems = (startupBox.innerHTML.match(/class="item-row"/g) || []).length;
  const activeOnly = startupBox.innerHTML.includes('Enabled App') && !startupBox.innerHTML.includes('Disabled App');
  vm.runInContext("renderStartupFiltered(startupBox, 'desativados', '');", startupContext);
  const disabledItems = (startupBox.innerHTML.match(/class="item-row"/g) || []).length;
  startupStatusFilters = activeItems === 1 && activeOnly && disabledItems === 1 &&
    startupBox.innerHTML.includes('Disabled App');
}
const preload = fs.readFileSync('preload.js', 'utf8');
const stateManager = fs.readFileSync('state-manager.js', 'utf8');
function extractChannelList(source, setName) {
  const match = source.match(new RegExp('const ' + setName + ' = new Set\\(\\[([\\s\\S]*?)\\]\\);'));
  if (!match) return [];
  return [...match[1].matchAll(/'([^']+)'/g)].map(entry => entry[1]);
}
const preloadInvokeChannels = extractChannelList(preload, 'invokeChannels');
const preloadSendChannels = extractChannelList(preload, 'sendChannels');
const preloadEventChannels = extractChannelList(preload, 'eventChannels');
const mainHandleChannels = [...main.matchAll(/ipcMain\.handle\('([^']+)'/g)].map(entry => entry[1]);
const mainOnChannels = [...main.matchAll(/ipcMain\.on\('([^']+)'/g)].map(entry => entry[1]);
const mainEventChannels = [...main.matchAll(/sender\.send\('([^']+)'/g)].map(entry => entry[1]);
const rendererInvokeChannels = [...(app + stateManager).matchAll(/\.invoke\(\s*'([^']+)'/g)].map(entry => entry[1]);
const rendererSendChannels = [...(app + stateManager).matchAll(/\.send\(\s*'([^']+)'/g)].map(entry => entry[1]);

const checks = {
  windowsActionReview: app.includes('openWindowsActionReview'),
  confirmationLocked: app.includes('_criticalActionRunning'),
  cleanupAllowlist: main.includes('Pasta fora da lista segura de limpeza'),
  elevationStatus: main.includes('get-elevation-status'),
  scheduledTaskConfirmation: app.includes('reviewScheduledTaskChange') && app.includes('confirmScheduledTaskChange'),
  scheduledTaskPathValidation: main.includes('isValidScheduledTaskPath') && main.includes("'set-scheduled-task'"),
  correctionToolGroups: correctionCategories.every(category => app.includes("cat: '" + category + "'")) &&
    app.includes('Visão geral') && correctionToolCatalog,
  correctionCatalogLayout,
  realDnsQueries: app.includes('DNS_PROBE_COUNT = 5') && main.includes("resolver.resolve4('example.com'") &&
    !main.includes('TcpTestSucceeded') && dnsMedianCases,
  dnsChangesTargetReviewedAdapter: app.includes('interfaceIndex: info.interfaceIndex') &&
    main.includes("'set-network-dns'") && main.includes("'restore-network-dns'"),
  benchmarkMeasurements: average([10, 20, 30]) === 20 &&
    average([10, NaN, 30]) === 20 &&
    scoreFromDuration(25, 100000) === 4000 &&
    scoreFromDuration(0, 100000) === null &&
    variationPercent([100, 110, 120]) === 18.18 &&
    variationPercent([100]) === null,
  benchmarkProgressMonotonic: (() => {
    const progress = [];
    for (let round = 0; round < 3; round++) {
      for (let phase = 0; phase < 3; phase++) {
        progress.push(benchmarkPhaseProgress(round, phase, 3));
      }
    }
    return progress[0] > 40 && progress[progress.length - 1] === 100 &&
      progress.every((value, index) => index === 0 || value >= progress[index - 1]);
  })(),
  emojiFreeIconography: uiFiles.every(file =>
    !/\p{Extended_Pictographic}/u.test(fs.readFileSync(file, 'utf8'))) &&
    homeIcon.includes('<svg') &&
    index.indexOf('src="icons.js"') < index.indexOf('src="tela-inicio.js"') &&
    packageJson.build.files.includes('icons.js'),
  benchmarkGpuRounds: app.includes("getContext('webgl2'") &&
    main.includes('gpuRoundMs') && main.includes('roundCount'),
  startupStatusFilters: startupStatusFilters &&
    main.includes('StartupApproved\\Run') &&
    main.includes("'set-startup-app-enabled'"),
  singleMetricsAndSensorLifecycle: (main.match(/ipcMain\.handle\('get-metrics'/g) || []).length === 1 &&
    (main.match(/function startFastSensors\(/g) || []).length === 1 &&
    main.includes('stopFastSensors'),
  noDuplicateAppOverrides: (app.match(/async function updateAllMetricsNow\(/g) || []).length === 1 &&
    !app.includes('const _origGoPage') &&
    !app.includes('const _origUpdateMetrics') &&
    app.includes('input[data-action="setCompactMode"]') &&
    !app.includes('onchange*="compact-mode"'),
  tweaksCatalogIntegrity: (() => {
    const db = require('./tweaks-db').TweaksDB || [];
    const ids = new Set(db.map(t => t.id));
    const onCmds = new Set(db.map(t => t.onCmd.trim()));
    return db.length > 0 &&
      ids.size === db.length &&
      onCmds.size === db.length &&
      db.every(t => t.active === false && t.onCmd && t.offCmd);
  })(),
  secureBridgeRenderer: main.includes("preload: path.join(__dirname, 'preload.js')") &&
    main.includes('sandbox: true') &&
    main.includes('contextIsolation: true') &&
    main.includes('nodeIntegration: false') &&
    !app.includes("require('electron')") &&
    !stateManager.includes("require('electron')") &&
    !app.includes('ipcRenderer') &&
    !stateManager.includes('ipcRenderer'),
  preloadAllowlistSync: preloadInvokeChannels.length > 0 &&
    preloadInvokeChannels.every(channel => mainHandleChannels.includes(channel)) &&
    rendererInvokeChannels.every(channel => preloadInvokeChannels.includes(channel)) &&
    preloadSendChannels.every(channel => mainOnChannels.includes(channel)) &&
    rendererSendChannels.every(channel => preloadSendChannels.includes(channel)) &&
    mainEventChannels.every(channel => preloadEventChannels.includes(channel)),
  preloadPackaged: packageJson.build.files.includes('preload.js'),
  cspWithoutInlineScripts: index.includes("script-src 'self';") &&
    !index.includes("script-src 'self' 'unsafe-inline'") &&
    uiFiles.every(file => !/\son\w+\s*=\s*"/.test(fs.readFileSync(file, 'utf8'))),
  catalogDataModules: main.includes("require('./tweaks-db')") &&
    main.includes("require('./correcoes-db')") &&
    !main.includes("require('vm')") &&
    packageJson.build.files.includes('tweaks-db.js') &&
    packageJson.build.files.includes('correcoes-db.js') &&
    !fs.readFileSync('tela-otimizacao.js', 'utf8').includes('window.TweaksDB') &&
    !fs.readFileSync('tela-analise-correcoes.js', 'utf8').includes('window.CorrecoesDB'),
  mainProcessSplit: (() => {
    const handlers = [...main.matchAll(/ipcMain\.handle\('([^']+)'/g)].map(entry => entry[1]);
    return handlers.length === 54 && new Set(handlers).size === 54 && !mainCore.includes('ipcMain.handle(');
  })(),
  rendererSplit: (() => {
    const exported = new Set([...app.matchAll(/window\.FelipeApp\.(\w+) = \1;/g)].map(entry => entry[1]));
    const bootstrap = fs.readFileSync('app.js', 'utf8');
    const actions = new Set();
    for (const file of uiFiles) {
      for (const entry of fs.readFileSync(file, 'utf8').matchAll(/data-action="([^"]+)"/g)) actions.add(entry[1]);
    }
    return exported.size >= 150 && bootstrap.split('\n').length <= 15 && !bootstrap.includes('ipc.invoke') &&
      packageJson.build.files.includes('renderer-*.js') &&
      [...actions].every(action => action.includes('.') || exported.has(action));
  })()
};

console.log(JSON.stringify(checks, null, 2));
console.log('Total de padroes sensitive encontrados (informativo): ' + findings);
const failed = !Object.values(checks).every(Boolean);
process.exit(failed ? 1 : 0);
