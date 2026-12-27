// Smoke test do FelipeFPS contra o app Electron REAL (Windows), via Chrome
// DevTools Protocol (CDP). Usa apenas recursos globais do Node 22+
// (fetch e WebSocket) — nenhuma dependencia extra.
//
// Uso manual (Windows, na raiz do repo):
//   1) Suba o app expondo a porta de debug:
//        node_modules\electron\dist\electron.exe --remote-debugging-port=9222 --disable-gpu .
//   2) Em outro terminal:  node smoke-test.js
// No CI, .github/workflows/smoke-electron.yml automatiza os dois passos.

const CDP_LIST_URL = 'http://127.0.0.1:9222/json/list';

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitForPage(timeoutMs = 90000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(CDP_LIST_URL);
      if (response.ok) {
        const targets = await response.json();
        const page = targets.find(t => t.type === 'page' && /index\.html/.test(t.url || ''));
        if (page && page.webSocketDebuggerUrl) return page;
      }
    } catch {
      // CDP ainda nao esta no ar — tenta de novo.
    }
    await sleep(2000);
  }
  throw new Error('Pagina do app nao encontrada via CDP em ' + timeoutMs + 'ms');
}

class CdpClient {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    socket.addEventListener('message', event => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      const entry = message.id ? this.pending.get(message.id) : null;
      if (!entry) return;
      this.pending.delete(message.id);
      if (message.error) entry.reject(new Error(JSON.stringify(message.error)));
      else entry.resolve(message.result);
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression, timeoutMs = 30000) {
    const result = await Promise.race([
      this.send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true
      }),
      sleep(timeoutMs).then(() => {
        throw new Error('Timeout ao avaliar: ' + expression.slice(0, 60) + '...');
      })
    ]);
    if (result.exceptionDetails) {
      const detail = result.exceptionDetails.exception && result.exceptionDetails.exception.description;
      throw new Error(detail || 'Excecao ao avaliar a expressao');
    }
    return result.result ? result.result.value : undefined;
  }

  close() {
    try {
      this.socket.close();
    } catch {}
  }
}

const checks = [];

function record(name, pass, detail) {
  checks.push({ name, pass: Boolean(pass), detail });
  console.log((pass ? '[OK]    ' : '[FALHA] ') + name + (detail ? ' — ' + detail : ''));
  if (!pass) console.log('::error::Smoke test: ' + name + (detail ? ' — ' + detail : ''));
}

async function waitForAppReady(client, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const ready = await client.evaluate(
        'Boolean(window.FelipeApp && typeof window.FelipeApp.goPage === "function" && document.readyState === "complete")',
        10000
      );
      if (ready) return;
    } catch {}
    await sleep(1500);
  }
  throw new Error('Renderer nao ficou pronto (window.FelipeApp ausente) em ' + timeoutMs + 'ms');
}

async function main() {
  const page = await waitForPage();
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout ao conectar no WebSocket do CDP (15s)')), 15000);
    socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
    socket.addEventListener('error', error => { clearTimeout(timer); reject(error); }, { once: true });
  });
  const client = new CdpClient(socket);

  try {
    await client.send('Runtime.enable');
    await waitForAppReady(client);

    const basic = await client.evaluate(
      '({ title: document.title,' +
      ' felipeAppFunctions: Object.values(window.FelipeApp || {}).filter(f => typeof f === "function").length,' +
      ' tweaks: (window.TweaksDB || []).length,' +
      ' correcoes: (window.CorrecoesDB || []).length,' +
      ' dataActions: document.querySelectorAll("[data-action]").length })'
    );
    record('titulo da janela', basic.title === 'FelipeFPS', 'title="' + basic.title + '"');
    record('window.FelipeApp carregado (renderer-*.js)', basic.felipeAppFunctions >= 150, basic.felipeAppFunctions + ' funcoes exportadas');
    record('catalogo TweaksDB', basic.tweaks === 131, basic.tweaks + ' ajustes');
    record('catalogo CorrecoesDB', basic.correcoes === 56, basic.correcoes + ' correcoes');
    record('elementos com data-action na tela', basic.dataActions > 50, basic.dataActions + ' elementos');

    const state = await client.evaluate(
      "(async () => { const s = await window.felipeApi.invoke('get-app-state'); return { hasPreferences: !!(s && s.preferences), hasGames: !!(s && s.games) }; })()"
    );
    record('IPC get-app-state via preload', state.hasPreferences && state.hasGames, JSON.stringify(state));

    const elevation = await client.evaluate(
      "(async () => { const e = await window.felipeApi.invoke('get-elevation-status'); return { hasAdministrator: e && typeof e.administrator === 'boolean', username: (e && e.username) || null }; })()"
    );
    record('IPC get-elevation-status (PowerShell real)', elevation.hasAdministrator, 'administrator=' + elevation.hasAdministrator + ', username=' + elevation.username);

    const navigation = await client.evaluate(
      "(() => { try { window.FelipeApp.goPage('analise'); window.FelipeApp.goPage('inicio'); return { ok: true }; } catch (e) { return { ok: false, error: String((e && e.message) || e) }; } })()"
    );
    record('navegacao goPage(analise -> inicio)', navigation.ok, navigation.error || 'sem erro');

    const startupHtml = await client.evaluate(
      "(() => { window._startupCache = [{ Name: 'SmokeApp', Command: 'C:\\\\smoke.exe', Enabled: true, CanToggle: true, Location: '' }];" +
      " const box = document.getElementById('optSubContainer'); window.FelipeApp.renderStartupFiltered(box, 'todos', '');" +
      " const html = box.innerHTML; return { numeric: html.includes('data-arg0=\"0\"'), broken: html.includes('+ index +') }; })()"
    );
    record('startup: data-arg0 numerico (regressao de concatenacao)', startupHtml.numeric && !startupHtml.broken, JSON.stringify(startupHtml));

    const servicesHtml = await client.evaluate(
      "(() => { window._servicesCache = [{ Name: 'smokeSvc', DisplayName: 'Servico Smoke', Status: 'Running', StartType: 'Automatic' }];" +
      " const box = document.getElementById('optSubContainer'); window.FelipeApp.renderServicesFiltered(box, 'todos', '');" +
      " const html = box.innerHTML; return { numeric: html.includes('data-arg0=\"0\"'), broken: html.includes('+ sourceIndex +') }; })()"
    );
    record('servicos: data-arg0 numerico (regressao de concatenacao)', servicesHtml.numeric && !servicesHtml.broken, JSON.stringify(servicesHtml));
  } finally {
    client.close();
  }

  const failed = checks.filter(check => !check.pass);
  console.log('');
  console.log('Smoke test: ' + (checks.length - failed.length) + '/' + checks.length + ' verificacoes passaram.');
  process.exit(failed.length ? 1 : 0);
}

main().catch(error => {
  const detail = error && error.stack ? error.stack.split('\n').slice(0, 3).join(' | ') : String(error);
  console.error('[FALHA] Erro geral do smoke test:', detail);
  console.log('::error::Smoke erro geral: ' + detail);
  process.exit(1);
});
