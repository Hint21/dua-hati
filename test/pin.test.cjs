// Verifikasi kode akses owner DUA HATI tanpa membocorkan PIN ke repo/DOM.
// Jalankan: node test\pin.test.cjs            (PIN diambil dari test/owner-pin.cjs)
//           node test\pin.test.cjs <angka>    (PIN dari CLI, untuk mengecek PIN lain)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { PIN } = require('./owner-pin.cjs');

let pass = 0, fail = 0; const failures = [];
const ok = (c, m) => { if (c) pass++; else { fail++; failures.push(m); console.log('FAIL', m); } };

const ROOT = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const m = app.match(/PIN_HASH\s*=\s*'([0-9a-f]{64})'/);
ok(!!m, 'app.js memuat PIN_HASH 64 heksadesimal');
const HASH = m ? m[1] : '';

// 1. PIN yang dipakai tes harus benar-benar PIN pemilik (sha256 == PIN_HASH di app.js).
//    Ini yang menjaga: kalau deret di owner-pin.cjs salah, suite ini gagal keras.
const given = process.argv[2] || PIN;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
ok(sha(given) === HASH, 'sha256(PIN dari CLI/owner-pin) == PIN_HASH di app.js');
ok(/^\d{6,}$/.test(given), 'PIN berupa angka (minimal 6 digit)');

// 2. Bentuk hash masuk akal dan bukan teks polos
ok(/^[0-9a-f]{64}$/.test(HASH), 'PIN_HASH berbentuk sha256 hex');
ok(!app.includes(given), 'PIN tidak ditulis polos di app.js');
ok(sha('000000') !== HASH, 'PIN bukan "000000"');

// 3. PIN tidak boleh ada di berkas mana pun yang ikut repo (termasuk test/ dan docs/).
//    Dipindai rekursif: yang dicari deret angka PIN aslinya, bukan hash.
const SKIP = new Set(['.git', 'node_modules', '.opencrabs', '.superpowers']);
const TEKS = new Set(['.js', '.cjs', '.mjs', '.json', '.html', '.css', '.md', '.txt', '.yml', '.yaml', '.toml', '.svg']);
let dipindai = 0;
(function walk(dir) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
    if (SKIP.has(e.name)) return;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    if (!TEKS.has(path.extname(e.name).toLowerCase())) return;
    if (fs.statSync(p).size > 4 * 1024 * 1024) return;
    const isi = fs.readFileSync(p, 'utf8');
    const rel = path.relative(ROOT, p).replace(/\\/g, '/');
    dipindai++;
    ok(!isi.includes(given), 'PIN tidak ada di ' + rel);
  });
})(ROOT);
ok(dipindai > 40, 'pemindaian PIN menjangkau berkas repo (' + dipindai + ' berkas)');

// 4. Fungsi unlock memakai perbandingan hash, bukan teks polos
ok(/crypto\.subtle\.digest\('SHA-256'/.test(app), 'unlock memakai SHA-256 lewat crypto.subtle');
ok(/hex !== PIN_HASH/.test(app), 'perbandingan dilakukan pada hash');
ok(/PIN_MAX_FAIL/.test(app), 'ada pembatas percobaan PIN');
ok(!/pin\s*===\s*['"]/.test(app), 'tidak ada perbandingan PIN polos');

console.log(`\nHASIL: ${pass} lulus, ${fail} gagal`);
if (fail) { console.log('GAGAL:'); failures.forEach(f => console.log(' - ' + f)); }
process.exit(fail ? 1 : 0);
