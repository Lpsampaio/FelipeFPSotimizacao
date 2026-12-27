// ESLint (flat config) — foco em correção, não em estilo.
//
// O projeto mistura dois mundos:
//  - main.js/preload.js/benchmark-utils.js/test-safety-audit.js: CommonJS/Node
//  - renderer (app.js, icons.js, state-manager.js, tela-*.js): scripts clássicos
//    que compartilham globais via `window` (carregados em ordem no index.html).
//
// As regras abaixo pegam erros reais (no-undef, chaves duplicadas, imports/
// declarações duplicadas, código inalcançável) sem impor um estilo novo ao
// código existente. `no-unused-vars` começa como aviso (warn) para não virar
// ruído bloqueante enquanto o código legado não é refatorado em módulos;
// ao migrar para módulos, promova para "error".

const nodeGlobals = {
  require: 'readonly',
  module: 'readonly',
  exports: 'readonly',
  process: 'readonly',
  __dirname: 'readonly',
  __filename: 'readonly',
  console: 'readonly',
  Buffer: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
  clearInterval: 'readonly',
  setImmediate: 'readonly',
  clearImmediate: 'readonly',
  URL: 'readonly',
  TextEncoder: 'readonly',
  TextDecoder: 'readonly',
  fetch: 'readonly',
  global: 'readonly'
};

const browserGlobals = {
  window: 'readonly',
  document: 'readonly',
  navigator: 'readonly',
  location: 'readonly',
  history: 'readonly',
  console: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
  clearInterval: 'readonly',
  requestAnimationFrame: 'readonly',
  cancelAnimationFrame: 'readonly',
  alert: 'readonly',
  confirm: 'readonly',
  prompt: 'readonly',
  fetch: 'readonly',
  URL: 'readonly',
  Blob: 'readonly',
  File: 'readonly',
  FileReader: 'readonly',
  Image: 'readonly',
  Audio: 'readonly',
  URLSearchParams: 'readonly',
  FormData: 'readonly',
  Headers: 'readonly',
  Request: 'readonly',
  Response: 'readonly',
  localStorage: 'readonly',
  sessionStorage: 'readonly',
  crypto: 'readonly',
  performance: 'readonly',
  atob: 'readonly',
  btoa: 'readonly',
  getComputedStyle: 'readonly',
  matchMedia: 'readonly',
  devicePixelRatio: 'readonly',
  innerWidth: 'readonly',
  innerHeight: 'readonly',
  addEventListener: 'readonly',
  removeEventListener: 'readonly',
  dispatchEvent: 'readonly',
  Event: 'readonly',
  CustomEvent: 'readonly',
  KeyboardEvent: 'readonly',
  MouseEvent: 'readonly',
  MutationObserver: 'readonly',
  ResizeObserver: 'readonly',
  IntersectionObserver: 'readonly',
  HTMLElement: 'readonly',
  HTMLCanvasElement: 'readonly',
  HTMLInputElement: 'readonly',
  WebGLRenderingContext: 'readonly',
  speechSynthesis: 'readonly',
  SpeechSynthesisUtterance: 'readonly'
};

// Globais definidos em outros scripts do renderer (icons.js expõe iconSvg;
// as demais telas e o app.js o consomem como global).
const rendererSharedGlobals = {
  iconSvg: 'readonly'
};

// Funções chamadas por nome via data-action="nome" (delegação em app.js) são
// pontos de entrada reais, mas invisíveis à análise estática. Coletamos os
// nomes usados nos HTMLs para não acusá-los de "não usadas" — variáveis e
// parâmetros locais mortos continuam sendo avisados.
function collectDelegatedActions() {
  const fs = require('fs');
  const path = require('path');
  const names = new Set();
  const files = ['app.js', ...fs.readdirSync(__dirname).filter(file => /^tela-.*\.js$/.test(file))];
  for (const file of files) {
    const text = fs.readFileSync(path.join(__dirname, file), 'utf8');
    for (const match of text.matchAll(/data-action="([\w$]+(?:\.[\w$]+)*)"/g)) {
      names.add(match[1].split('.')[0]);
    }
    for (const match of text.matchAll(/action:\s*'([\w$]+)'/g)) {
      names.add(match[1]);
    }
  }
  return [...names];
}
const delegatedActions = collectDelegatedActions();
const delegatedVarsPattern = delegatedActions.length ? '^(' + delegatedActions.join('|') + ')$' : '^_$';

const correctnessRules = {
  'no-undef': 'error',
  'no-dupe-keys': 'error',
  'no-duplicate-case': 'error',
  'no-redeclare': 'error',
  'no-unreachable': 'error',
  'no-fallthrough': 'error',
  'no-empty': ['error', { allowEmptyCatch: true }],
  'no-unsafe-negation': 'error',
  'no-unexpected-multiline': 'error',
  'no-global-assign': 'error',
  'no-unused-vars': [
    'warn',
    { args: 'after-used', argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }
  ]
};

module.exports = [
  {
    ignores: ['node_modules/**', 'dist/**']
  },
  {
    files: ['main.js', 'preload.js', 'benchmark-utils.js', 'test-safety-audit.js', 'eslint.config.js', 'ipc-*.js', 'sensores.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: nodeGlobals
    },
    rules: correctnessRules
  },
  {
    files: ['app.js', 'icons.js', 'state-manager.js', 'tela-*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: { ...browserGlobals, ...rendererSharedGlobals }
    },
    rules: {
      ...correctnessRules,
      'no-unused-vars': [
        'warn',
        { args: 'after-used', argsIgnorePattern: '^_', varsIgnorePattern: delegatedVarsPattern, caughtErrors: 'none' }
      ]
    }
  },
  {
    // Módulos de dados em modo duplo (script no browser + CommonJS no Node)
    files: ['tweaks-db.js', 'correcoes-db.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: { window: 'readonly', module: 'readonly', exports: 'readonly' }
    },
    rules: correctnessRules
  },
  {
    // state-manager.js chama helpers declarados no app.js (mesmo mundo global)
    files: ['state-manager.js'],
    languageOptions: {
      globals: {
        setGlassOpacity: 'readonly',
        setNavPosition: 'readonly'
      }
    }
  }
];
