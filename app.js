(function (W, D) {
  'use strict';
  const $ = id => D.getElementById(id);
  const E = W.DuaEngine;
  const THEMES = W.DUA_THEMES || [];
  const GAMES = W.DUA_GAMES || {};
  const PIN_HASH = '3935a4a71298cb867de6e1785cf837319a7b2ab791cca82daf93af81637a8c2b';

  // ---------- penyimpanan lokal ----------
  const S = { names: ['Pemain 1', 'Pemain 2'], scores: [0, 0], rounds: 0, hist: [], anniv: '', lvl: 'ringan', theme: 'mix', myname: '' };
  try {
    const raw = JSON.parse(W.localStorage.getItem('duahati') || '{}');
    if (raw && typeof raw === 'object') Object.assign(S, raw);
  } catch (e) { /* data rusak: pakai bawaan */ }
  if (!Array.isArray(S.names) || S.names.length !== 2) S.names = ['Pemain 1', 'Pemain 2'];
  S.names = [0, 1].map(p => String(S.names[p] == null ? '' : S.names[p]).slice(0, 18) || 'Pemain ' + (p + 1));
  if (!Array.isArray(S.scores) || S.scores.length !== 2) S.scores = [0, 0];
  S.scores = [0, 1].map(p => (typeof S.scores[p] === 'number' && isFinite(S.scores[p])) ? S.scores[p] : 0);
  S.rounds = (typeof S.rounds === 'number' && isFinite(S.rounds)) ? S.rounds : 0;
  S.hist = Array.isArray(S.hist) ? S.hist.slice(0, 10).map(String) : [];
  S.anniv = typeof S.anniv === 'string' ? S.anniv : '';
  S.lvl = S.lvl === 'berani' ? 'berani' : 'ringan';
  S.theme = THEMES.some(t => t.id === S.theme) ? S.theme : 'mix';
  S.myname = typeof S.myname === 'string' ? S.myname : '';

  function save() {
    try { W.localStorage.setItem('duahati', JSON.stringify(S)); }
    catch (e) { toast('Penyimpanan penuh atau diblokir'); }
  }

  let toastTimer = null;
  function toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // ---------- sesi lokal ----------
  let mode = 'local';
  let handoff = null; // pemain yang sudah menekan "Saya ..." untuk langkah saat ini

  const local = E.createSession({
    mode: 'local', names: S.names.slice(), scores: S.scores.slice(), rounds: S.rounds, hist: S.hist.slice(), theme: S.theme, lvl: S.lvl,
    onChange() {
      handoff = null;
      syncFromLocal();
      renderAll();
    },
  });

  function syncFromLocal() {
    const s = local.s;
    S.names = s.names.slice();
    S.scores = s.scores.slice();
    S.rounds = s.rounds;
    S.hist = s.hist.slice();
    S.theme = s.theme;
    S.lvl = s.lvl;
    save();
  }

  // ---------- render beranda ----------
  function buildHome() {
    const themesEl = $('themes');
    themesEl.textContent = '';
    THEMES.forEach(t => {
      const b = D.createElement('button');
      b.type = 'button'; b.className = 'chipbtn'; b.dataset.theme = t.id;
      b.textContent = t.emoji + ' ' + t.name;
      b.setAttribute('aria-pressed', 'false');
      themesEl.appendChild(b);
    });
    const gamesEl = $('games');
    gamesEl.textContent = '';
    Object.keys(GAMES).forEach(key => {
      const g = GAMES[key];
      const b = D.createElement('button');
      b.type = 'button'; b.className = 'game'; b.dataset.game = key;
      const em = D.createElement('span'); em.className = 'emoji'; em.textContent = g.emoji;
      const title = D.createElement('b'); title.textContent = g.title;
      const desc = D.createElement('small'); desc.textContent = g.desc;
      b.appendChild(em); b.appendChild(title); b.appendChild(desc);
      gamesEl.appendChild(b);
    });
  }

  function turnLabelText(s) {
    let days = -1;
    if (S.anniv) {
      const t = new Date(S.anniv + 'T00:00:00');
      if (!isNaN(t.getTime())) {
        const n = new Date();
        n.setHours(0, 0, 0, 0);
        days = Math.round((n - t) / 864e5);
      }
    }
    const lvl = 1 + Math.floor((s.scores[0] + s.scores[1]) / 25);
    return (days >= 0 ? days + ' hari bersama · ' : '') + 'Level ' + lvl;
  }

  function renderHome() {
    const s = local.s;
    [...$('themes').children].forEach(b => {
      const on = b.dataset.theme === s.theme;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const th = THEMES.find(t => t.id === s.theme) || THEMES[0];
    if (th) { $('themeName').textContent = th.emoji + ' ' + th.name; $('themeDesc').textContent = th.desc; }
    [...$('levels').querySelectorAll('[data-lvl]')].forEach(b => {
      const on = b.dataset.lvl === s.lvl;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    [0, 1].forEach(p => {
      $('score' + (p + 1)).textContent = s.scores[p];
      $('name' + (p + 1) + 'stat').textContent = s.names[p] + ' · poin';
    });
    $('rounds').textContent = s.rounds;
    $('turnLabel').textContent = turnLabelText(s);
    const hist = $('hist');
    hist.textContent = '';
    if (!s.hist.length) hist.textContent = 'Belum ada permainan selesai.';
    else s.hist.forEach(h => { const div = D.createElement('div'); div.textContent = h; hist.appendChild(div); });
    const op = $('ownerPlayer');
    [...op.options].forEach((o, p) => { o.textContent = s.names[p]; });
  }

  // ---------- render permainan ----------
  function renderChrome(v) {
    $('gameTag').textContent = (v.emoji ? v.emoji + ' ' : '') + (v.gameTitle || 'GAME');
    $('gameTitle').textContent = v.gameTitle || 'Permainan';
    $('gameDesc').textContent = v.desc || '';
    $('turnTag').textContent = v.turnTag || '';
    $('progress').textContent = v.progress || '';
  }

  function renderView(v, ctx) {
    renderChrome(v);
    const body = $('gameBody');
    body.textContent = '';
    const addQ = text => {
      if (!text) return;
      const q = D.createElement('div'); q.className = 'question'; q.textContent = text; body.appendChild(q);
    };
    const addNote = text => {
      if (!text) return;
      const n = D.createElement('div'); n.className = 'note'; n.style.marginTop = '12px'; n.textContent = text; body.appendChild(n);
    };

    if (v.kind === 'waiting') {
      if (v.prompt) addQ(v.prompt);
      if (v.wait && v.wait !== v.prompt) addNote(v.wait);
      return;
    }

    if (v.kind === 'memory') {
      const grid = D.createElement('div'); grid.className = 'memgrid';
      (v.memory || []).forEach((c, idx) => {
        const b = D.createElement('button');
        b.type = 'button';
        b.className = 'mem' + (c.state ? ' open' : '');
        b.textContent = c.label;
        b.setAttribute('aria-label', c.state ? 'Kartu terbuka ' + c.label : 'Kartu tertutup');
        if (v.canFlip && c.state === 0) b.addEventListener('click', () => ctx.act('flip', idx));
        else b.setAttribute('aria-disabled', 'true');
        grid.appendChild(b);
      });
      body.appendChild(grid);
      if (v.wait) addNote(v.wait);
      return;
    }

    if (v.kind === 'input') {
      addQ(v.prompt);
      const inp = D.createElement('input');
      inp.type = 'password'; inp.className = 'answer'; inp.maxLength = 120;
      inp.placeholder = 'Jawaban rahasia'; inp.autocomplete = 'off';
      inp.setAttribute('aria-label', 'Jawaban rahasia');
      body.appendChild(inp);
      const wrap = D.createElement('div'); wrap.className = 'choices';
      let sent = false;
      const send = () => {
        const text = inp.value.trim();
        if (!text) { toast('Isi jawaban dulu'); inp.focus(); return; }
        if (sent) return;
        sent = true;
        const r = ctx.act('answer', text);
        if (r && r.ok === false) { sent = false; toast('Jawaban belum bisa dikunci'); }
      };
      (v.choices || []).forEach(c => {
        const b = D.createElement('button'); b.type = 'button'; b.className = 'choice'; b.textContent = c.label;
        b.addEventListener('click', () => { if (c.action === 'answer') send(); else ctx.act(c.action, c.value); });
        wrap.appendChild(b);
      });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
      body.appendChild(wrap);
      inp.focus();
      return;
    }

    // choices / text
    addQ(v.prompt);
    if (v.choices && v.choices.length) {
      const wrap = D.createElement('div'); wrap.className = 'choices';
      v.choices.forEach(c => {
        const b = D.createElement('button'); b.type = 'button'; b.className = 'choice'; b.textContent = c.label;
        b.addEventListener('click', () => ctx.act(c.action, c.value));
        wrap.appendChild(b);
      });
      body.appendChild(wrap);
    }
    if (v.wait) addNote(v.wait);
  }

  function renderHandoff(p) {
    const v = local.viewFor(p);
    renderChrome(v);
    const body = $('gameBody');
    body.textContent = '';
    const name = local.s.names[p];
    const q = D.createElement('div'); q.className = 'question'; q.textContent = 'Berikan perangkat ke ' + name;
    body.appendChild(q);
    const wrap = D.createElement('div'); wrap.className = 'choices';
    const b = D.createElement('button'); b.type = 'button'; b.className = 'choice'; b.textContent = 'Saya ' + name;
    b.addEventListener('click', () => { handoff = p; renderLocal(); });
    wrap.appendChild(b);
    body.appendChild(wrap);
  }

  function localTarget() {
    const s = local.s, ph = s.phase;
    if (ph === 'quizAnswer') return { p: s.turn, hand: true };
    if (ph === 'quizGuess') return { p: 1 - s.turn, hand: true };
    if (ph === 'quizReveal') return { p: 1 - s.turn, hand: false };
    if (ph === 'pick') {
      if (s.picks[0] === null && s.picks[1] === null) return { p: s.turn, hand: true };
      if (s.picks[0] === null) return { p: 0, hand: true };
      if (s.picks[1] === null) return { p: 1, hand: true };
      return { p: 0, hand: false };
    }
    if (ph === 'prompt' || ph === 'mem') return { p: s.turn, hand: false };
    return { p: 0, hand: false };
  }

  function renderLocal() {
    const t = localTarget();
    if (t.hand && handoff !== t.p) { renderHandoff(t.p); return; }
    const v = local.viewFor(t.p);
    renderView(v, { act: (action, value) => local.act(t.p, action, value) });
  }

  function renderAll() {
    if (mode === 'online') { renderOnline(); return; }
    renderHome();
    if (local.s.phase === 'menu') {
      $('home').classList.remove('hidden');
      $('play').classList.add('hidden');
    } else {
      $('home').classList.add('hidden');
      $('play').classList.remove('hidden');
      renderLocal();
    }
  }

  // ---------- pemilih mode, tema, level, game ----------
  function setMode(next) {
    mode = next === 'online' ? 'online' : 'local';
    [...D.querySelectorAll('[data-mode]')].forEach(b => {
      const on = b.dataset.mode === mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('localSetup').classList.toggle('hidden', mode !== 'local');
    $('onlineSetup').classList.toggle('hidden', mode !== 'online');
    renderAll();
  }
  [...D.querySelectorAll('[data-mode]')].forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

  $('themes').addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-theme]');
    if (!b) return;
    if (mode === 'online') { if (onlineApi && onlineApi.theme) onlineApi.theme(b.dataset.theme); return; }
    local.act(0, 'theme', b.dataset.theme);
  });
  $('levels').addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-lvl]');
    if (!b) return;
    if (mode === 'online') { if (onlineApi && onlineApi.level) onlineApi.level(b.dataset.lvl); return; }
    local.act(0, 'level', b.dataset.lvl);
  });
  $('games').addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-game]');
    if (!b) return;
    if (mode === 'online') { if (onlineApi && onlineApi.game) onlineApi.game(b.dataset.game); return; }
    const r = local.act(0, 'start', b.dataset.game);
    if (!r.ok) toast('Game belum bisa dimulai');
  });
  $('back').addEventListener('click', () => {
    if (mode === 'online') { if (onlineApi && onlineApi.back) onlineApi.back(); return; }
    local.act(0, 'menu');
  });

  $('start').addEventListener('click', () => {
    const n1 = $('p1').value.trim() || 'Pemain 1';
    const n2 = $('p2').value.trim() || 'Pemain 2';
    S.anniv = $('anniv').value || '';
    save();
    local.act(0, 'names', [n1, n2]);
    renderHome();
    toast('Profil tersimpan');
  });

  // ---------- owner (khusus mode satu perangkat) ----------
  let owner = false, clicks = 0, clickTimer = null;

  function gate() {
    if (owner) $('ownerPanel').classList.remove('hidden');
    else { $('ownerModal').classList.remove('hidden'); $('pin').focus(); }
  }
  function closeOwnerModal() { $('ownerModal').classList.add('hidden'); $('pin').value = ''; }
  function closeOwnerPanel() { $('reset').textContent = 'Reset hasil'; $('ownerPanel').classList.add('hidden'); }

  async function unlock() {
    const val = $('pin').value;
    let hex = '';
    try {
      const buf = await W.crypto.subtle.digest('SHA-256', new W.TextEncoder().encode(val));
      hex = [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
    } catch (e) { toast('Kode salah'); return; }
    if (hex !== PIN_HASH) { toast('Kode salah'); return; }
    owner = true;
    $('pin').value = '';
    closeOwnerModal();
    $('ownerPanel').classList.remove('hidden');
  }
  $('unlock').addEventListener('click', unlock);
  $('pin').addEventListener('keydown', e => { if (e.key === 'Enter') unlock(); });
  $('closeOwner').addEventListener('click', closeOwnerModal);
  $('closePanel').addEventListener('click', closeOwnerPanel);

  D.querySelector('.logo').addEventListener('click', () => {
    clicks++;
    clearTimeout(clickTimer);
    clickTimer = setTimeout(() => { clicks = 0; }, 4000);
    if (clicks >= 5) { clicks = 0; clearTimeout(clickTimer); gate(); }
  });

  function afterOwnerChange() {
    syncFromLocal();
    renderAll();
  }

  $('addPoints').addEventListener('click', () => {
    if (!owner) return;
    const p = +$('ownerPlayer').value === 1 ? 1 : 0;
    const delta = parseInt($('ownerPoints').value, 10) || 0;
    local.s.scores[p] = Math.max(0, local.s.scores[p] + delta);
    afterOwnerChange();
    toast('Skor diperbarui');
  });
  $('force').addEventListener('change', e => {
    if (!owner) return;
    local.setForced(e.target.value);
    afterOwnerChange();
    toast(local.s.forced ? 'Kartu paksa siap dipakai' : 'Kartu paksa dikosongkan');
  });
  $('reset').addEventListener('click', () => {
    if (!owner) return;
    if ($('reset').textContent !== 'Yakin reset?') { $('reset').textContent = 'Yakin reset?'; return; }
    const s = local.s;
    s.scores = [0, 0]; s.rounds = 0; s.hist = []; s.got = [0, 0];
    local.act(0, 'menu');
    $('reset').textContent = 'Reset hasil';
  });

  // ---------- online (diisi online.js; tetap aman bila belum ada) ----------
  let onlineApi = null;
  function renderOnline() { if (onlineApi && onlineApi.render) onlineApi.render(); }

  function route() {
    const h = W.location.hash || '';
    if (h === '#kita-berdua') gate();
    else if (h.indexOf('#room=') === 0 && onlineApi && onlineApi.joinByHash) onlineApi.joinByHash(h.slice(6));
  }

  // ---------- mulai ----------
  buildHome();
  $('p1').value = S.names[0];
  $('p2').value = S.names[1];
  $('anniv').value = S.anniv;
  renderAll();
  route();
  W.addEventListener('hashchange', route);

  W.DUA_APP = {
    local, gate, toast, renderView, renderAll, setMode,
    setOwner(v) { owner = !!v; },
    setOnline(api) { onlineApi = api || null; },
    get mode() { return mode; },
    get owner() { return owner; },
  };
})(window, document);
