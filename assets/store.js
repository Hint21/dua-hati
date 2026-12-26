/* DUA HATI — penyimpanan lokal berversi (Tahap 9).
   Semua aturan baca/tulis data profil ada di sini supaya bisa diuji tanpa DOM:
   - parse(raw)  : JSON lama (v0/v1) atau objek → data v2 yang sudah bersih
   - serialize(S): data → teks JSON
   - addResult(S, info): catat satu permainan selesai (statistik + log)
   - tick(o)     : satu detak timer 30 detik (jeda saat tab tersembunyi/dialog)
   - motionOk(m) : hormati prefers-reduced-motion

   Versi 2 menambah `stat` (sesi/menang/seri/kompak), `log` (riwayat
   terstruktur), `fav`, dan field `v`. Data lama tidak dibuang: larik `hist`
   teks tetap dipakai untuk tampilan riwayat, hanya saja belum punya
   pemenang terstruktur, jadi statistik mulai dihitung sejak versi 2. */
(function (W) {
  'use strict';

  const VERSION = 2;
  const KEY = 'duahati';
  const MAX_NAME = 18, MAX_HIST = 10, MAX_LOG = 20, MAX_BADGES = 60,
    MAX_PLAYED = 60, MAX_FAV = 80, MAX_TEXT = 120, MAX_KEY = 40;

  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const arr = v => Array.isArray(v) ? v : [];
  const str = (v, max) => String(v == null ? '' : v).slice(0, max || MAX_TEXT);
  const num = v => (typeof v === 'number' && isFinite(v)) ? v : 0;
  // Skor bisa datang sebagai teks dari adapter lama ('1'): tetap dihitung.
  const pt = v => {
    const n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : 0;
  };
  const count = v => {
    const n = typeof v === 'number' ? Math.floor(v) : parseInt(v, 10);
    return (isFinite(n) && n > 0) ? n : 0;
  };

  function base() {
    return {
      v: VERSION,
      names: ['Pemain 1', 'Pemain 2'],
      scores: [0, 0],
      rounds: 0,
      hist: [],
      log: [],
      anniv: '',
      lvl: 'ringan',
      theme: 'mix',
      myname: '',
      muted: false,
      dark: false,
      timer: false,
      badges: [],
      played: {},
      fav: [],
      stat: { sesi: 0, menang: [0, 0], seri: 0, koop: 0 }
    };
  }

  // Bersihkan data apa pun menjadi bentuk v2. Inilah migrasinya: field yang
  // belum ada diisi bawaan, tipe yang salah dibuang, isi berlebih dipotong.
  function upgrade(obj) {
    const raw = isObj(obj) ? obj : {};
    const S = base();

    S.v = VERSION;
    S.names = [0, 1].map(p => str(arr(raw.names)[p], MAX_NAME) || 'Pemain ' + (p + 1));
    S.scores = [0, 1].map(p => num(arr(raw.scores)[p]));
    S.rounds = num(raw.rounds);
    S.hist = arr(raw.hist).slice(0, MAX_HIST).map(h => str(h, MAX_TEXT));
    S.anniv = typeof raw.anniv === 'string' ? raw.anniv : '';
    S.lvl = raw.lvl === 'berani' ? 'berani' : 'ringan';
    S.theme = str(raw.theme, MAX_KEY) || 'mix';
    S.myname = str(raw.myname, MAX_NAME);
    S.muted = !!raw.muted;
    S.dark = !!raw.dark;
    S.timer = !!raw.timer;

    S.badges = arr(raw.badges)
      .filter(x => typeof x === 'string' && x)
      .map(x => str(x, MAX_KEY))
      .slice(0, MAX_BADGES);

    S.fav = arr(raw.fav)
      .filter(x => typeof x === 'string' && x)
      .map(x => str(x, MAX_KEY))
      .slice(0, MAX_FAV);

    // `played`: hitungan main per game + kunci `theme:<id>` + `_end`.
    if (isObj(raw.played)) {
      Object.keys(raw.played).slice(0, MAX_PLAYED).forEach(k => {
        const n = count(raw.played[k]);
        if (n > 0) S.played[str(k, MAX_KEY)] = Math.min(n, 100000);
      });
    }

    // `log`: riwayat terstruktur. Entri teks lama (kalau ada) diabaikan karena
    // tidak punya pemenang; larik `hist` tetap menampilkannya.
    S.log = arr(raw.log).filter(isObj).slice(0, MAX_LOG).map(e => ({
      at: str(e.at, 32),
      game: str(e.game, MAX_KEY),
      title: str(e.title, 60),
      skor: [0, 1].map(p => num(arr(e.skor)[p])),
      res: str(e.res, MAX_TEXT),
      seri: !!e.seri
    }));

    const st = isObj(raw.stat) ? raw.stat : {};
    S.stat = {
      sesi: Math.min(count(st.sesi), 1000000),
      menang: [0, 1].map(p => Math.min(count(arr(st.menang)[p]), 1000000)),
      seri: Math.min(count(st.seri), 1000000),
      koop: Math.min(count(st.koop), 1000000)
    };
    return S;
  }

  // Terima teks JSON (boleh rusak) atau objek. `opts.themes` = daftar id tema
  // yang sah; tema tak dikenal dikembalikan ke 'mix'.
  function parse(raw, opts) {
    const o = opts || {};
    let obj = raw;
    if (typeof raw === 'string') {
      try { obj = raw ? JSON.parse(raw) : null; } catch (e) { obj = null; }
    }
    const S = upgrade(obj);
    const themes = Array.isArray(o.themes) ? o.themes : null;
    if (themes && themes.length && themes.indexOf(S.theme) === -1) S.theme = 'mix';
    if (themes && themes.length && themes.indexOf(S.theme) === -1) S.theme = themes[0];
    return S;
  }

  function serialize(S) {
    try { return JSON.stringify(isObj(S) ? S : base()); }
    catch (e) { return JSON.stringify(base()); }
  }

  // Catat satu permainan yang selesai: statistik, log terstruktur, dan
  // kembalikan pemenang (-1 = seri) untuk dipakai layar hasil.
  function addResult(S, info) {
    const i = isObj(info) ? info : {};
    const t = isObj(S) ? S : base();
    if (!isObj(t.stat)) t.stat = base().stat;
    if (!Array.isArray(t.log)) t.log = [];
    const got = [0, 1].map(p => pt(arr(i.got)[p]));
    const seri = got[0] === got[1];
    const menang = seri ? -1 : (got[0] > got[1] ? 0 : 1);
    const game = str(i.game, MAX_KEY);
    const title = str(i.title, 60) || game;

    t.stat.sesi = count(t.stat.sesi) + 1;
    if (seri) t.stat.seri = count(t.stat.seri) + 1;
    else t.stat.menang[menang] = count(arr(t.stat.menang)[menang]) + 1;
    if (got[0] > 0 && got[1] > 0) t.stat.koop = count(t.stat.koop) + 1;

    t.log.unshift({
      at: str(i.at, 32), game: game, title: title,
      skor: got, res: str(i.result, MAX_TEXT), seri: seri
    });
    t.log = t.log.slice(0, MAX_LOG);
    return { seri: seri, menang: menang, skor: got };
  }

  // Satu detak timer. Tab tersembunyi (`hidden`) atau dialog terbuka
  // (`overlay`) tidak memotong waktu — kartu tidak boleh terlewat tanpa
  // sempat dibaca. kind: 'out' | 'idle' | 'tick' | 'low'.
  function tick(o) {
    const s = isObj(o) ? o : {};
    const left = Math.min(count(s.left), 999);
    if (left <= 0) return { left: 0, kind: 'out' };
    if (s.hidden || s.overlay) return { left: left, kind: 'idle' };
    const next = left - 1;
    if (next <= 0) return { left: 0, kind: 'out' };
    return { left: next, kind: next <= 10 ? 'low' : 'tick' };
  }

  function fmt(left) {
    const n = Math.min(count(left), 999);
    return '0:' + (n < 10 ? '0' : '') + n;
  }

  // prefers-reduced-motion: matikan konfeti/animasi besar.
  function motionOk(media) {
    return !(media && media.matches);
  }

  W.DuaStore = {
    VERSION, KEY, MAX_HIST, MAX_LOG,
    base, upgrade, parse, serialize, addResult, tick, fmt, motionOk
  };
})(typeof window !== 'undefined' ? window : globalThis);
