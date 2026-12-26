// Tes Tahap 10: audit responsif & visual statis (tanpa layout engine).
// jsdom tidak menghitung tata letak, jadi yang diuji di sini adalah bahan yang
// menentukan tata letak: kelas terpakai punya aturan CSS, kontainer bisa digeser,
// target sentuh >=44px, teks panjang aman, breakpoint ada, dan tidak ada aset luar.
// Jalankan: NODE_PATH=%TEMP%\duahati-test\node_modules node test/responsive.cjs
const fs = require('fs'), path = require('path');
const { boot, stopServer } = require('./helpers.cjs');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
const failures = [];
const ok = (c, m) => { if (c) pass++; else { fail++; failures.push(m); console.log('FAIL', m); } };

const CSS_FILES = ['tokens', 'app', 'catalog', 'games'];
const cssOf = f => fs.readFileSync(path.join(ROOT, 'assets/css/' + f + '.css'), 'utf8');
const CSS = CSS_FILES.map(cssOf).join('\n');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const ALL_CSS = CSS + HTML;

// Kelas yang memang dibentuk dinamis ('paddle p' + p) atau penanda semantik.
const IZIN = new Set(['p', 'mono-cell', 'prop', 'hl', 'sel', 'hidden', 'on']);

function tokenKelas(src) {
  const out = new Set();
  const re = /ui\.el\(\s*'[a-z]+'\s*,\s*'([^']+)'/g;
  const re2 = /ui\.btn\(\s*[^,]+,\s*'([^']+)'/g;
  let m;
  while ((m = re.exec(src))) m[1].split(/\s+/).forEach(t => t && out.add(t));
  while ((m = re2.exec(src))) m[1].split(/\s+/).forEach(t => t && out.add(t));
  return out;
}

(async () => {
  let live = [];
  const track = async opts => { const t = await boot(opts); live.push(t); return t; };
  const done = () => { live.forEach(t => t.close()); live = []; };
  const run = async (name, fn) => {
    try { await fn(); } catch (e) { fail++; failures.push(name + ': ' + (e && e.message || e)); console.log('FAIL', name, '-', e && e.message); }
    done();
  };

  // --- 1. Setiap kelas yang dipakai renderer punya aturan CSS
  await run('kelas-css', async () => {
    const files = fs.readdirSync(path.join(ROOT, 'assets/games')).filter(f => f.endsWith('.js'))
      .map(f => ({ f, src: fs.readFileSync(path.join(ROOT, 'assets/games/' + f), 'utf8') }));
    files.push({ f: 'app.js', src: fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8') });
    let diperiksa = 0;
    files.forEach(({ f, src }) => {
      tokenKelas(src).forEach(t => {
        if (IZIN.has(t) || t.length < 2) return;
        diperiksa++;
        const ada = new RegExp('\\.' + t.replace(/-/g, '\\-') + '\\b').test(ALL_CSS);
        ok(ada, 'css: kelas .' + t + ' dipakai ' + f + ' tapi tidak punya aturan');
      });
    });
    ok(diperiksa >= 80, 'css: banyak kelas diperiksa (' + diperiksa + ')');
  });

  // --- 2. Kelas lapangan badminton lengkap (sempat hilang di Tahap 8)
  await run('kelas-court', async () => {
    ['.court', '.court-net', '.paddle', '.paddle.p1', '.shuttle',
      '.court-hud', '.court-pad', '.court-btn'].forEach(sel => {
      const re = sel.split('.').filter(Boolean).map(p => '\\.' + p.replace(/-/g, '\\-')).join('');
      ok(new RegExp(re).test(CSS), 'css: aturan ' + sel + ' ada');
    });
    ok(/\.court\s*\{[^}]*width:\s*min\(100%/.test(CSS), 'css: lapangan dibatasi lebar relatif');
    ok(/\.paddle\s*\{[^}]*background:\s*var\(--c-primary\)/.test(CSS), 'css: pemukul p0 memakai warna primer');
    ok(/\.shuttle\s*\{[^}]*position:\s*absolute/.test(CSS), 'css: kok diposisikan absolut di lapangan');
  });

  // --- 3. Meta viewport & tanpa gulir mendatar
  await run('viewport', async () => {
    ok(/<meta[^>]+name=["']viewport["'][^>]*width=device-width/i.test(HTML), 'viewport: meta device-width ada');
    ok(/initial-scale=1/.test(HTML), 'viewport: initial-scale=1');
    ok(/overflow-x:\s*hidden/.test(CSS), 'viewport: overflow-x hidden di akar');
    ok(!/body\s*\{[^}]*width:\s*100vw/.test(CSS), 'viewport: body tidak memakai 100vw');
    const vw = CSS.match(/[^-]width:\s*100vw/g) || [];
    ok(vw.length === 0, 'viewport: tidak ada width:100vw polos (' + vw.length + ')');
  });

  // --- 4. Kontainer yang wajar digeser memang bisa digeser
  await run('geser', async () => {
    ok(/\.hand\s*\{[^}]*overflow-x:\s*auto/.test(CSS), 'geser: .hand bisa digeser mendatar');
    ok(/\.board-scroll\s*\{[^}]*overflow:\s*auto/.test(CSS), 'geser: .board-scroll bisa digeser');
    ok(/\.filter-row\s*\{[^}]*overflow-x:\s*auto/.test(CSS), 'geser: baris filter bisa digeser');
  });

  // --- 5. Breakpoint untuk HP kecil dan layar lebar
  await run('breakpoint', async () => {
    const maxW = [...CSS.matchAll(/@media\s*\(max-width:\s*(\d+)px\)/g)].map(m => +m[1]);
    const minW = [...CSS.matchAll(/@media\s*\(min-width:\s*(\d+)px\)/g)].map(m => +m[1]);
    ok(maxW.length >= 2, 'breakpoint: minimal dua aturan max-width (' + maxW.join(',') + ')');
    ok(maxW.some(w => w <= 420), 'breakpoint: ada penyesuaian untuk HP <=420px');
    ok(minW.some(w => w >= 640), 'breakpoint: ada penyesuaian untuk layar >=640px');
    ok(Math.min.apply(null, minW) >= 480, 'breakpoint: tidak ada min-width aneh di bawah 480');
  });

  // --- 6. Target sentuh >= 44px
  await run('sentuh', async () => {
    ok(/--touch-min:\s*44px/.test(CSS), 'sentuh: token --touch-min 44px');
    ['.choice', '.court-btn'].forEach(sel => {
      const re = new RegExp(sel.replace('.', '\\.') + '\\s*\\{[^}]*min-height:\\s*(var\\(--touch-min\\)|44px)');
      ok(re.test(CSS), 'sentuh: ' + sel + ' setinggi --touch-min');
    });
    ok(/--ctl-h:\s*44px/.test(CSS), 'sentuh: token --ctl-h 44px');
    const btn = CSS.match(/\.btn\s*\{[^}]*\}/);
    ok(!!btn && /min-height:\s*var\(--ctl-h\)/.test(btn[0]), 'sentuh: .btn setinggi --ctl-h');
    ok(/\.iconbtn\s*\{\s*width:\s*44px;\s*height:\s*44px/.test(HTML), 'sentuh: .iconbtn 44x44 di CSS kritis');
    ok(/min-height:\s*44px/.test(HTML), 'sentuh: aturan 44px ada di CSS kritis halaman');
  });

  // --- 7. Teks panjang tidak menembus layar
  await run('teks-panjang', async () => {
    ok(/\.question\s*\{[^}]*overflow-wrap:\s*anywhere/.test(CSS), 'teks: .question aman untuk kata panjang');
    ok(/\.clue-word\s*\{[^}]*overflow-wrap:\s*anywhere/.test(CSS), 'teks: .clue-word aman untuk kata panjang');
    ok(/word-break:\s*break-word/.test(CSS), 'teks: label papan memakai word-break');
    ok(/min-width:\s*0/.test(CSS), 'teks: flex children memakai min-width:0');
  });

  // --- 8. Animasi bisa dimatikan
  await run('gerak', async () => {
    const blok = (CSS.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)/g) || []).length;
    ok(blok >= 3, 'gerak: minimal tiga blok prefers-reduced-motion (' + blok + ')');
    ok(/prefers-reduced-motion/.test(HTML), 'gerak: aturan reduced-motion juga ada di halaman');
  });

  // --- 9. Offline-first: tanpa aset atau font dari internet
  await run('offline', async () => {
    ok(!/url\(\s*['"]?https?:/i.test(CSS), 'offline: tidak ada gambar/font dari internet di CSS');
    ok(!/@import\s+url\(\s*['"]?https?:/i.test(CSS), 'offline: tidak ada @import dari internet');
    ok(!/<img\s/i.test(HTML), 'offline: tidak ada <img> di halaman');
    ok(!/<link[^>]+href=["']https?:/i.test(HTML), 'offline: tidak ada <link> ke internet');
    const scripts = [...HTML.matchAll(/<script[^>]+src=["']([^"']+)["']/g)].map(m => m[1]);
    ok(scripts.every(s => !/^https?:/i.test(s)), 'offline: semua <script> lokal');
    ok(scripts.length >= 40, 'offline: semua adapter dimuat (' + scripts.length + ' script)');
  });

  // --- 10. Halaman tetap hidup di enam lebar layar (jsdom: tanpa error render)
  await run('enam-lebar', async () => {
    const lebar = [320, 360, 390, 430, 768, 1280];
    for (const w of lebar) {
      const t = await track({
        beforeParse(win) {
          Object.defineProperty(win, 'innerWidth', { value: w, configurable: true });
          Object.defineProperty(win, 'innerHeight', { value: 640, configurable: true });
        },
      });
      ok(t.document.querySelectorAll('#games [data-game]').length === 31, 'lebar ' + w + ': katalog tetap 31 kartu');
      ok(t.document.querySelectorAll('#themes [data-theme]').length === 9, 'lebar ' + w + ': 9 tema tetap ada');
      ok(t.errors.length === 0, 'lebar ' + w + ': tanpa error JS (' + (t.errors[0] || '') + ')');
      t.$('p1').value = 'Ayu'; t.$('p2').value = 'Bima'; t.$('start').click();
      ok(t.document.querySelector('#games [data-game="court"]') === null, 'lebar ' + w + ': id tak dikenal tidak bikin kartu');
      t.document.querySelector('#games [data-game="badminton"]').click();
      ok(!!t.document.querySelector('.court'), 'lebar ' + w + ': lapangan badminton tetap tampil');
      ok(t.document.querySelectorAll('.court-pad button').length === 4, 'lebar ' + w + ': empat tombol pemukul');
      ok(t.document.querySelector('.shuttle') !== null, 'lebar ' + w + ': kok tampil');
      done();
    }
  });

  console.log('\nHASIL: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { console.log('GAGAL:'); failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
  stopServer();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
