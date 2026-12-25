// Helper tes: server statis lokal + boot halaman di jsdom.
// Jalankan tes dengan: NODE_PATH=<folder node_modules jsdom> node test/<file>.cjs
const http = require('http'), fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };

let server = null, baseUrl = null;

function startServer() {
  if (server) return Promise.resolve(baseUrl);
  server = http.createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
    if (p === '/') p = '/index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(buf);
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      baseUrl = 'http://127.0.0.1:' + server.address().port;
      resolve(baseUrl);
    });
  });
}

function stopServer() {
  return new Promise(resolve => {
    if (!server) return resolve();
    const s = server; server = null; baseUrl = null;
    if (s.closeAllConnections) s.closeAllConnections();
    s.close(() => resolve());
  });
}

function wrap(dom, base) {
  const w = dom.window, d = w.document;
  const $ = id => d.getElementById(id);
  const visible = el => {
    const node = typeof el === 'string' ? $(el) : el;
    return !!node && !node.closest('.hidden');
  };
  const buttons = () => [...d.querySelectorAll('button')].filter(b => !b.closest('.hidden'));
  const findBtn = (label, re) => {
    const b = buttons().find(x => re ? re.test(x.textContent.trim()) : x.textContent.trim() === label);
    if (!b) throw new Error('Tombol tidak ditemukan: ' + (label || re) + ' | tersedia: ' + buttons().map(x => x.textContent.trim()).join(' / '));
    return b;
  };
  const clickText = label => { const b = findBtn(label); b.click(); return b; };
  const clickRe = re => { const b = findBtn(null, re); b.click(); return b; };
  const q = () => $('gameBody')?.querySelector('.question')?.textContent || '';
  const choices = () => [...($('gameBody')?.querySelectorAll('.choices button') || [])];
  const toast = () => $('toast').textContent;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const app = () => w.DUA_APP;
  return {
    dom, window: w, document: d, $, visible, buttons, clickText, clickRe, q, choices, toast, sleep,
    app, baseUrl: base, errors: w.__errors || [],
    close: () => { try { dom.window.close(); } catch {} },
  };
}

async function boot(opts = {}) {
  const base = await startServer();
  const html = fs.readFileSync(path.join(ROOT, opts.file || 'index.html'), 'utf8');
  const url = base + '/' + (opts.hash || '');
  const dom = new JSDOM(html, {
    url, runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true,
    beforeParse(w) {
      // jsdom tidak menyediakan SubtleCrypto: tanpa ini jalur hash PIN tidak
      // pernah benar-benar diuji (semua percobaan jatuh ke cabang catch).
      try {
        if (!w.crypto.subtle) {
          Object.defineProperty(w.crypto, 'subtle', { value: require('crypto').webcrypto.subtle, configurable: true });
        }
      } catch (e) { /* biarkan apa adanya */ }
      if (opts.storage != null) w.localStorage.setItem('duahati', typeof opts.storage === 'string' ? opts.storage : JSON.stringify(opts.storage));
      if (typeof opts.beforeParse === 'function') opts.beforeParse(w);
    },
  });
  const w = dom.window;
  await new Promise((resolve, reject) => {
    if (w.document.readyState === 'complete') return resolve();
    const t = setTimeout(() => reject(new Error('Halaman tidak selesai dimuat (timeout)')), 8000);
    w.addEventListener('load', () => { clearTimeout(t); resolve(); });
  });
  return wrap(dom, base);
}

module.exports = { boot, startServer, stopServer, wrap, ROOT };
