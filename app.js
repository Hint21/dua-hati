(function (W, D) {
  'use strict';
  const $ = id => D.getElementById(id);
  const E = W.DuaEngine;
  const THEMES = W.DUA_THEMES || [];
  const GAMES = W.DUA_GAMES || {};
  const PIN_HASH = '3935a4a71298cb867de6e1785cf837319a7b2ab791cca82daf93af81637a8c2b';

  // ---------- penyimpanan lokal ----------
  // Semua aturan baca/tulis ada di assets/store.js (berversi, bisa diuji
  // tanpa DOM). Data lama v0/v1 dinaikkan ke v2 di sana; field aneh dibuang.
  const STORE = W.DuaStore;
  const S = STORE
    ? STORE.parse(W.localStorage.getItem(STORE.KEY), { themes: THEMES.map(t => t.id) })
    : { names: ['Pemain 1', 'Pemain 2'], scores: [0, 0], rounds: 0, hist: [], log: [], anniv: '', lvl: 'ringan', theme: 'mix', myname: '', muted: false, dark: false, timer: false, badges: [], played: {}, fav: [], stat: { sesi: 0, menang: [0, 0], seri: 0, koop: 0 } };

  // FX (konfeti, suara, getaran) — aman kalau fx.js tidak termuat
  const FX = W.DuaFx || { sound() {}, vibrate() {}, confetti() {}, hearts() {}, floatEmoji() {}, celebrate() {}, setMuted() {}, isMuted() { return false; } };
  FX.setMuted(S.muted);
  D.documentElement.classList.toggle('dark', !!S.dark);

  // Hormati preferensi sistem: tanpa konfeti kalau pengguna minta gerak minim.
  const REDUCE = (function () {
    try {
      const m = W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)');
      return !(STORE ? STORE.motionOk(m) : !(m && m.matches));
    } catch (e) { return false; }
  })();
  function confetti(n) { if (!REDUCE) { try { FX.confetti(n); } catch (e) {} } }

  function save() {
    try {
      W.localStorage.setItem(STORE ? STORE.KEY : 'duahati', STORE ? STORE.serialize(S) : JSON.stringify(S));
    }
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

  let lastSnap = null;
  const local = E.createSession({
    mode: 'local', names: S.names.slice(), scores: S.scores.slice(), rounds: S.rounds, hist: S.hist.slice(), theme: S.theme, lvl: S.lvl,
    onChange() { onLocalChange(); },
  });
  lastSnap = snapLocal();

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

  // ========== FX: kombo, lencana, timer, efek (semua lewat onChange) ==========
  function failFx(r) {
    if (r && r.ok === false) { try { FX.sound('bad'); FX.vibrate([18, 35, 18]); } catch (e) {} }
    return r;
  }

  function snapLocal() {
    const s = local.s;
    return { phase: s.phase, game: s.game, i: s.i, scores: s.scores.slice(), got: s.got.slice(), result: s.result || '' };
  }

  function onLocalChange() {
    const prev = lastSnap;
    syncFromLocal();
    const tgt = localTarget();
    // Plugin: papan gambar & urutan pilihan sering butuh aksi beruntun dari pemain yang sama.
    // Fase lain tetap minta serah perangkat setiap pergantian fase.
    handoff = (handoff !== null && prev && prev.phase === 'plugin' && local.s.phase === 'plugin' && tgt.p === handoff) ? handoff : null;
    const now = snapLocal();
    lastSnap = now;
    if (prev) { try { fxAfter(prev, now); } catch (e) {} }
    renderAll();
  }

  let combo = 0, comboBest = 0;

  function fxAfter(prev, now) {
    const scoreDiff = (now.scores[0] - prev.scores[0]) + (now.scores[1] - prev.scores[1]);

    if (prev.phase === 'menu' && now.phase !== 'menu') {
      combo = 0; comboBest = 0; paintCombo();
      markPlayed(S.theme, now.game);
      try { FX.sound('start'); } catch (e) {}
      checkBadges(); renderBadges();
    }

    if (prev.game !== now.game || prev.i !== now.i) {
      if (now.phase !== 'menu' && now.phase !== 'end') {
        try { FX.sound('flip'); FX.vibrate(7); } catch (e) {}
      }
    }

    if (scoreDiff > 0) {
      const scorer = now.scores[0] > prev.scores[0] ? 0 : 1;
      bumpCombo();
      try { FX.sound('good'); FX.hearts(6); } catch (e) {}
      popScore(scorer);
    } else if (scoreDiff < 0) {
      combo = 0; paintCombo();
    }

    if (now.phase === 'reveal' && prev.phase === 'pick') {
      try { FX.sound('pop'); FX.hearts(7); } catch (e) {}
    }

    if (now.phase === 'end' && prev.phase !== 'end') {
      stopTimer();
      S.played._end = (S.played._end || 0) + 1;
      save();
      if (!REDUCE) { try { FX.celebrate(); } catch (e) {} }
      // Statistik + riwayat terstruktur (Tahap 9).
      try {
        const g = now.game && GAMES[now.game] ? GAMES[now.game] : {};
        if (STORE) STORE.addResult(S, {
          game: now.game, title: g.title || now.game, got: now.got || now.scores,
          result: now.result, at: new Date().toISOString().slice(0, 10)
        });
      } catch (e) { /* data rusak: statistik dilewati, permainan tetap jalan */ }
      save();
      checkBadges(); renderBadges();
    }

    if (now.phase === 'prompt') {
      if (prev.phase !== 'prompt' || prev.i !== now.i) startTimer();
    } else stopTimer();
  }

  function popScore(p) {
    const el = $('score' + (p + 1));
    if (!el || !el.classList) return;
    el.classList.remove('score-pop');
    try { void el.offsetWidth; } catch (e) {}
    el.classList.add('score-pop');
    setTimeout(() => { try { el.classList.remove('score-pop'); } catch (e) {} }, 500);
  }

  function bumpCombo() {
    combo += 1;
    if (combo > comboBest) comboBest = combo;
    paintCombo();
    if (combo === 3 || combo === 5) {
      try { FX.sound('badge'); } catch (e) {} confetti(26);
    }
    checkBadges();
  }

  function paintCombo() {
    const tag = $('comboTag');
    if (!tag) return;
    if (combo >= 2) { tag.textContent = '🔥 Kombo x' + combo; tag.classList.remove('hidden'); }
    else tag.classList.add('hidden');
  }

  // ---------- lencana ----------
  // Daftar lencana dibangun dari katalog (assets/badges.js): 8 lencana
  // perjalanan + satu lencana per game yang terdaftar.
  const BADGES = W.DuaBadges ? W.DuaBadges.list(GAMES) : [
    { id: 'first', icon: '🌱', name: 'Langkah Pertama', desc: 'Selesaikan 1 permainan.' },
    { id: 'berani', icon: '🔥', name: 'Mode Berani', desc: 'Selesaikan permainan di level Berani.' },
    { id: 'combo3', icon: '⚡', name: 'Kombo 3x', desc: '3 jawaban benar berturut-turut.' },
    { id: 'combo5', icon: '🌟', name: 'On Fire', desc: '5 jawaban benar berturut-turut.' },
    { id: 'allgames', icon: '🎮', name: 'Kolektor', desc: 'Mainkan semua permainan yang ada.' },
    { id: 'themes5', icon: '🎭', name: 'Penjelajah', desc: 'Coba 5 tema berbeda.' },
    { id: 'games10', icon: '🏆', name: 'Setia', desc: 'Selesaikan 10 permainan.' },
    { id: 'endgame', icon: '🎉', name: 'Finisher', desc: 'Selesaikan 3 permainan.' }
  ];

  function markPlayed(theme, game) {
    if (game) S.played[game] = (S.played[game] || 0) + 1;
    if (theme) S.played['theme:' + theme] = 1;
    save();
    // Lencana per game: cukup sekali main.
    if (game) unlockBadge('main:' + game);
  }

  function unlockBadge(id) {
    if (!id || S.badges.indexOf(id) !== -1) return false;
    const b = BADGES.find(x => x.id === id);
    if (!b) return false;
    S.badges.push(id);
    save();
    try { FX.sound('badge'); } catch (e) {} confetti(28);
    toast('🏅 Lencana baru: ' + b.name);
    renderBadges();
    return true;
  }

  function checkBadges() {
    const ends = S.played._end || 0;
    if (ends >= 1) unlockBadge('first');
    if (ends >= 1 && S.lvl === 'berani') unlockBadge('berani');
    if (comboBest >= 3) unlockBadge('combo3');
    if (comboBest >= 5) unlockBadge('combo5');
    if (ends >= 10) unlockBadge('games10');
    if (ends >= 3) unlockBadge('endgame');
    let gamesPlayed = 0, themesPlayed = 0;
    Object.keys(S.played).forEach(k => {
      if (k === '_end') return;
      if (k.indexOf('theme:') === 0) themesPlayed += 1;
      else gamesPlayed += 1;
    });
    if (gamesPlayed >= Object.keys(GAMES).length) unlockBadge('allgames');
    if (themesPlayed >= 5) unlockBadge('themes5');
  }

  function renderBadges() {
    checkBadges();
    const box = $('badges');
    if (box) {
      box.textContent = '';
      BADGES.forEach(b => {
        const got = S.badges.indexOf(b.id) !== -1;
        const d = D.createElement('div');
        d.className = 'badge' + (got ? ' on' : '');
        d.title = b.desc;
        d.setAttribute('aria-label', b.name + (got ? ' — terbuka' : ' — terkunci') + ': ' + b.desc);
        const ico = D.createElement('span'); ico.className = 'badge-emoji'; ico.textContent = got ? b.icon : '🔒';
        const t = D.createElement('span'); t.textContent = b.name;
        d.appendChild(ico); d.appendChild(t);
        box.appendChild(d);
      });
    }
    const cnt = $('badgeCount');
    if (cnt) cnt.textContent = S.badges.filter(id => BADGES.some(b => b.id === id)).length + '/' + BADGES.length + ' lencana';
  }

  // ---------- timer 30 detik (opsional, hanya fase prompt) ----------
  let timerId = null, timeLeft = 30;
  function isOverlayOpen() {
    const ids = ['ownerModal', 'ownerPanel', 'connModal'];
    for (let i = 0; i < ids.length; i++) {
      const el = $(ids[i]);
      if (el && el.classList && !el.classList.contains('hidden')) return true;
    }
    return false;
  }
  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
    const tag = $('timerTag');
    if (tag) tag.classList.add('hidden');
  }
  function startTimer() {
    stopTimer();
    if (!S.timer) return;
    const s = local.s;
    if (!s || s.phase !== 'prompt') return;
    timeLeft = 30;
    const tag = $('timerTag');
    if (tag) { tag.classList.remove('hidden', 'low'); tag.textContent = '⏱️ 0:30'; }
    timerId = setInterval(() => {
      // Aturan detak ada di assets/store.js (diuji test/stats.test.cjs):
      // tab tersembunyi / dialog terbuka = waktu berhenti, bukan berkurang,
      // supaya kartu tidak ter-skip tanpa sempat dibaca.
      const step = STORE
        ? STORE.tick({ left: timeLeft, hidden: !!D.hidden, overlay: isOverlayOpen() })
        : { left: (D.hidden || isOverlayOpen()) ? timeLeft : Math.max(0, timeLeft - 1), kind: 'tick' };
      if (step.kind === 'idle') return;
      timeLeft = step.left;
      const cur = $('timerTag');
      if (cur && step.kind !== 'out') {
        cur.textContent = '⏱️ ' + (STORE ? STORE.fmt(timeLeft) : '0:' + (timeLeft < 10 ? '0' : '') + timeLeft);
        if (step.kind === 'low') cur.classList.add('low');
        try { FX.sound('tick'); } catch (e) {}
      }
      if (step.kind === 'out') {
        stopTimer();
        const st = local.s;
        if (mode === 'local' && st.phase === 'prompt') {
          try { FX.sound('bad'); FX.vibrate([20, 40, 20]); } catch (e) {}
          local.act(st.turn, 'skip');
          toast('⏱️ Waktu habis — kartu dilewati');
        }
      }
    }, 1000);
  }

  // ---------- surprise: tema + game acak ----------
  function surprise() {
    const themeIds = THEMES.map(t => t.id);
    const gameIds = Object.keys(GAMES);
    if (!themeIds.length || !gameIds.length) return;
    const t = themeIds[Math.floor(Math.random() * themeIds.length)];
    const g = gameIds[Math.floor(Math.random() * gameIds.length)];
    const th = THEMES.find(x => x.id === t) || {};
    const gm = GAMES[g] || {};
    try { FX.sound('start'); } catch (e) {} confetti(18);
    if (mode === 'online') {
      if (!online || online.role !== 'host') { toast('Host yang bisa mengacak permainan'); return; }
      const c = hostCtx();
      c.act('theme', t);
      const r = c.act('start', g);
      if (r && r.ok === false) return;
    } else {
      if (local.s.phase !== 'menu') return;
      local.act(0, 'theme', t);
      const r = local.act(0, 'start', g);
      if (r && r.ok === false) { failFx(r); return; }
    }
    toast('🎲 ' + (th.emoji || '') + ' ' + (th.name || t) + ' · ' + (gm.emoji || '') + ' ' + (gm.title || g));
  }

  // ---------- bagikan hasil ----------
  function shareText(v) {
    const names = (v && v.names) || S.names;
    const scores = (v && v.scores) || S.scores;
    const game = v && v.game && GAMES[v.game] ? GAMES[v.game].emoji + ' ' + GAMES[v.game].title : '';
    const parts = ['💞 DUA HATI — ' + (names[0] || 'Pemain 1') + ' vs ' + (names[1] || 'Pemain 2')];
    parts.push('Skor: ' + (scores[0] || 0) + ' – ' + (scores[1] || 0));
    if (game) parts.push('Game: ' + game);
    parts.push('Main juga di ' + (W.location.origin === 'null' ? 'https://hint21.github.io/dua-hati/' : W.location.origin + W.location.pathname));
    return parts.join('\n');
  }

  function shareResult(v) {
    const txt = shareText(v && v.phase ? v : null);
    const fallback = () => toast('Salin manual: ' + txt);
    let p = null;
    try { p = W.navigator.clipboard && W.navigator.clipboard.writeText(txt); } catch (e) { p = null; }
    if (p && typeof p.then === 'function') p.then(() => toast('📤 Hasil disalin ke clipboard'), fallback);
    else fallback();
    try { FX.sound('pop'); } catch (e) {}
  }

  // ---------- toggle utility ----------
  function paintToggles() {
    const s = $('soundToggle'), t = $('timerToggle'), d = $('darkToggle');
    if (s) { s.textContent = S.muted ? '🔕' : '🔊'; s.setAttribute('aria-pressed', String(!S.muted)); s.classList.toggle('off', !!S.muted); }
    if (t) { t.setAttribute('aria-pressed', String(!!S.timer)); t.classList.toggle('off', !S.timer); }
    if (d) { d.textContent = S.dark ? '☀️' : '🌙'; d.setAttribute('aria-pressed', String(!!S.dark)); d.classList.toggle('off', !S.dark); }
    D.documentElement.classList.toggle('dark', !!S.dark);
  }

  // ---------- katalog: filter, pencarian, favorit, kartu ----------
  const ART = W.DuaArt || { icon() { return ''; }, gameArt() { return ''; }, heroArt() { return ''; }, emptyArt() { return ''; }, resultArt() { return ''; }, handoffArt() { return ''; } };
  const CATALOG = W.DUA_CATALOG || null;
  const CATS = (CATALOG && CATALOG.CATS) || [];
  const DURS = (CATALOG && CATALOG.DURS) || [];
  const catMeta = id => (CATALOG ? CATALOG.meta(id) : { cat: 'pasangan', dur: 'kilat', mode: 'dua' });
  const catName = id => (CATALOG ? CATALOG.catName(id) : id);
  const durName = id => (CATALOG ? CATALOG.durName(id) : id);
  const modeName = id => (CATALOG ? CATALOG.modeName(id) : id);

  const F = { q: '', cat: 'all', dur: 'all', mode: 'all', fav: false };
  if (!Array.isArray(S.fav)) S.fav = [];
  S.fav = S.fav.filter(x => typeof x === 'string').slice(0, 80);

  function isFav(id) { return S.fav.indexOf(id) !== -1; }
  function toggleFav(id) {
    const i = S.fav.indexOf(id);
    if (i === -1) S.fav.push(id); else S.fav.splice(i, 1);
    save();
    paintGames();
  }

  function matchesFilter(key) {
    const m = catMeta(key);
    const g = GAMES[key] || {};
    if (F.cat !== 'all' && m.cat !== F.cat) return false;
    if (F.dur !== 'all' && m.dur !== F.dur) return false;
    if (F.mode !== 'all' && m.mode !== F.mode && !(F.mode === 'online' && m.mode === 'dua')) return false;
    if (F.fav && !isFav(key)) return false;
    if (F.q) {
      const hay = (g.title || '') + ' ' + (g.desc || '') + ' ' + catName(m.cat) + ' ' + key;
      if (hay.toLowerCase().indexOf(F.q) === -1) return false;
    }
    return true;
  }

  function buildFilters() {
    const catsEl = $('cats');
    if (!catsEl) return;
    catsEl.textContent = '';
    const mk = (label, value, pressed) => {
      const b = D.createElement('button');
      b.type = 'button'; b.className = 'chipbtn' + (pressed ? ' on' : '');
      b.dataset.cat = value;
      b.setAttribute('aria-pressed', String(!!pressed));
      b.textContent = label;
      return b;
    };
    catsEl.appendChild(mk('Semua', 'all', true));
    CATS.forEach(c => catsEl.appendChild(mk(c.name, c.id, false)));

    const dursEl = $('durs');
    if (!dursEl) return;
    dursEl.textContent = '';
    const anyDur = mk('Semua durasi', 'all', true);
    anyDur.dataset.cat = '';
    anyDur.removeAttribute('data-cat');
    anyDur.dataset.dur = 'all';
    dursEl.appendChild(anyDur);
    DURS.forEach(d => {
      const b = mk(d.name, 'all', false);
      b.removeAttribute('data-cat');
      b.dataset.dur = d.id;
      b.textContent = d.name;
      b.title = d.note;
      dursEl.appendChild(b);
    });
  }

  function paintFilterState() {
    ['cats', 'durs', 'modes-filter'].forEach(id => {
      const box = $(id);
      if (!box) return;
      [...box.querySelectorAll('.chipbtn')].forEach(b => {
        let on = false;
        if (b.dataset.cat) on = b.dataset.cat === F.cat;
        else if (b.dataset.dur) on = b.dataset.dur === F.dur;
        else if (b.dataset.fmode) on = b.dataset.fmode === F.mode;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    });
    const favBtn = $('favOnly');
    if (favBtn) { favBtn.classList.toggle('on', F.fav); favBtn.setAttribute('aria-pressed', String(F.fav)); }
    const clr = $('searchClear');
    const wrap = $('searchWrap');
    if (wrap) wrap.classList.toggle('has-value', !!F.q);
    if (clr) clr.setAttribute('aria-hidden', F.q ? 'false' : 'true');
  }

  function paintGames() {
    const gamesEl = $('games');
    if (!gamesEl) return;
    gamesEl.textContent = '';
    const keys = Object.keys(GAMES);
    let shown = 0;
    keys.forEach(key => {
      if (!matchesFilter(key)) return;
      shown += 1;
      const g = GAMES[key] || {};
      const m = catMeta(key);

      const card = D.createElement('article');
      card.className = 'gamecard';
      card.dataset.cat = m.cat;

      const main = D.createElement('button');
      main.type = 'button';
      main.className = 'gamecard-main';
      main.dataset.game = key;
      main.setAttribute('aria-label', (g.title || key) + ' — ' + (g.desc || ''));

      const art = D.createElement('span');
      art.className = 'art';
      art.innerHTML = ART.gameArt({ id: key, category: m.cat, title: g.title || key });
      main.appendChild(art);

      const body = D.createElement('span');
      body.className = 'body';
      const ttl = D.createElement('b');
      ttl.className = 'name';
      ttl.textContent = g.title || key;
      const dsc = D.createElement('small');
      dsc.className = 'desc';
      dsc.textContent = g.desc || '';
      body.appendChild(ttl); body.appendChild(dsc);
      main.appendChild(body);

      const meta = D.createElement('span');
      meta.className = 'meta';
      const c1 = D.createElement('span'); c1.className = 'tag'; c1.textContent = catName(m.cat);
      const c2 = D.createElement('span'); c2.className = 'tag'; c2.textContent = '⏱ ' + durName(m.dur);
      const c3 = D.createElement('span'); c3.className = 'tag ' + (m.mode === 'online' ? 'online' : 'local'); c3.textContent = m.mode === 'satu' ? '📱 1 HP' : '👥 2 HP';
      meta.appendChild(c1); meta.appendChild(c2); meta.appendChild(c3);
      if (m.hot) { const h = D.createElement('span'); h.className = 'tag hot'; h.textContent = '🔥 Populer'; meta.appendChild(h); }
      main.appendChild(meta);
      card.appendChild(main);

      const fav = D.createElement('button');
      fav.type = 'button';
      fav.className = 'fav-btn' + (isFav(key) ? ' on' : '');
      fav.dataset.fav = key;
      fav.setAttribute('aria-pressed', String(isFav(key)));
      fav.setAttribute('aria-label', (isFav(key) ? 'Hapus dari favorit: ' : 'Favoritkan: ') + (g.title || key));
      fav.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="' + (isFav(key) ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-9a4 4 0 017-2.6A4 4 0 0119 11c0 4.6-7 9-7 9z"/></svg>';
      card.appendChild(fav);

      const info = D.createElement('button');
      info.type = 'button';
      info.className = 'gamecard-info';
      info.dataset.info = key;
      info.setAttribute('aria-label', 'Detail dan cara main: ' + (g.title || key));
      info.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11.2v5"/><path d="M12 7.7v.5"/></svg>';
      card.appendChild(info);

      gamesEl.appendChild(card);
    });
    const empty = $('emptyState');
    if (empty) empty.classList.toggle('hidden', shown > 0);
    paintFilterState();
  }

  function resetFilters() {
    F.q = ''; F.cat = 'all'; F.dur = 'all'; F.mode = 'all'; F.fav = false;
    const q = $('searchQ');
    if (q) q.value = '';
    paintGames();
  }

  // ---------- detail permainan (sheet instruksi) ----------
  let detailId = null;

  function stepsFor(id) {
    const SD = W.DUA_STEPS;
    if (SD && typeof SD.get === 'function') { try { return SD.get(id) || {}; } catch (e) { /* jatuh ke bawaan */ } }
    return { steps: [], menang: '', tips: '' };
  }

  function specRow(label, value) {
    const box = D.createElement('div'); box.className = 'spec';
    const k = D.createElement('span'); k.className = 'k'; k.textContent = label;
    const v = D.createElement('span'); v.className = 'v'; v.textContent = value;
    box.appendChild(k); box.appendChild(v);
    return box;
  }

  function paintDetail(id) {
    const g = GAMES[id] || {};
    const m = catMeta(id);
    const info = stepsFor(id);
    $('gdCat').textContent = catName(m.cat) + ' · ' + durName(m.dur);
    $('gdTitle').textContent = g.title || id;
    $('gdDesc').textContent = g.desc || '';
    try { $('gdArt').innerHTML = ART.gameArt({ id, category: m.cat, title: g.title || id }); } catch (e) { $('gdArt').textContent = ''; }
    const specs = $('gdSpecs');
    specs.textContent = '';
    specs.appendChild(specRow('Kategori', catName(m.cat)));
    specs.appendChild(specRow('Durasi', durName(m.dur) + (m.dur === 'kilat' ? ' · < 10 mnt' : m.dur === 'singkat' ? ' · 10–20 mnt' : ' · > 20 mnt')));
    specs.appendChild(specRow('Mode', m.mode === 'satu' ? '1 perangkat' : m.mode === 'online' ? '2 HP online' : '1 perangkat / online'));
    specs.appendChild(specRow('Pemain', (m.players || 2) + ' orang'));
    const ol = $('gdSteps');
    ol.textContent = '';
    (info.steps || []).forEach(s => { const li = D.createElement('li'); li.textContent = s; ol.appendChild(li); });
    const parts = [];
    if (info.menang) parts.push('Menang: ' + info.menang);
    if (info.tips) parts.push('Tips: ' + info.tips);
    const tip = $('gdTip');
    tip.textContent = parts.join(' ');
    tip.classList.toggle('hidden', !parts.length);
    const fav = $('gdFav');
    const on = isFav(id);
    fav.setAttribute('aria-pressed', String(on));
    fav.textContent = on ? '♥ Favorit' : '♡ Favorit';
  }

  function openDetail(id, from) {
    if (!GAMES[id]) return;
    detailId = id;
    paintDetail(id);
    rememberFocus(from);
    $('gameDetail').classList.remove('hidden');
    try { $('gdClose').focus(); } catch (e) {}
  }

  function closeDetail() {
    const el = $('gameDetail');
    if (!el || el.classList.contains('hidden')) return;
    el.classList.add('hidden');
    detailId = null;
    restoreFocus();
  }

  function playFromDetail() {
    const id = detailId;
    closeDetail();
    if (!id) return;
    if (mode === 'online') { if (online && online.role === 'host') hostCtx().act('start', id); return; }
    const r = failFx(local.act(0, 'start', id));
    if (!r || !r.ok) toast('Game belum bisa dimulai');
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
    buildFilters();
    paintGames();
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

  function renderHome(src) {
    const s = src || local.s;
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
    // Statistik jangka panjang (Tahap 9): tersimpan di profil, bukan per sesi.
    const stat = S.stat || { sesi: 0, menang: [0, 0], seri: 0, koop: 0 };
    if ($('statSesi')) $('statSesi').textContent = stat.sesi || 0;
    if ($('statMenang')) $('statMenang').textContent = (stat.menang[0] || 0) + ' – ' + (stat.menang[1] || 0);
    if ($('statSeri')) $('statSeri').textContent = stat.seri || 0;
    if ($('statKoop')) $('statKoop').textContent = stat.koop || 0;
    $('turnLabel').textContent = turnLabelText(s);
    const hist = $('hist');
    hist.textContent = '';
    if (!s.hist.length) hist.textContent = 'Belum ada permainan selesai.';
    else s.hist.forEach(h => { const div = D.createElement('div'); div.textContent = h; hist.appendChild(div); });
    [...$('ownerPlayer').options].forEach((o, p) => { o.textContent = s.names[p] || ('Pemain ' + (p + 1)); });
  }

  function setPickersVisible(show) {
    ['themePanel', 'gamesHead', 'filterbar', 'games', 'emptyState', 'stats', 'badgeHead', 'badges', 'histHead', 'hist'].forEach(id => {
      const el = $(id);
      if (el) el.classList.toggle('hidden', !show);
    });
  }

  // ---------- render permainan ----------
  function paintProgress(text) {
    const fill = $('progFill');
    if (!fill) return;
    let pct = 0;
    const m = /Kartu (\d+) dari (\d+)/.exec(text || '');
    if (m) {
      const i = parseInt(m[1], 10) || 0, n = Math.max(1, parseInt(m[2], 10) || 1);
      pct = Math.max(0, Math.min(100, Math.round((i / n) * 100)));
    } else if (/^Selesai$/.test(text || '')) pct = 100;
    else if (/^Skor /.test(text || '') || /^Ronde /.test(text || '')) pct = 50;
    fill.style.width = pct + '%';
  }

  function paintShellPlayers(v) {
    const box = $('shellPlayers');
    if (!box) return;
    const names = (v && v.names) || S.names;
    const scores = (v && v.scores) || S.scores;
    const turnName = String((v && v.turnTag) || '').replace(/^Giliran:\s*/, '');
    box.textContent = '';
    [0, 1].forEach(p => {
      const name = names[p] || ('Pemain ' + (p + 1));
      const pill = D.createElement('span');
      pill.className = 'player-pill' + (p === 1 ? ' p2' : '') + (turnName && turnName === name ? ' turn' : '');
      const av = D.createElement('span');
      av.className = 'avatar'; av.textContent = String(name).slice(0, 1).toUpperCase();
      const nm = D.createElement('span');
      nm.className = 'name'; nm.textContent = name;
      const sc = D.createElement('span');
      sc.className = 'score'; sc.textContent = String(scores[p] == null ? 0 : scores[p]);
      pill.appendChild(av); pill.appendChild(nm); pill.appendChild(sc);
      box.appendChild(pill);
    });
  }

  function renderChrome(v) {
    $('gameTag').textContent = (v.emoji ? v.emoji + ' ' : '') + (v.gameTitle || 'GAME');
    $('gameTitle').textContent = v.gameTitle || 'Permainan';
    $('gameDesc').textContent = v.desc || '';
    $('turnTag').textContent = v.turnTag || '';
    $('progress').textContent = v.progress || '';
    paintProgress(v.progress || '');
    try { paintShellPlayers(v); } catch (e) { /* HUD opsional */ }
    try { paintCombo(); } catch (e) {}
  }

  // Renderer dipakai adapter registry (assets/games/*.js). Semua elemen dibuat
  // lewat ui.* supaya adapter tidak perlu tahu id/kelas internal DOM.
  function makeUi(body, ctx) {
    const question = text => {
      if (!text) return;
      const q = D.createElement('div'); q.className = 'question'; q.textContent = text; q.setAttribute('aria-live', 'polite'); body.appendChild(q);
    };
    const note = text => {
      if (!text) return;
      const n = D.createElement('div'); n.className = 'note'; n.style.marginTop = '12px'; n.textContent = text; body.appendChild(n);
    };
    const choiceList = (list, view) => {
      if (!list || !list.length) return;
      const wrap = D.createElement('div'); wrap.className = 'choices';
      list.forEach(c => {
        const b = D.createElement('button'); b.type = 'button'; b.className = 'choice'; b.textContent = c.label;
        b.addEventListener('click', () => view.act(c.action, c.value));
        wrap.appendChild(b);
      });
      body.appendChild(wrap);
    };
    const ui = {
      body: body,
      act: (action, value) => ctx.act(action, value),
      question: question,
      note: note,
      choiceList: choiceList,
      // Alat bangun DOM untuk adapter dengan mekanik sendiri (ranking, papan
      // gambar, input teks). Semua lewat textContent — tidak ada innerHTML.
      el: (tag, cls, text) => {
        const n = D.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = String(text);
        return n;
      },
      btn: (label, cls, fn) => {
        const b = D.createElement('button');
        b.type = 'button'; b.className = cls || 'choice'; b.textContent = label;
        b.addEventListener('click', fn);
        return b;
      },
      row: cls => {
        const r = D.createElement('div'); r.className = cls || 'choices';
        body.appendChild(r);
        return r;
      },
      // Satu kolom input teks + tombol kirim. Dipakai permainan mengetik
      // (rantai kata, word battle, tebak gambar, 20 pertanyaan).
      textInput: (opts, onSend) => {
        const o = opts || {};
        const inp = D.createElement('input');
        inp.type = 'text'; inp.className = 'answer';
        inp.maxLength = o.maxLength || 40;
        inp.placeholder = o.placeholder || 'Tulis di sini';
        inp.autocomplete = 'off';
        inp.setAttribute('aria-label', o.label || inp.placeholder);
        if (o.upper) inp.style.textTransform = 'uppercase';
        body.appendChild(inp);
        const wrap = D.createElement('div'); wrap.className = 'choices';
        const b = D.createElement('button');
        b.type = 'button'; b.className = 'choice'; b.textContent = o.sendLabel || 'Kirim';
        let sent = false;
        const send = () => {
          if (sent) return;
          sent = true;
          const r = onSend(inp.value);
          if (r && r.ok === false) { sent = false; inp.focus(); }
        };
        b.addEventListener('click', send);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
        wrap.appendChild(b); body.appendChild(wrap);
        inp.focus();
        return inp;
      },
      // papan kartu (memory)
      memoryGrid: (v, c) => {
        const grid = D.createElement('div'); grid.className = 'memgrid';
        (v.memory || []).forEach((card, idx) => {
          const b = D.createElement('button');
          b.type = 'button';
          b.className = 'mem' + (card.state ? ' open' : '');
          b.textContent = card.label;
          b.setAttribute('aria-label', card.state ? 'Kartu terbuka ' + card.label : 'Kartu tertutup');
          if (v.canFlip && card.state === 0) b.addEventListener('click', () => c.act('flip', idx));
          else b.setAttribute('aria-disabled', 'true');
          grid.appendChild(b);
        });
        body.appendChild(grid);
        if (v.wait) note(v.wait);
      },
      // input jawaban rahasia (kuis)
      secretInput: (v, c) => {
        question(v.prompt);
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
          const r = c.act('answer', text);
          if (r && r.ok === false) { sent = false; toast('Jawaban belum bisa dikunci'); }
        };
        (v.choices || []).forEach(ch => {
          const b = D.createElement('button'); b.type = 'button'; b.className = 'choice'; b.textContent = ch.label;
          b.addEventListener('click', () => { if (ch.action === 'answer') send(); else c.act(ch.action, ch.value); });
          wrap.appendChild(b);
        });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
        body.appendChild(wrap);
        inp.focus();
      },
      // pilihan / teks (mayoritas permainan)
      generic: (v, c) => {
        question(v.prompt);
        if (v.phase === 'end') { addResult(v, c, body); return; }
        choiceList(v.choices, c);
        if (v.wait) note(v.wait);
      }
    };
    return ui;
  }

  function renderView(v, ctx) {
    renderChrome(v);
    const body = $('gameBody');
    body.textContent = '';
    const ui = makeUi(body, ctx);

    if (v.kind === 'waiting') {
      ui.question(v.prompt);
      if (v.wait && v.wait !== v.prompt) ui.note(v.wait);
      return;
    }

    const R = W.DUA_REGISTRY;
    if (R && typeof R.render === 'function') R.render(ui, v, ctx);
    else ui.generic(v, ctx);
  }

  // Layar hasil: pemenang, skor akhir, ringkasan, aksi, bagikan.
  function addResult(v, ctx, body) {
    const draw = /seri/i.test(v.result || '');
    const card = D.createElement('div');
    card.className = 'result';

    const art = D.createElement('div');
    art.className = 'result-art';
    try { art.innerHTML = ART.resultArt(draw ? 'draw' : 'win'); } catch (e) { /* tanpa ilustrasi */ }
    if (art.firstChild) card.appendChild(art);

    const verdict = D.createElement('p');
    verdict.className = 'verdict' + (draw ? ' draw' : ' win');
    verdict.textContent = v.result || 'Selesai!';
    card.appendChild(verdict);

    const names = v.names || S.names;
    const scores = v.scores || S.scores;
    const score = D.createElement('div');
    score.className = 'final-score';
    const a = D.createElement('span'); a.textContent = String(scores[0] == null ? 0 : scores[0]);
    const vs = D.createElement('span'); vs.className = 'vs'; vs.textContent = 'vs';
    const b = D.createElement('span'); b.textContent = String(scores[1] == null ? 0 : scores[1]);
    score.appendChild(a); score.appendChild(vs); score.appendChild(b);
    card.appendChild(score);

    const sum = D.createElement('div');
    sum.className = 'result-summary';
    [
      ['Permainan', v.gameTitle || '—'],
      ['Ronde dimainkan', String(v.rounds == null ? S.rounds : v.rounds)],
      ['Poin kalian', (names[0] || 'Pemain 1') + ' ' + (scores[0] == null ? 0 : scores[0]) + ' – ' + (scores[1] == null ? 0 : scores[1]) + ' ' + (names[1] || 'Pemain 2')]
    ].forEach(pair => {
      const row = D.createElement('div'); row.className = 'line';
      const k = D.createElement('span'); k.className = 'k'; k.textContent = pair[0];
      const val = D.createElement('span'); val.className = 'v'; val.textContent = pair[1];
      row.appendChild(k); row.appendChild(val); sum.appendChild(row);
    });
    card.appendChild(sum);

    const acts = D.createElement('div');
    acts.className = 'result-actions';
    if (v.choices && v.choices.length) {
      const wrap = D.createElement('div'); wrap.className = 'choices';
      v.choices.forEach(c => {
        const btn = D.createElement('button');
        btn.type = 'button'; btn.className = 'choice'; btn.textContent = c.label;
        btn.addEventListener('click', () => ctx.act(c.action, c.value));
        wrap.appendChild(btn);
      });
      acts.appendChild(wrap);
    }
    const sw = D.createElement('div'); sw.className = 'share'; sw.id = 'shareWrap';
    const sb = D.createElement('button');
    sb.type = 'button'; sb.className = 'btn secondary'; sb.id = 'shareResult';
    sb.textContent = '📤 Bagikan hasil';
    sb.addEventListener('click', () => shareResult(v));
    sw.appendChild(sb); acts.appendChild(sw);
    card.appendChild(acts);

    body.appendChild(card);
  }

  function renderHandoff(p) {
    const v = local.viewFor(p);
    renderChrome(v);
    const body = $('gameBody');
    body.textContent = '';
    const name = local.s.names[p];
    const box = D.createElement('div');
    box.className = 'handoff';
    const art = D.createElement('div');
    art.className = 'handoff-art';
    try { art.innerHTML = ART.handoffArt(); } catch (e) { /* tanpa ilustrasi */ }
    if (art.firstChild) box.appendChild(art);
    const q = D.createElement('div'); q.className = 'question'; q.textContent = 'Berikan perangkat ke ' + name; q.setAttribute('aria-live', 'polite');
    box.appendChild(q);
    const hint = D.createElement('p');
    hint.textContent = 'Jawabanmu tidak terlihat oleh yang menebak. Serahkan, lalu tekan tombol di bawah.';
    box.appendChild(hint);
    const wrap = D.createElement('div'); wrap.className = 'choices';
    const b = D.createElement('button'); b.type = 'button'; b.className = 'choice'; b.textContent = 'Saya ' + name;
    b.addEventListener('click', () => { handoff = p; renderLocal(); });
    wrap.appendChild(b);
    box.appendChild(wrap);
    body.appendChild(box);
  }

  function localTarget() {
    const s = local.s, ph = s.phase;
    if (ph === 'plugin') {
      const pl = s.plugin;
      const t = pl && typeof pl.target === 'function' ? pl.target(s.pstate) : null;
      return t && typeof t.p === 'number' ? t : { p: 0, hand: false };
    }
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
    if (ph === 'reveal' || ph === 'end') return { p: 0, hand: false };
    return { p: 0, hand: false };
  }

  function renderLocal() {
    const t = localTarget();
    if (t.hand && handoff !== t.p) { renderHandoff(t.p); return; }
    const v = local.viewFor(t.p);
    renderView(v, { act: (action, value) => failFx(local.act(t.p, action, value)) });
  }

  // ---------- mode online ----------
  let online = null;       // {role, seq, code, engine?, api, status, view}
  let onlineSeq = 0;
  let pendingJoin = null;  // {code, name} untuk tombol coba lagi

  function onlineStatusText(o) {
    const st = o.status || {};
    if (o.role === 'host') {
      if (st.state === 'waiting') return 'Menunggu pasangan bergabung… Bagikan kode atau link ke pasanganmu.';
      if (st.state === 'connected') return (st.guestName || 'Tamu') + ' sudah bergabung ♡';
      if (st.state === 'guest-left') return (st.guestName || 'Tamu') + ' terputus — menunggu dia bergabung lagi…';
      if (st.state === 'reconnecting') return 'Koneksi ke server terputus, mencoba menyambung ulang…';
      if (st.state === 'error') return st.error || 'Terjadi gangguan koneksi.';
      return 'Menyiapkan room…';
    }
    if (st.state === 'connecting') return 'Menyambungkan ke room…';
    if (st.state === 'connected') {
      const waiting = !o.view || o.view.phase === 'menu';
      return 'Terhubung dengan ' + (st.hostName || 'host') + ' ♡' + (waiting ? ' Menunggu host memilih permainan…' : '');
    }
    if (st.state === 'reconnecting') return 'Koneksi terputus, mencoba menyambung ulang…';
    if (st.state === 'error') return st.error || 'Koneksi bermasalah.';
    return '';
  }

  function hostCtx() {
    return { act: (action, value) => { const r = online.engine.act(0, action, value); if (r && r.ok === false) toast('Belum bisa: ' + (r.error || 'aksi ditolak')); return r; } };
  }
  function guestCtx() {
    return { act: (action, value) => { if (online && online.api) online.api.send(action, value); return { ok: true }; } };
  }

  function hostSync() {
    if (!online || online.role !== 'host') return;
    online.view = online.engine.viewFor(0);
    if (online.api) online.api.broadcast();
    renderAll();
  }

  function renderOnline() {
    const o = online;
    if (!o) {
      $('onlineSetup').classList.remove('hidden');
      $('localSetup').classList.add('hidden');
      $('roomPanel').classList.add('hidden');
      $('connModal').classList.add('hidden');
      $('roomState').classList.add('hidden');
      $('connBanner').classList.add('hidden');
      $('back').classList.remove('hidden');
      setPickersVisible(true);
      $('home').classList.remove('hidden');
      $('play').classList.add('hidden');
      return;
    }
    $('onlineSetup').classList.add('hidden');
    $('localSetup').classList.add('hidden');
    $('roomPanel').classList.remove('hidden');
    $('roomCode').textContent = o.code;
    $('roomStatus').textContent = onlineStatusText(o);

    const st = o.status || {};
    const busy = st.state === 'connecting' || st.state === 'reconnecting';
    const rs = $('roomState');
    if (rs) rs.classList.toggle('hidden', !busy);
    if (busy && $('roomStateText')) {
      $('roomStateText').textContent = st.state === 'reconnecting' ? 'Menyambungkan ulang ke room…' : 'Menyiapkan room…';
    }
    paintConnBanner(o);

    if (o.role === 'host') {
      renderHome(o.engine.s);
      setPickersVisible(true);
      $('back').classList.remove('hidden');
      if (o.view.phase === 'menu') {
        $('home').classList.remove('hidden'); $('play').classList.add('hidden');
      } else {
        $('home').classList.add('hidden'); $('play').classList.remove('hidden');
        renderView(o.view, hostCtx());
      }
      return;
    }
    setPickersVisible(false);
    $('back').classList.add('hidden');
    if (o.view && o.view.phase !== 'menu') {
      $('home').classList.add('hidden'); $('play').classList.remove('hidden');
      renderView(o.view, guestCtx());
    } else {
      $('home').classList.remove('hidden'); $('play').classList.add('hidden');
    }
  }

  function renderAll() {
    if (mode === 'online') { renderOnline(); return; }
    $('connModal').classList.add('hidden');
    $('connBanner').classList.add('hidden');
    $('back').classList.remove('hidden');
    renderHome();
    if (local.s.phase === 'menu') {
      try { stopTimer(); } catch (e) {}
      $('home').classList.remove('hidden');
      $('play').classList.add('hidden');
    } else {
      if (local.s.phase !== 'prompt') { try { stopTimer(); } catch (e) {} }
      $('home').classList.add('hidden');
      $('play').classList.remove('hidden');
      renderLocal();
    }
  }

  // ---------- ganti mode & navigasi ----------
  function setMode(next) {
    const target = next === 'online' ? 'online' : 'local';
    if (mode === 'online' && target === 'local' && online) leaveOnline();
    mode = target;
    [...D.querySelectorAll('[data-mode]')].forEach(b => {
      const on = b.dataset.mode === mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('localSetup').classList.toggle('hidden', mode !== 'local');
    $('onlineSetup').classList.toggle('hidden', mode !== 'online' || !!online);
    renderAll();
  }
  [...D.querySelectorAll('[data-mode]')].forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

  function setHashRoom(code) {
    try { W.history.replaceState(null, '', W.location.pathname + W.location.search + '#room=' + code); }
    catch (e) { W.location.hash = 'room=' + code; }
  }
  function clearHash() {
    if ((W.location.hash || '').indexOf('#room=') === 0) {
      try { W.history.replaceState(null, '', W.location.pathname + W.location.search); }
      catch (e) { W.location.hash = ''; }
    }
  }

  function showConn(title, msg, canRetry) {
    rememberFocus();
    $('connTitle').textContent = title || 'Koneksi terputus';
    $('connMsg').textContent = msg;
    $('retryConn').classList.toggle('hidden', !canRetry);
    $('leaveConn').classList.remove('hidden');
    $('connModal').classList.remove('hidden');
  }

  // Banner ringan di atas layar: status menyambung / gangguan, tanpa modal.
  function paintConnBanner(o) {
    const el = $('connBanner');
    if (!el) return;
    const st = (o && o.status) || {};
    const bad = st.state === 'error';
    const busy = st.state === 'connecting' || st.state === 'reconnecting';
    const show = !!o && (bad || busy);
    el.classList.toggle('hidden', !show);
    if (!show) return;
    el.classList.toggle('offline', bad);
    $('connBannerText').textContent = bad
      ? (st.error || 'Koneksi bermasalah. Periksa jaringan lalu coba lagi.')
      : (st.state === 'reconnecting' ? 'Koneksi terputus, menyambung ulang…' : 'Menyiapkan room…');
    $('connBannerRetry').classList.toggle('hidden', !bad);
  }

  function destroyOnlineSilently() {
    const o = online;
    onlineSeq++;
    online = null;
    if (!o) return;
    try {
      if (o.role === 'guest') { if (o.api) o.api.leave(); }
      else if (o.api) o.api.destroy('left');
    } catch (e) { /* abaikan */ }
  }

  function leaveOnline() {
    destroyOnlineSilently();
    pendingJoin = null;
    clearHash();
    $('connModal').classList.add('hidden');
    restoreFocus();
    renderAll();
  }

  function startHost() {
    if (online) return;
    if (!W.DuaOnline) { toast('Fitur online belum termuat'); return; }
    const name = ($('oname').value.trim() || 'Pemain 1').slice(0, 18);
    const seq = ++onlineSeq;
    const code = W.DuaOnline.makeCode();
    const o = { role: 'host', seq, code, engine: null, api: null, status: { state: 'connecting' }, view: null };
    const engine = E.createSession({
      mode: 'online', names: [name, 'Pemain 2'], theme: 'mix', lvl: 'ringan',
      onChange() { if (seq === onlineSeq && online === o) hostSync(); },
    });
    o.engine = engine;
    o.view = engine.viewFor(0);
    online = o;
    $('connModal').classList.add('hidden');
    setHashRoom(code);
    renderAll();
    try {
      o.api = W.DuaOnline.host({
        code, hostName: name, engine,
        onStatus(st) { if (seq !== onlineSeq || online !== o) return; o.status = st; renderAll(); },
        onClose() { /* host menutup sendiri lewat leaveOnline */ },
        onCode(newCode) { if (seq !== onlineSeq || online !== o) return; o.code = newCode; setHashRoom(newCode); renderAll(); },
      });
    } catch (e) {
      online = null;
      toast('Gagal membuat room');
      renderAll();
    }
  }

  function beginJoin(rawCode, rawName) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/.test(code)) { toast('Kode room harus 5 huruf/angka'); return; }
    if (!W.DuaOnline) { toast('Fitur online belum termuat'); return; }
    const name = (String(rawName || '').trim() || 'Pemain 2').slice(0, 18);
    destroyOnlineSilently();
    const seq = ++onlineSeq;
    pendingJoin = { code, name };
    const o = { role: 'guest', seq, code, api: null, status: { state: 'connecting' }, view: null };
    online = o;
    $('connModal').classList.add('hidden');
    renderAll();
    try {
      o.api = W.DuaOnline.join({
        code, name,
        onView(view) { if (seq !== onlineSeq || online !== o) return; o.view = view; renderAll(); },
        onStatus(st) { if (seq !== onlineSeq || online !== o) return; o.status = st; renderAll(); },
        onClose(reason) {
          if (seq !== onlineSeq || online !== o) return;
          o.status = { state: 'closed' };
          const msg = reason === 'full' ? 'Room sudah penuh (2 pemain).'
            : reason === 'not-found' ? 'Room tidak ditemukan. Periksa kode lalu coba lagi.'
            : reason === 'host-left' ? 'Host keluar dari room.'
            : reason === 'bye' ? 'Host keluar dari room.'
            : reason === 'network' ? 'Koneksi terputus. Periksa jaringan lalu coba lagi.'
            : 'Koneksi terputus.';
          const title = reason === 'full' ? 'Room penuh'
            : reason === 'not-found' ? 'Room tidak ditemukan'
            : (reason === 'host-left' || reason === 'bye') ? 'Host keluar'
            : 'Koneksi terputus';
          showConn(title, msg, reason !== 'full');
          renderAll();
        },
      });
    } catch (e) {
      o.status = { state: 'error', error: 'Koneksi online bermasalah.' };
      showConn('Koneksi terputus', 'Koneksi online bermasalah. Coba lagi.', true);
      renderAll();
    }
  }

  function copyText(text, okMsg) {
    const fallback = () => toast('Salin manual: ' + text);
    let p = null;
    try { p = W.navigator.clipboard && W.navigator.clipboard.writeText(text); } catch (e) { p = null; }
    if (p && typeof p.then === 'function') p.then(() => toast(okMsg), fallback);
    else fallback();
  }

  // ---------- event beranda ----------
  $('themes').addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-theme]');
    if (!b) return;
    if (mode === 'online') { if (online && online.role === 'host') hostCtx().act('theme', b.dataset.theme); return; }
    failFx(local.act(0, 'theme', b.dataset.theme));
  });
  $('levels').addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-lvl]');
    if (!b) return;
    if (mode === 'online') { if (online && online.role === 'host') hostCtx().act('level', b.dataset.lvl); return; }
    failFx(local.act(0, 'level', b.dataset.lvl));
  });
  // ---------- filter katalog ----------
  function bindFilterChip(boxId, attr, apply) {
    const box = $(boxId);
    if (!box) return;
    box.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('.chipbtn');
      if (!b || !b.dataset[attr]) return;
      apply(b.dataset[attr]);
      paintGames();
    });
  }
  bindFilterChip('cats', 'cat', v => { F.cat = v; });
  bindFilterChip('durs', 'dur', v => { F.dur = v; });
  bindFilterChip('modes-filter', 'fmode', v => { F.mode = F.mode === v ? 'all' : v; });

  const searchQ = $('searchQ');
  if (searchQ) searchQ.addEventListener('input', () => {
    F.q = String(searchQ.value || '').trim().toLowerCase();
    paintGames();
  });
  const searchClearBtn = $('searchClear');
  if (searchClearBtn) searchClearBtn.addEventListener('click', () => {
    F.q = '';
    if (searchQ) { searchQ.value = ''; searchQ.focus(); }
    paintGames();
  });
  const favOnlyBtn = $('favOnly');
  if (favOnlyBtn) favOnlyBtn.addEventListener('click', () => { F.fav = !F.fav; paintGames(); });
  const resetFilterBtn = $('resetFilter');
  if (resetFilterBtn) resetFilterBtn.addEventListener('click', resetFilters);

  $('games').addEventListener('click', e => {
    const infoBtn = e.target.closest && e.target.closest('[data-info]');
    if (infoBtn) { openDetail(infoBtn.dataset.info, infoBtn); return; }
    const favBtn = e.target.closest && e.target.closest('[data-fav]');
    if (favBtn) { toggleFav(favBtn.dataset.fav); return; }
    const b = e.target.closest && e.target.closest('[data-game]');
    if (!b) return;
    if (mode === 'online') { if (online && online.role === 'host') hostCtx().act('start', b.dataset.game); return; }
    const r = failFx(local.act(0, 'start', b.dataset.game));
    if (!r.ok) toast('Game belum bisa dimulai');
  });

  // ---------- sheet detail permainan ----------
  $('gdClose').addEventListener('click', closeDetail);
  $('gdPlay').addEventListener('click', playFromDetail);
  $('gdFav').addEventListener('click', () => {
    if (!detailId) return;
    toggleFav(detailId);
    paintDetail(detailId);
  });
  $('gameDetail').addEventListener('click', e => { if (e.target === $('gameDetail')) closeDetail(); });
  $('connBannerRetry').addEventListener('click', () => {
    if (online && online.role === 'guest') beginJoin(online.code, pendingJoin ? pendingJoin.name : $('oname').value);
    else if (pendingJoin) beginJoin(pendingJoin.code, pendingJoin.name);
    else toast('Belum ada room untuk disambung ulang');
  });
  $('back').addEventListener('click', () => {
    if (mode === 'online') {
      if (online && online.role === 'host') {
        const r = online.engine.act(0, 'menu');
        if (r && r.ok === false) toast('Belum bisa kembali ke beranda');
      }
      return;
    }
    failFx(local.act(0, 'menu'));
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

  $('createRoom').addEventListener('click', startHost);
  $('joinRoom').addEventListener('click', () => beginJoin($('jcode').value, $('oname').value));
  $('leaveRoom').addEventListener('click', leaveOnline);
  $('copyCode').addEventListener('click', () => { if (online) copyText(online.code, 'Kode disalin'); });
  $('copyLink').addEventListener('click', () => { if (online) copyText(W.location.origin + W.location.pathname + '#room=' + online.code, 'Link disalin'); });
  $('retryConn').addEventListener('click', () => {
    $('connModal').classList.add('hidden');
    if (online && online.role === 'guest') beginJoin(online.code, pendingJoin ? pendingJoin.name : $('oname').value);
    else if (pendingJoin) beginJoin(pendingJoin.code, pendingJoin.name);
    else leaveOnline();
  });
  $('leaveConn').addEventListener('click', leaveOnline);

  // ---------- owner (khusus mode satu perangkat) ----------
  let owner = false, clicks = 0, clickTimer = null;
  // Bukan keamanan sungguhan (hash ada di sisi klien), tapi setidaknya
  // percobaan tebak PIN dibatasi supaya tidak bisa di-brute-force iseng.
  const PIN_MAX_FAIL = 5, PIN_LOCK_MS = 30000;
  let pinFails = 0, pinLockUntil = 0;

  // ---------- dialog: ingat fokus, trap Tab, kembalikan fokus ----------
  let dialogReturnFocus = null;
  function activeDialog() {
    const ids = ['gameDetail', 'connModal', 'ownerModal', 'ownerPanel'];
    for (let i = 0; i < ids.length; i++) {
      const el = $(ids[i]);
      if (el && !el.classList.contains('hidden')) return el;
    }
    return null;
  }
  function rememberFocus(from) {
    if (dialogReturnFocus) return;
    const a = from || D.activeElement;
    if (a && a !== D.body && D.contains(a)) dialogReturnFocus = a;
  }
  function restoreFocus() {
    const el = dialogReturnFocus;
    dialogReturnFocus = null;
    if (el && D.contains(el) && typeof el.focus === 'function') { try { el.focus(); } catch (e) {} }
  }
  function dialogFocusables(root) {
    return Array.prototype.slice.call(root.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'))
      .filter(el => !el.disabled && !el.classList.contains('hidden') && !(el.closest && el.closest('.hidden')));
  }

  function gate() {
    rememberFocus();
    if (owner) $('ownerPanel').classList.remove('hidden');
    else { $('ownerModal').classList.remove('hidden'); $('pin').focus(); }
  }
  function closeOwnerModal() { $('ownerModal').classList.add('hidden'); $('pin').value = ''; restoreFocus(); }
  function closeOwnerPanel() { $('reset').textContent = 'Reset hasil'; $('ownerPanel').classList.add('hidden'); restoreFocus(); }

  async function unlock() {
    const now = Date.now();
    if (now < pinLockUntil) {
      toast('Tunggu ' + Math.ceil((pinLockUntil - now) / 1000) + ' detik lagi');
      return;
    }
    const val = $('pin').value;
    if (!W.crypto || !W.crypto.subtle) { toast('Kunci butuh HTTPS/localhost (crypto.subtle tidak tersedia)'); return; }
    let hex = '';
    try {
      const buf = await W.crypto.subtle.digest('SHA-256', new W.TextEncoder().encode(val));
      hex = [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
    } catch (e) { failPin(); return; }
    if (hex !== PIN_HASH) { failPin(); return; }
    pinFails = 0;
    pinLockUntil = 0;
    owner = true;
    $('pin').value = '';
    closeOwnerModal();
    $('ownerPanel').classList.remove('hidden');
  }

  function failPin() {
    pinFails++;
    if (pinFails >= PIN_MAX_FAIL) {
      pinFails = 0;
      pinLockUntil = Date.now() + PIN_LOCK_MS;
      $('pin').value = '';
      toast('Kode salah ' + PIN_MAX_FAIL + ' kali. Tunggu ' + Math.round(PIN_LOCK_MS / 1000) + ' detik');
      return;
    }
    toast('Kode salah');
  }
  $('unlock').addEventListener('click', unlock);
  $('pin').addEventListener('keydown', e => { if (e.key === 'Enter') unlock(); });
  $('closeOwner').addEventListener('click', closeOwnerModal);
  $('closePanel').addEventListener('click', closeOwnerPanel);

  const elLogo = D.querySelector('.logo');
  function logoTap() {
    clicks++;
    clearTimeout(clickTimer);
    clickTimer = setTimeout(() => { clicks = 0; }, 4000);
    if (clicks >= 5) { clicks = 0; clearTimeout(clickTimer); gate(); }
  }
  elLogo.addEventListener('click', logoTap);
  // Logo sudah role="button" + tabindex="0": harus bisa dipicu keyboard juga.
  elLogo.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); logoTap(); }
  });

  function afterOwnerChange() {
    syncFromLocal();
    lastSnap = snapLocal();
    combo = 0; comboBest = 0;
    try { paintCombo(); } catch (e) {}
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

  // ---------- hash: #kita-berdua & #room=KODE ----------
  function route() {
    const h = W.location.hash || '';
    if (h === '#kita-berdua') { if (mode === 'local') gate(); return; }
    if (h.indexOf('#room=') === 0) {
      const code = h.slice(6).trim().toUpperCase();
      setMode('online');
      if (!online && /^[A-Z0-9]{1,8}$/.test(code)) {
        $('jcode').value = code;
        const oname = $('oname');
        if (oname && !oname.value && S.myname) oname.value = S.myname;
        if (oname) oname.focus();
      }
    }
  }

  // ---------- kontrol interaktif: suara, timer, dark, surprise, reaksi, keyboard ----------
  const elSound = $('soundToggle'), elTimer = $('timerToggle'), elDark = $('darkToggle'), elSurprise = $('surprise'), elReacts = $('reacts');
  if (elSound) elSound.addEventListener('click', () => {
    S.muted = !S.muted;
    FX.setMuted(S.muted);
    save();
    paintToggles();
    if (!S.muted) { try { FX.sound('click'); } catch (e) {} }
    toast(S.muted ? '🔕 Suara dimatikan' : '🔊 Suara nyala');
  });
  if (elTimer) elTimer.addEventListener('click', () => {
    S.timer = !S.timer;
    save();
    paintToggles();
    if (S.timer) { startTimer(); toast('⏱️ Timer 30 detik aktif'); }
    else { stopTimer(); toast('Timer dimatikan'); }
  });
  if (elDark) elDark.addEventListener('click', () => {
    S.dark = !S.dark;
    save();
    paintToggles();
    try { FX.sound('pop'); } catch (e) {}
    toast(S.dark ? '🌙 Mode gelap nyala' : '☀️ Mode terang nyala');
  });
  if (elSurprise) elSurprise.addEventListener('click', surprise);
  if (elReacts) elReacts.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('[data-react]');
    if (!b) return;
    try { FX.floatEmoji(b.dataset.react); FX.sound('pop'); FX.vibrate(10); } catch (err) {}
  });

  // bunyi klik untuk semua tombol
  D.addEventListener('click', e => {
    const b = e.target && e.target.closest && e.target.closest('button');
    if (!b) return;
    try { FX.sound('click'); } catch (err) {}
  });

  // shortcut keyboard: 1-9 pilih opsi, Enter lanjut
  D.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // Dialog terbuka: Tab berputar di dalam dialog, Escape menutup.
    const dlg = activeDialog();
    if (dlg) {
      if (e.key === 'Tab') {
        const f = dialogFocusables(dlg);
        if (f.length) {
          const first = f[0], last = f[f.length - 1];
          const cur = D.activeElement;
          const inside = dlg.contains(cur);
          if (e.shiftKey && (cur === first || !inside)) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && (cur === last || !inside)) { e.preventDefault(); first.focus(); }
        }
        return;
      }
      if (e.key === 'Escape') {
        if (dlg.id === 'gameDetail') { closeDetail(); return; }
        if (dlg.id === 'ownerModal') { closeOwnerModal(); return; }
        if (dlg.id === 'ownerPanel') { closeOwnerPanel(); return; }
      }
    }
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') return;
    const play = $('play');
    if (!play || play.classList.contains('hidden')) return;
    if (e.key >= '1' && e.key <= '9') {
      const btns = [...$('gameBody').querySelectorAll('.choices button')];
      const b = btns[parseInt(e.key, 10) - 1];
      if (b) { e.preventDefault(); b.click(); }
      return;
    }
    if (e.key === 'Enter') {
      const btns = [...$('gameBody').querySelectorAll('.choices button')];
      const b = btns.find(x => !x.disabled && !/kunci|buka|jawaban|reset|yakin/i.test(x.textContent || ''));
      if (b) { e.preventDefault(); b.click(); }
    }
  });

  // ---------- mulai ----------
  buildHome();
  // isi slot ilustrasi (hero & empty state) dari aset vektor
  [...D.querySelectorAll('[data-art]')].forEach(el => {
    const kind = el.getAttribute('data-art');
    try {
      if (kind === 'hero') el.innerHTML = ART.heroArt();
      else if (kind === 'empty') el.innerHTML = ART.emptyArt('search');
      else if (kind === 'brand') el.innerHTML = ART.brandMark();
    } catch (e) { /* aset opsional: jangan gagalkan boot */ }
  });

  $('p1').value = S.names[0];
  $('p2').value = S.names[1];
  $('anniv').value = S.anniv;
  $('oname').value = S.myname || '';
  renderAll();
  try { renderBadges(); paintToggles(); } catch (e) {}
  route();
  W.addEventListener('hashchange', route);

  W.DUA_APP = {
    local, gate, toast, renderView, renderAll, setMode,
    openDetail, closeDetail,
    setOwner(v) { owner = !!v; },
    get mode() { return mode; },
    get owner() { return owner; },
    get online() { return online; },
    get detail() { return detailId; },
  };
})(window, document);
