(function (W) {
  'use strict';
  const DEAL = 10, MEM_LOCK = 800, NAME_MAX = 18, ANSWER_MAX = 120, FORCE_MAX = 160;
  const LVLS = ['ringan', 'berani'];
  const OK = { ok: true };
  const fail = error => ({ ok: false, error });

  const content = () => W.DUA_CONTENT || {};
  const games = () => W.DUA_GAMES || {};
  const themeIds = () => (W.DUA_THEMES || []).map(t => t.id);
  // Game dengan aturan sendiri (Tahap 5+) mendaftar di DUA_PLUGINS. Engine lama
  // tidak berubah: fase 'plugin' hanya diteruskan ke aturan yang mendaftar.
  const pluginFor = key => {
    const P = W.DUA_PLUGINS;
    return P && typeof P.get === 'function' ? P.get(key) : null;
  };
  const name = (v, d) => String(v == null ? '' : v).trim().slice(0, NAME_MAX) || d;

  const shuffle = (arr, rng) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };

  function pool(game, theme, lvl) {
    const c = content(), k = lvl === 'berani' ? 'b' : 'r';
    if (theme === 'mix') {
      let out = [];
      Object.keys(c).forEach(id => {
        const p = c[id] && c[id][game] && c[id][game][k];
        if (Array.isArray(p)) out = out.concat(p);
      });
      return out;
    }
    const t = c[theme];
    return t && t[game] && Array.isArray(t[game][k]) ? t[game][k] : [];
  }

  function buildDeck(game, theme, lvl, rng) {
    // Tema "mix" menggabungkan semua tema, jadi satu kartu bisa ada di beberapa tema.
    // Buang kembarannya supaya satu ronde tidak menanyakan hal yang sama dua kali.
    const seen = new Set();
    const unique = pool(game, theme, lvl).filter(c => {
      if (seen.has(c)) return false;
      seen.add(c);
      return true;
    });
    return shuffle(unique, rng).slice(0, DEAL);
  }

  function buildMem(theme, rng) {
    const c = content();
    let src = c[theme];
    if (!src) {
      const ids = Object.keys(c);
      if (!ids.length) return [];
      src = c[ids[Math.floor(rng() * ids.length)]];
    }
    const em = Array.isArray(src.mem) ? src.mem.slice(0, 8) : [];
    return shuffle(em.concat(em), rng);
  }

  function createSession(opts) {
    opts = opts || {};
    const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
    const timeout = typeof opts.timeout === 'function' ? opts.timeout : (fn, ms) => setTimeout(fn, ms);
    const onChange = typeof opts.onChange === 'function' ? opts.onChange : null;
    const inNames = Array.isArray(opts.names) ? opts.names : [];
    const inScores = Array.isArray(opts.scores) ? opts.scores : [];

    const s = {
      mode: opts.mode === 'online' ? 'online' : 'local',
      names: [name(inNames[0], 'Pemain 1'), name(inNames[1], 'Pemain 2')],
      theme: themeIds().includes(opts.theme) ? opts.theme : 'mix',
      lvl: LVLS.includes(opts.lvl) ? opts.lvl : 'ringan',
      game: null, deck: [], i: 0, turn: 0, got: [0, 0],
      scores: [0, 1].map(k => (typeof inScores[k] === 'number' && isFinite(inScores[k]) ? inScores[k] : 0)),
      rounds: typeof opts.rounds === 'number' && isFinite(opts.rounds) ? opts.rounds : 0,
      hist: Array.isArray(opts.hist) ? opts.hist.slice(0, 10).map(String) : [],
      phase: 'menu', picks: [null, null], secret: '', card: '', mem: null, forced: '', result: '',
      plugin: null, pstate: null, pctx: null,
    };

    const currentCard = () => s.forced || s.card;
    const displayCard = () => {
      const t = currentCard();
      return s.game === 'truth' ? t.replace(/^J:/, 'Jujur: ').replace(/^T:/, 'Tantangan: ') : t;
    };

    function toMenu() {
      s.phase = 'menu'; s.game = null; s.deck = []; s.i = 0; s.turn = 0; s.got = [0, 0];
      s.picks = [null, null]; s.secret = ''; s.card = ''; s.mem = null; s.result = '';
      s.plugin = null; s.pstate = null; s.pctx = null;
    }

    function startCard() {
      s.card = s.deck[s.i] || '';
      s.picks = [null, null];
      s.secret = '';
      const g = s.game;
      s.phase = g === 'quiz' ? 'quizAnswer' : (g === 'rather' || g === 'this' || g === 'likely') ? 'pick' : 'prompt';
    }

    function end(override) {
      const res = typeof override === 'string' && override.trim()
        ? override.trim()
        : s.got[0] === s.got[1] ? 'Seri, kalian kompak!' : s.names[s.got[0] > s.got[1] ? 0 : 1] + ' menang!';
      s.result = res;
      const meta = games()[s.game];
      const title = meta ? meta.title : s.game;
      const date = new Date().toLocaleDateString('id-ID');
      s.hist = [`${title}: ${s.got[0]}-${s.got[1]} (${date}) — ${res}`, ...s.hist].slice(0, 10);
      s.phase = 'end';
    }

    function nextCard() {
      s.forced = '';
      s.i++;
      s.turn = 1 - s.turn;
      if (s.i >= s.deck.length) return end();
      startCard();
    }

    // Konteks yang dibagikan ke aturan plugin. Semua perubahan skor lewat sini
    // supaya s.got, s.scores, dan s.rounds tetap konsisten dengan layar hasil.
    function pluginCtx() {
      return {
        rng: rng,
        timeout: timeout,
        names: () => s.names.slice(),
        theme: () => s.theme,
        lvl: () => s.lvl,
        arcade: W.DUA_ARCADE || {},
        content: content(),
        addPoint: (p, n) => { const k = n == null ? 1 : n; s.got[p] += k; s.scores[p] += k; },
        addRound: () => { s.rounds++; },
        finish: text => { end(text); },
        changed: () => { if (onChange) onChange(); }
      };
    }

    function startGame(key) {
      s.game = key; s.i = 0; s.turn = 0; s.got = [0, 0];
      s.picks = [null, null]; s.secret = ''; s.card = ''; s.result = '';
      const pl = pluginFor(key);
      if (pl) {
        s.deck = []; s.mem = null; s.forced = '';
        s.plugin = pl;
        s.pctx = pluginCtx();
        s.pstate = pl.init(s.pctx);
        s.phase = 'plugin';
        return;
      }
      s.plugin = null; s.pstate = null; s.pctx = null;
      if (key === 'memory') {
        const vals = buildMem(s.theme, rng);
        s.deck = [];
        s.mem = { vals, st: vals.map(() => 0), lock: false };
        s.phase = 'mem';
      } else {
        s.mem = null;
        s.deck = buildDeck(key, s.theme, s.lvl, rng);
        startCard();
      }
    }

    function flip(p, idx) {
      if (p !== s.turn) return fail('bukan giliranmu');
      const mem = s.mem;
      if (!mem || mem.lock) return fail('kartu sedang ditutup');
      if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx >= mem.st.length) return fail('kartu tidak valid');
      if (mem.st[idx] !== 0) return fail('kartu sudah terbuka');
      mem.st[idx] = 1;
      const open = [];
      for (let k = 0; k < mem.st.length; k++) if (mem.st[k] === 1) open.push(k);
      if (open.length < 2) return OK;
      const a = open[0], b = open[1];
      if (mem.vals[a] === mem.vals[b]) {
        mem.st[a] = 2; mem.st[b] = 2;
        s.got[p]++; s.scores[p]++; s.rounds++;
        if (mem.st.every(x => x === 2)) end();
        return OK;
      }
      mem.lock = true;
      timeout(() => {
        if (s.mem !== mem || s.phase !== 'mem') return;
        for (let k = 0; k < mem.st.length; k++) if (mem.st[k] === 1) mem.st[k] = 0;
        mem.lock = false;
        s.turn = 1 - s.turn;
        if (onChange) onChange();
      }, MEM_LOCK);
      return OK;
    }

    function handle(p, action, value) {
      if (action === 'menu' || action === 'names' || action === 'guestName') {
        if (p !== 0) return fail('hanya host');
        if (action === 'menu') { toMenu(); return OK; }
        if (action === 'names') {
          if (!Array.isArray(value) || value.length !== 2) return fail('nama tidak valid');
          s.names = [name(value[0], 'Pemain 1'), name(value[1], 'Pemain 2')];
          return OK;
        }
        s.names[1] = name(value, 'Pemain 2');
        return OK;
      }

      if (s.phase === 'plugin') {
        if (!s.plugin || !s.pstate) return fail('permainan belum siap');
        const r = s.plugin.handle(s.pstate, p, action, value, s.pctx);
        if (r && r.ok === false) return fail(r.error || 'aksi tidak tersedia');
        return OK;
      }

      if (s.phase === 'menu') {
        if (p !== 0) return fail('hanya host');
        if (action === 'theme') {
          if (!themeIds().includes(value)) return fail('tema tidak dikenal');
          s.theme = value; return OK;
        }
        if (action === 'level') {
          if (!LVLS.includes(value)) return fail('level tidak dikenal');
          s.lvl = value; return OK;
        }
        if (action === 'start') {
          if (typeof value !== 'string' || !games()[value]) return fail('game tidak dikenal');
          startGame(value); return OK;
        }
        return fail('aksi tidak tersedia');
      }

      if (s.phase === 'end') {
        if (p !== 0) return fail('hanya host');
        if (action === 'again') { startGame(s.game); return OK; }
        return fail('aksi tidak tersedia');
      }

      if (s.phase === 'prompt') {
        if (p !== s.turn) return fail('bukan giliranmu');
        if (action === 'done') { s.got[p]++; s.scores[p]++; nextCard(); return OK; }
        if (action === 'skip') { nextCard(); return OK; }
        return fail('aksi tidak tersedia');
      }

      if (s.phase === 'quizAnswer') {
        if (p !== s.turn) return fail('bukan giliranmu');
        if (action !== 'answer') return fail('aksi tidak tersedia');
        if (typeof value !== 'string') return fail('jawaban tidak valid');
        const text = value.trim();
        if (!text) return fail('jawaban kosong');
        if (text.length > ANSWER_MAX) return fail('jawaban terlalu panjang');
        s.secret = text; s.phase = 'quizGuess';
        return OK;
      }

      if (s.phase === 'quizGuess') {
        if (p !== 1 - s.turn) return fail('bukan giliranmu');
        if (action !== 'reveal') return fail('aksi tidak tersedia');
        s.phase = 'quizReveal';
        return OK;
      }

      if (s.phase === 'quizReveal') {
        if (p !== 1 - s.turn) return fail('bukan giliranmu');
        if (action === 'correct') { s.got[p]++; s.scores[p]++; nextCard(); return OK; }
        if (action === 'wrong') { nextCard(); return OK; }
        return fail('aksi tidak tersedia');
      }

      if (s.phase === 'pick') {
        if (action !== 'pick') return fail('aksi tidak tersedia');
        if (typeof value !== 'number' || (value !== 0 && value !== 1)) return fail('pilihan tidak valid');
        if (s.picks[p] !== null) return fail('sudah memilih');
        s.picks[p] = value;
        if (s.picks[0] !== null && s.picks[1] !== null) {
          if (s.picks[0] === s.picks[1]) { s.got[0]++; s.got[1]++; s.scores[0]++; s.scores[1]++; }
          s.phase = 'reveal';
        }
        return OK;
      }

      if (s.phase === 'reveal') {
        if (p !== 0) return fail('hanya host');
        if (action !== 'next') return fail('aksi tidak tersedia');
        nextCard();
        return OK;
      }

      if (s.phase === 'mem') {
        if (action !== 'flip') return fail('aksi tidak tersedia');
        return flip(p, value);
      }

      return fail('aksi tidak tersedia');
    }

    function act(p, action, value) {
      if (p !== 0 && p !== 1) return fail('pemain tidak dikenal');
      if (typeof action !== 'string') return fail('aksi tidak dikenal');
      const r = handle(p, action, value);
      if (!r.ok) return r;
      if (onChange) onChange();
      return OK;
    }

    function pickOptions() {
      if (s.game === 'likely') return s.names.slice();
      const parts = currentCard().split('/');
      return parts.length === 2 ? [parts[0].trim(), parts[1].trim()] : [currentCard(), 'Tidak'];
    }

    function viewFor(p) {
      const host = p === 0;
      const meta = s.game ? games()[s.game] : null;
      const v = {
        phase: s.phase, game: s.game, gameTitle: meta ? meta.title : '', emoji: meta ? meta.emoji : '',
        desc: meta ? meta.desc : '', prompt: '', kind: 'waiting', choices: [], note: '', wait: '', waiting: true,
        canFlip: false, memory: null,
        names: s.names.slice(), scores: s.scores.slice(), rounds: s.rounds, hist: s.hist.slice(),
        theme: s.theme, lvl: s.lvl, turn: s.turn, turnTag: '', progress: '', result: '',
      };

      // Fase plugin: tampilan sepenuhnya disusun aturan permainan. Engine hanya
      // menambal identitas sesi supaya adapter tidak perlu menyentuh state inti.
      if (s.phase === 'plugin' && s.plugin && typeof s.plugin.view === 'function') {
        const part = s.plugin.view(s.pstate, p, s.pctx) || {};
        Object.keys(part).forEach(k => { if (part[k] !== undefined) v[k] = part[k]; });
        if (v.wait && !v.prompt) v.prompt = v.wait;
        return v;
      }

      const set = (kind, choices) => { v.kind = kind; v.waiting = false; v.choices = choices || []; };

      if (s.phase === 'end') { v.progress = 'Selesai'; v.turnTag = 'Selesai'; }
      else if (s.phase !== 'menu') {
        v.progress = s.phase === 'mem' ? `Skor ${s.got[0]} - ${s.got[1]}` : `Kartu ${s.i + 1} dari ${s.deck.length}`;
        const actor = (s.phase === 'quizGuess' || s.phase === 'quizReveal') ? 1 - s.turn : s.turn;
        v.turnTag = 'Giliran: ' + s.names[actor];
      }

      if (s.phase === 'menu') {
        if (host) set('menu');
        else v.wait = 'Menunggu host memilih permainan…';
        return v;
      }

      if (s.phase === 'prompt') {
        v.prompt = displayCard();
        if (p === s.turn) set('choices', [{ label: 'Selesai', action: 'done', value: null }, { label: 'Lewati', action: 'skip', value: null }]);
        else v.wait = 'Menunggu giliran ' + s.names[s.turn] + '…';
        return v;
      }

      if (s.phase === 'quizAnswer') {
        if (p === s.turn) {
          v.prompt = currentCard();
          set('input', [{ label: 'Kunci jawaban', action: 'answer', value: null }]);
        } else {
          v.prompt = 'Menunggu ' + s.names[s.turn] + ' menulis jawaban…';
          v.wait = v.prompt;
        }
        return v;
      }

      if (s.phase === 'quizGuess') {
        const guesser = 1 - s.turn;
        v.prompt = s.names[guesser] + ', ucapkan tebakanmu: ' + currentCard();
        if (p === guesser) set('choices', [{ label: 'Sudah menebak, buka jawaban', action: 'reveal', value: null }]);
        else v.wait = 'Menunggu ' + s.names[guesser] + ' menebak…';
        return v;
      }

      if (s.phase === 'quizReveal') {
        const guesser = 1 - s.turn;
        v.prompt = 'Jawabannya: ' + s.secret;
        if (p === guesser) set('choices', [{ label: 'Tebakan cocok', action: 'correct', value: null }, { label: 'Belum cocok', action: 'wrong', value: null }]);
        else v.wait = 'Menunggu ' + s.names[guesser] + ' menilai tebakan…';
        return v;
      }

      if (s.phase === 'pick') {
        v.prompt = s.game === 'likely' ? 'Siapa yang lebih mungkin: ' + currentCard() : 'Pilih yang mana?';
        if (s.picks[p] !== null) v.wait = 'Kamu sudah memilih. Menunggu ' + s.names[1 - p] + '…';
        else set('choices', pickOptions().map((label, idx) => ({ label: String(label), action: 'pick', value: idx })));
        return v;
      }

      if (s.phase === 'reveal') {
        const opts = pickOptions(), x = s.picks[0], y = s.picks[1], same = x === y;
        if (s.game === 'likely') {
          v.prompt = same
            ? 'Kompak! Siapa yang lebih mungkin: ' + currentCard() + ' → ' + s.names[x]
            : 'Beda: ' + s.names[x] + ' vs ' + s.names[y];
        } else {
          v.prompt = same ? 'Kompak! ' + opts[x] : 'Beda: ' + opts[x] + ' vs ' + opts[y];
        }
        if (host) set('choices', [{ label: 'Lanjut', action: 'next', value: null }]);
        else v.wait = 'Menunggu host melanjutkan…';
        return v;
      }

      if (s.phase === 'mem') {
        v.kind = 'memory'; v.waiting = false;
        v.canFlip = p === s.turn && !s.mem.lock;
        v.memory = s.mem.st.map((state, idx) => ({ label: state ? s.mem.vals[idx] : '♡', state }));
        if (p !== s.turn) v.wait = 'Menunggu giliran ' + s.names[s.turn] + '…';
        else if (s.mem.lock) v.wait = 'Belum cocok, kartu ditutup sebentar…';
        return v;
      }

      if (s.phase === 'end') {
        v.prompt = s.result; v.result = s.result;
        if (host) set('choices', [{ label: 'Main lagi', action: 'again', value: null }, { label: 'Ganti game', action: 'menu', value: null }]);
        else v.wait = 'Menunggu host memilih…';
        return v;
      }

      return v;
    }

    function setForced(text) {
      s.forced = String(text == null ? '' : text).trim().slice(0, FORCE_MAX);
    }

    return { s, act, viewFor, setForced };
  }

  W.DuaEngine = { createSession, DEAL };
})(typeof window !== 'undefined' ? window : globalThis);
