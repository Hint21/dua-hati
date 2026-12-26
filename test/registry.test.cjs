// Tes Tahap 4: registry modular + adapter engine untuk sembilan game kartu + sepuluh game kreatif.
// Jalankan: NODE_PATH=<node_modules jsdom> node test/registry.test.cjs
const { boot, stopServer } = require('./helpers.cjs');
let pass = 0, fail = 0;
const failures = [];
const ok = (c, m) => { if (c) { pass++; } else { fail++; failures.push(m); console.log('FAIL', m); } };
const setProfile = (t, n1, n2) => { t.$('p1').value = n1; t.$('p2').value = n2; t.$('start').click(); };
const GAMES = ['truth', 'rather', 'quiz', 'this', 'likely', 'memory', 'story', 'mission', 'spicy',
  'talk', 'ranking', 'taboo', 'q20', 'speed', 'wordchain', 'wordbattle', 'emoji', 'draw', 'photo',
  'escape', 'codewords', 'codebreaker', 'maze', 'slidepuzzle',
  'ladder', 'ludo', 'uno', 'chess', 'monopoly', 'four', 'badminton'];
const KIND = { truth: 'choices', rather: 'choices', quiz: 'quiz', this: 'choices', likely: 'choices', memory: 'memory', story: 'choices', mission: 'choices', spicy: 'choices',
  talk: 'choices', ranking: 'choices', taboo: 'choices', q20: 'typing', speed: 'typing', wordchain: 'typing', wordbattle: 'typing', emoji: 'choices', draw: 'board', photo: 'hunt',
  escape: 'choices', codewords: 'choices', codebreaker: 'choices', maze: 'move', slidepuzzle: 'slide',
  ladder: 'board', ludo: 'board', uno: 'board', chess: 'board', monopoly: 'board', four: 'board',
  badminton: 'arcade' };

(async () => {
  let live = [];
  const track = async opts => { const t = await boot(opts); live.push(t); return t; };
  const done = () => { live.forEach(t => t.close()); live = []; };
  const run = async (name, fn) => {
    try { await fn(); } catch (e) { fail++; failures.push(name + ': ' + (e && e.message || e)); console.log('FAIL', name, '-', e && e.message); }
    done();
  };

  // --- 1. Registry terisi lengkap, id cocok dengan katalog
  await run('registry-isi', async () => {
    const t = await track();
    const R = t.window.DUA_REGISTRY;
    ok(!!R, 'registry: DUA_REGISTRY tersedia');
    ok(R.size() === 31, 'registry: 31 adapter terdaftar, dapat ' + R.size());
    const ids = R.list().map(a => a.id).sort().join(',');
    ok(ids === GAMES.slice().sort().join(','), 'registry: id adapter = 31 game: ' + ids);
    const cards = [...t.document.querySelectorAll('#games [data-game]')].map(b => b.getAttribute('data-game')).sort().join(',');
    ok(ids === cards, 'registry: setiap kartu katalog punya adapter');
    ok(R.has('truth') && !R.has('nope'), 'registry: has() benar');
    ok(R.get('nope') === null, 'registry: get() id tak dikenal = null');
  });

  // --- 2. Kontrak adapter: kind, how lengkap
  await run('kontrak', async () => {
    const t = await track();
    const R = t.window.DUA_REGISTRY;
    GAMES.forEach(id => {
      const ad = R.get(id);
      ok(!!ad, 'kontrak: adapter ' + id + ' ada');
      ok(ad.kind === KIND[id], 'kontrak: ' + id + ' kind=' + KIND[id] + ' (dapat ' + ad.kind + ')');
      ok(ad.version >= 1, 'kontrak: ' + id + ' punya versi');
      ok(!!ad.how, 'kontrak: ' + id + ' punya how');
      ok(Array.isArray(ad.how.steps) && ad.how.steps.length >= 3, 'kontrak: ' + id + ' >= 3 langkah cara main');
      ok(!!ad.how.alat && !!ad.how.menang && !!ad.how.tips, 'kontrak: ' + id + ' alat/menang/tips terisi');
      ok(ad.how.steps.every(s => typeof s === 'string' && s.length > 10), 'kontrak: ' + id + ' langkah berupa teks nyata');
    });
  });

  // --- 3. Register ganda tidak menduplikasi urutan
  await run('register-ganda', async () => {
    const t = await track();
    const R = t.window.DUA_REGISTRY;
    const before = R.size();
    R.register({ id: 'truth', kind: 'choices', version: 9 });
    ok(R.size() === before, 'registry: register ganda tidak menambah entri');
    ok(R.get('truth').version === 9, 'registry: definisi terakhir menang');
    ok(R.register(null) === false && R.register({ kind: 'choices' }) === false, 'registry: definisi tak sah ditolak');
  });

  // --- 4. Instruksi diambil dari adapter, bukan teks kategori
  await run('how-dari-adapter', async () => {
    const t = await track();
    const SD = t.window.DUA_STEPS;
    const truth = SD.get('truth');
    ok(/Jujur atau Tantangan/.test(truth.steps[0]), 'instruksi: truth pakai teks adapter');
    ok(SD.has('truth') === true, 'instruksi: has(truth) = true');
    const mem = SD.get('memory');
    ok(/Pasangan terbanyak/.test(mem.menang), 'instruksi: memory pakai menang dari adapter');
    const spicy = SD.get('spicy');
    ok(/batas/i.test(spicy.tips), 'instruksi: spicy pakai tips dari adapter');
    // game baru tanpa adapter tetap dapat cadangan kategori
    const uno = SD.get('uno');
    ok(Array.isArray(uno.steps) && uno.steps.length >= 3, 'instruksi: uno punya langkah dari adapter');
    ok(SD.has('uno') === true, 'instruksi: has(uno) = true (adapter terdaftar)');
    const asing = SD.get('game-yang-tidak-ada');
    ok(Array.isArray(asing.steps) && asing.steps.length >= 3, 'instruksi: id asing tetap dapat cadangan kategori');
    ok(SD.has('game-yang-tidak-ada') === false, 'instruksi: has() palsu untuk id asing');
  });

  // --- 5. Semua 9 game dirender lewat registry di DOM nyata
  await run('render-9-game', async () => {
    for (const id of GAMES) {
      const t = await track();
      setProfile(t, 'Ayu', 'Bima');
      t.document.querySelector('#games [data-game="' + id + '"]').click();
      const body = t.$('gameBody');
      ok(t.app().local.s.game === id, 'render: ' + id + ' start');
      if (id === 'quiz') {
        ok(/Berikan perangkat/.test(t.q()), 'render: quiz mulai dengan serah perangkat');
        t.clickText('Saya Ayu');
        ok(!!body.querySelector('input.answer[type=password]'), 'render: quiz pakai input rahasia adapter');
      } else if (id === 'memory') {
        ok(body.querySelectorAll('.memgrid .mem').length >= 8, 'render: memory pakai papan kartu adapter');
      } else if (KIND[id] === 'move') {
        ok(!!body.querySelector('.question'), 'render: ' + id + ' ada .question');
        ok(body.querySelectorAll('.maze-grid .maze-cell').length >= 9, 'render: ' + id + ' papan labirin tampil');
        ok(body.querySelectorAll('.maze-pad button').length === 4, 'render: ' + id + ' punya 4 tombol arah');
      } else if (KIND[id] === 'board') {
        ok(!!body.querySelector('.question'), 'render: ' + id + ' ada .question');
        const papan = body.querySelectorAll('.choices button').length + body.querySelectorAll('.chess-sq').length +
          body.querySelectorAll('.four-drop').length + body.querySelectorAll('.hand .uno-card').length +
          body.querySelectorAll('.board .cell').length;
        ok(papan >= 1, 'render: ' + id + ' papan/tombol tampil (' + papan + ')');
      } else if (KIND[id] === 'slide') {
        ok(!!body.querySelector('.question'), 'render: ' + id + ' ada .question');
        ok(body.querySelectorAll('.slide-grid .slide-cell').length >= 9, 'render: ' + id + ' papan geser tampil');
      } else {
        ok(!!body.querySelector('.question'), 'render: ' + id + ' ada .question');
        ok(body.querySelectorAll('.choices button').length >= 1, 'render: ' + id + ' punya tombol pilihan');
      }
      ok(t.document.querySelectorAll('#gameBody img').length === 0, 'render: ' + id + ' tanpa tag img');
      done();
    }
  });

  // --- 6. Adapter boleh override render penuh
  await run('render-kustom', async () => {
    const t = await track();
    const R = t.window.DUA_REGISTRY;
    const calls = [];
    const ui = {
      question: txt => calls.push('q:' + txt),
      note: () => calls.push('note'),
      generic: () => calls.push('generic'),
      memoryGrid: () => calls.push('memoryGrid'),
      secretInput: () => calls.push('secretInput')
    };
    R.register({ id: 'zz', kind: 'choices', render: (u, v) => u.question('AKU ADAPTER') });
    R.render(ui, { game: 'zz', kind: 'choices' }, {});
    ok(calls.join('|') === 'q:AKU ADAPTER', 'override: render kustom dipanggil, bukan bawaan (' + calls.join(',') + ')');
    calls.length = 0;
    R.render(ui, { game: 'truth', kind: 'choices' }, {});
    ok(calls.join('|') === 'generic', 'override: adapter tanpa render jatuh ke renderer umum');
    calls.length = 0;
    R.render(ui, { game: 'memory', kind: 'memory' }, {});
    ok(calls.join('|') === 'memoryGrid', 'override: view.kind=memory -> papan kartu');
    calls.length = 0;
    R.render(ui, { game: 'quiz', kind: 'input' }, {});
    ok(calls.join('|') === 'secretInput', 'override: view.kind=input -> input rahasia');
    calls.length = 0;
    R.render(ui, { game: 'tidak-ada', kind: 'choices' }, {});
    ok(calls.join('|') === 'generic', 'override: game tanpa adapter tetap tampil');
    // view.kind menang atas deklarasi adapter (fase selesai memory)
    calls.length = 0;
    R.render(ui, { game: 'memory', kind: 'waiting', prompt: 'Seri 4-4' }, {});
    ok(calls.join('|') === 'generic', 'override: fase akhir memory tetap tampil sebagai layar hasil');
  });

  // --- 7. Sheet detail membaca instruksi dari registry
  await run('detail-registry', async () => {
    const t = await track();
    setProfile(t, 'Ayu', 'Bima');
    t.document.querySelector('#games [data-info="memory"]').click();
    const steps = [...t.document.querySelectorAll('#gdSteps li')].map(li => li.textContent);
    ok(steps.length >= 3, 'detail: langkah memory tampil');
    ok(/dua kartu per giliran/.test(steps.join(' ')), 'detail: langkah berasal dari adapter memory');
    ok(/Pasangan terbanyak/.test(t.$('gdTip').textContent + ' ' + t.document.querySelector('#gameDetail').textContent), 'detail: cara menang dari adapter');
    t.$('gdClose').click();
  });

  done();
  await stopServer();
  console.log('\nHASIL: ' + pass + ' lulus, ' + fail + ' gagal');
  if (fail) { console.log('GAGAL:'); failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
})();
