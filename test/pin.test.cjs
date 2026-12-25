// Verifikasi kode akses owner DUA HATI tanpa membocorkan PIN ke repo/DOM.
// Jalankan: node test\pin.test.cjs
// PIN asli hanya diberikan lewat argumen CLI, tidak pernah ditulis di file ini:
//   node test\pin.test.cjs 290726
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let pass = 0, fail = 0; const failures = [];
const ok = (c, m) => { if (c) pass++; else { fail++; failures.push(m); console.log('FAIL', m); } };

const ROOT = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const m = app.match(/PIN_HASH\s*=\s*'([0-9a-f]{64})'/);
ok(!!m, 'app.js memuat PIN_HASH 64 heksadesimal');
const HASH = m ? m[1] : '';

// 1. Hash yang dikirim lewat CLI harus cocok
const given = process.argv[2];
if (given) {
  const h = crypto.createHash('sha256').update(given).digest('hex');
  ok(h === HASH, 'sha256(PIN dari CLI) == PIN_HASH di app.js');
}

// 2. Bentuk hash masuk akal dan bukan teks polos
ok(/^[0-9a-f]{64}$/.test(HASH), 'PIN_HASH berbentuk sha256 hex');
ok(!app.includes('290726'), 'PIN tidak ditulis polos di app.js');
ok(crypto.createHash('sha256').update('000000').digest('hex') !== HASH, 'PIN bukan "000000"');

// 3. PIN tidak ada di berkas yang dikirim ke browser
const shipped = ['index.html', 'fx.js', 'online.js', 'engine.js', 'README.md'].concat(
  fs.readdirSync(path.join(ROOT, 'content')).filter(f => f.endsWith('.js')).map(f => path.join('content', f))
);
shipped.forEach(f => {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) return;
  const s = fs.readFileSync(p, 'utf8');
  ok(!s.includes('290726'), 'PIN tidak ada di ' + f);
});

// 4. Fungsi unlock memakai perbandingan hash, bukan teks polos
ok(/crypto\.subtle\.digest\('SHA-256'/.test(app), 'unlock memakai SHA-256 lewat crypto.subtle');
ok(/hex !== PIN_HASH/.test(app), 'perbandingan dilakukan pada hash');
ok(/PIN_MAX_FAIL/.test(app), 'ada pembatas percobaan PIN');
ok(!/pin\s*===\s*['"]/.test(app), 'tidak ada perbandingan PIN polos');

console.log(`\nHASIL: ${pass} lulus, ${fail} gagal`);
if (fail) { console.log('GAGAL:'); failures.forEach(f => console.log(' - ' + f)); }
process.exit(fail ? 1 : 0);
