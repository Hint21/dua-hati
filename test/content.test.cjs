// Validasi data tema & konten. Jalankan: node test/content.test.cjs
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const sandbox = {};
sandbox.window = sandbox;
vm.createContext(sandbox);
const load = rel => vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });

let pass = 0, fail = 0;
const failures = [];
function ok(cond, msg) { if (cond) pass++; else { fail++; failures.push(msg); } }

const THEME_IDS = ['mix', 'manis', 'kenalan', 'deep', 'kenangan', 'masadepan', 'lucu', 'romantis', 'harian'];
const CONTENT_IDS = THEME_IDS.slice(1);
const GAME_IDS = ['quiz', 'truth', 'rather', 'this', 'likely', 'memory', 'mission', 'spicy', 'story',
  'talk', 'ranking', 'taboo', 'q20', 'speed', 'wordchain', 'wordbattle', 'emoji', 'draw', 'photo',
  'escape', 'codewords', 'codebreaker', 'maze', 'slidepuzzle',
  'ladder', 'ludo', 'uno', 'chess', 'monopoly', 'four', 'badminton'];
const SIZES = { quiz: [8, 4], truth: [10, 5], rather: [8, 4], this: [8, 4], likely: [8, 4], mission: [8, 4], spicy: [6, 4], story: [10, 4] };

// 1. themes & games metadata
try { load('content/themes.js'); } catch (e) { ok(false, 'content/themes.js bisa dimuat: ' + e.message); }
const themes = sandbox.DUA_THEMES || [];
const games = sandbox.DUA_GAMES || {};
ok(themes.length === 9, 'DUA_THEMES berisi 9 tema (ada ' + themes.length + ')');
ok(themes.map(t => t.id).join(',') === THEME_IDS.join(','), 'urutan id tema benar: ' + themes.map(t => t.id).join(','));
ok(themes.every(t => t.name && t.emoji && t.desc), 'setiap tema punya name, emoji, desc');
ok(Object.keys(games).join(',') === GAME_IDS.join(','), 'DUA_GAMES berisi 31 game berurutan (ada ' + Object.keys(games).join(',') + ')');
ok(GAME_IDS.every(g => games[g] && games[g].title && games[g].emoji && games[g].desc), 'setiap game punya title, emoji, desc');
const NEW_IDS = ['talk', 'ranking', 'taboo', 'q20', 'speed', 'wordchain', 'wordbattle', 'emoji', 'draw', 'photo'];
try { load('assets/catalog-meta.js'); } catch (e) { ok(false, 'assets/catalog-meta.js bisa dimuat: ' + e.message); }
const META = (sandbox.DUA_CATALOG || {}).META || {};
ok(GAME_IDS.every(g => META[g]), 'catalog-meta punya entri untuk 31 game');
ok(NEW_IDS.every(g => META[g] && META[g].cat === 'kreatif'), '10 game baru berkategori kreatif di katalog');
ok(Object.keys(games).length === 31, 'katalog berisi 31 game (ada ' + Object.keys(games).length + ')');

// 2. content files per theme
let totalCards = 0;
const banned = /\b(suapi|telanjang|cium bibir)\b/i;
const physical = /\b(peluk|cium|kecup|pijat|gandeng|tatang|dansa|suapi)\b/i;
const remoteOk = /\b(bila|jika|kalau|atau|kirim|voice|chat|video|jauh)\b/i;
for (const id of CONTENT_IDS) {
  try { load('content/' + id + '.js'); } catch (e) { ok(false, `content/${id}.js bisa dimuat: ${e.message}`); continue; }
  const c = (sandbox.DUA_CONTENT || {})[id];
  ok(!!c, `DUA_CONTENT.${id} ada`);
  if (!c) continue;
  // memory emojis
  ok(Array.isArray(c.mem) && c.mem.length === 8 && new Set(c.mem).size === 8 && c.mem.every(x => typeof x === 'string' && x.length > 0), `${id}.mem: 8 emoji unik`);
  for (const g of Object.keys(SIZES)) {
    const [rLen, bLen] = SIZES[g];
    for (const [lv, need] of [['r', rLen], ['b', bLen]]) {
      const pool = c[g] && c[g][lv];
      const tag = `${id}.${g}.${lv}`;
      if (!Array.isArray(pool)) { ok(false, `${tag} bukan array`); continue; }
      ok(pool.length === need, `${tag}: ${need} kartu (ada ${pool.length})`);
      totalCards += pool.length;
      ok(pool.every(x => typeof x === 'string' && x.trim().length >= 6 && x.trim().length <= 140), `${tag}: semua kartu string 6..140 huruf`);
      ok(new Set(pool).size === pool.length, `${tag}: tidak ada duplikat`);
      ok(pool.every(x => !x.includes('|') && !x.includes('\n')), `${tag}: tanpa karakter | atau baris baru`);
      ok(pool.every(x => !banned.test(x)), `${tag}: tanpa kata terlarang`);
      if (g === 'truth') {
        ok(pool.every(x => /^[JT]:\S|\s/.test(x) || /^[JT]: / .test(x) || /^[JT]:.+/.test(x)), `${tag}: diawali J: atau T:`);
        ok(pool.every(x => /^[JT]:.+/.test(x) && x.length > 4), `${tag}: ada isi setelah prefix`);
        ok(pool.filter(x => x.startsWith('J:')).length >= 2 && pool.filter(x => x.startsWith('T:')).length >= 2, `${tag}: minimal 2 J dan 2 T`);
      }
      if (g === 'rather' || g === 'this') {
        ok(pool.every(x => x.split('/').length === 2 && x.split('/').every(s => s.trim().length >= 2)), `${tag}: format "Pilihan A/Pilihan B"`);
      }
      if (g === 'mission' || g === 'spicy') {
        const bad = pool.filter(x => physical.test(x) && !remoteOk.test(x));
        ok(bad.length === 0, `${tag}: kartu fisik punya alternatif jarak jauh (${bad.join(' || ')})`);
      }
    }
  }
}
ok(totalCards === 792, `total kartu = 792 (ada ${totalCards})`);
ok((sandbox.DUA_CONTENT || {}).mix === undefined, 'mix tidak punya konten sendiri (dibangun engine dari semua tema)');

console.log(`\nHASIL: ${pass} lulus, ${fail} gagal`);
if (fail) { console.log('GAGAL:'); failures.slice(0, 40).forEach(f => console.log(' - ' + f)); }
process.exit(fail ? 1 : 0);
