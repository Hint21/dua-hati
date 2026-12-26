/* Badminton Duel — fisika kok langkah tetap 1/60, best-of-three 11 poin.
   Semua gerak memakai dt tetap supaya hasilnya sama di HP cepat maupun lambat. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS;
  if (!R || !P) return;

  const COURT = { w: 100, h: 60 };
  const R_KOK = 1.6;
  const PAD_H = 14, PAD_X = 3;
  const G = 34;              // gravitasi kok (satuan/detik^2)
  const V0 = 62;             // kecepatan servis
  const VMAX = 150;          // batas kecepatan biar tidak menembus pemukul
  const WALL = 0.9;          // pantulan dinding atas/bawah
  const PAD_BOUNCE = 1.05;   // tiap pukulan sedikit mempercepat kok
  const DT = 1 / 60;
  const SET_POIN = 11, SET_MENANG = 2;
  const STEP_MAX = 30;       // satu aksi tick maksimal 30 langkah (0,5 detik)

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // Loop gambar: hanya host/HP lokal (pemain 0) yang memajukan waktu, dan
  // hanya selama rally berjalan. Tamu menerima snapshot 15 Hz dari host.
  let loopOn = false;
  function tickLoop(ctx) {
    if (!loopOn) return;
    const r = ctx.act('tick', 1);
    if (r && r.ok === false) { loopOn = false; return; }   // game sudah berganti
    W.requestAnimationFrame(() => tickLoop(ctx));
  }
  function startLoop(ctx) {
    if (loopOn || W.DUA_NO_AUTO_LOOP || typeof W.requestAnimationFrame !== 'function') return;
    loopOn = true;
    W.requestAnimationFrame(() => tickLoop(ctx));
  }
  function stopLoop() { loopOn = false; }

  function padY(st, p) { return st.pad[p]; }

  // Servis: arah tetap ke lawan, sudut deterministik dari jumlah tick (bukan acak).
  function serve(st, ctx) {
    const p = st.server;
    const arah = p === 0 ? 1 : -1;
    st.kok.x = p === 0 ? PAD_X + 4 : COURT.w - PAD_X - 4;
    st.kok.y = clamp(st.pad[p], R_KOK + 2, COURT.h - R_KOK - 2);
    st.kok.vx = arah * V0;
    st.kok.vy = ((st.ticks % 7) - 3) * 7;
    st.mode = 'rally';
    st.last = ctx.names()[p] + ' melakukan servis.';
  }

  // Satu langkah fisika 1/60 detik. Mengembalikan null atau teks kejadian.
  function step(st, ctx) {
    st.ticks++;
    const k = st.kok;
    k.x += k.vx * DT;
    k.y += k.vy * DT;
    k.vy += G * DT;

    if (k.y < R_KOK) { k.y = R_KOK; k.vy = Math.abs(k.vy) * WALL; }
    if (k.y > COURT.h - R_KOK) { k.y = COURT.h - R_KOK; k.vy = -Math.abs(k.vy) * WALL; }

    if (k.vx < 0) {
      const px = PAD_X;
      if (k.x - R_KOK <= px + 0.6 && k.x > px - 3 && Math.abs(k.y - st.pad[0]) <= PAD_H / 2 + R_KOK) {
        k.x = px + 0.6 + R_KOK;
        k.vx = Math.min(VMAX, Math.abs(k.vx) * PAD_BOUNCE);
        k.vy += (k.y - st.pad[0]) * 4;
        st.rally++;
        return null;
      }
      if (k.x < -4) return point(st, ctx, 1);
    }
    if (k.vx > 0) {
      const px = COURT.w - PAD_X;
      if (k.x + R_KOK >= px - 0.6 && k.x < px + 3 && Math.abs(k.y - st.pad[1]) <= PAD_H / 2 + R_KOK) {
        k.x = px - 0.6 - R_KOK;
        k.vx = -Math.min(VMAX, Math.abs(k.vx) * PAD_BOUNCE);
        k.vy += (k.y - st.pad[1]) * 4;
        st.rally++;
        return null;
      }
      if (k.x > COURT.w + 4) return point(st, ctx, 0);
    }
    if (st.rally > 90) {           // rally terlalu panjang: kok dianggap mati
      return point(st, ctx, 1 - st.server);
    }
    return null;
  }

  function point(st, ctx, w) {
    const names = ctx.names();
    st.skor[w]++;
    st.rally = 0;
    st.mode = 'serve';
    st.server = 1 - w;             // yang kalah rally melakukan servis
    st.kok.vx = 0; st.kok.vy = 0;
    let teks = names[w] + ' mencetak angka — ' + st.skor[0] + ' : ' + st.skor[1] + '.';
    if (st.skor[w] >= SET_POIN) {
      st.set[w]++;
      st.skor = [0, 0];
      ctx.addRound();
      teks += ' Set untuk ' + names[w] + ' (' + st.set[0] + '–' + st.set[1] + ').';
      if (st.set[w] >= SET_MENANG) {
        st.over = true;
        st.mode = 'over';
        st.last = teks;
        ctx.addPoint(w);
        ctx.finish(names[w] + ' menang! ' + st.set[0] + '–' + st.set[1] + ' set.');
        return teks;
      }
    }
    st.last = teks;
    return teks;
  }

  P.register({
    id: 'badminton',
    version: 1,
    realtime: true,
    init(ctx) {
      const d = (ctx.arcade && ctx.arcade.badminton) || {};
      const setPoin = d.setPoin || SET_POIN, setMenang = d.setMenang || SET_MENANG;
      return {
        kok: { x: COURT.w / 2, y: COURT.h / 2, vx: 0, vy: 0 },
        pad: [COURT.h / 2, COURT.h / 2],
        skor: [0, 0], set: [0, 0], server: 0, rally: 0, ticks: 0,
        mode: 'serve', over: false, paused: false, dim: { w: COURT.w, h: COURT.h },
        setPoin, setMenang, last: 'Pemain 1 melakukan servis — tekan Servis.'
      };
    },
    // Aksi bisa datang dari dua pemain sekaligus (realtime), jadi target hanya
    // dipakai sebagai petunjuk siapa yang memegang kendali di satu HP.
    handle(st, p, action, value, ctx) {
      if (st.over) return { ok: false, error: 'permainan sudah selesai' };
      if (action === 'pause') { st.paused = true; st.last = 'Permainan dijeda.'; return { ok: true }; }
      if (action === 'resume') { st.paused = false; st.last = 'Permainan lanjut lagi.'; return { ok: true }; }
      if (action === 'move') {
        let who = p, y = value;
        if (value && typeof value === 'object') {
          if (typeof value.p === 'number') who = value.p === 1 ? 1 : 0;
          y = value.y;
        }
        if (typeof y !== 'number' || !isFinite(y)) return { ok: false, error: 'posisi pemukul tidak valid' };
        st.pad[who] = clamp(y, PAD_H / 2, COURT.h - PAD_H / 2);
        return { ok: true };
      }
      if (action === 'serve') {
        if (st.mode !== 'serve') return { ok: false, error: 'servis hanya saat kok mati' };
        if (p !== st.server) return { ok: false, error: 'bukan giliran servismu' };
        serve(st, ctx);
        return { ok: true };
      }
      if (action === 'tick') {
        if (st.paused) return { ok: true };      // dijeda: tick diabaikan
        if (st.mode !== 'rally') return { ok: true };
        const n = clamp(Math.floor(typeof value === 'number' ? value : 1), 1, STEP_MAX);
        for (let i = 0; i < n && !st.over && st.mode === 'rally'; i++) step(st, ctx);
        return { ok: true };
      }
      return { ok: false, error: 'aksi tidak tersedia' };
    },
    target(st) {
      if (st.over) return { p: 0, hand: false };
      if (st.mode === 'serve') return { p: st.server, hand: false };
      return { p: st.kok.vx > 0 ? 1 : 0, hand: false };
    },
    view(st, p, ctx) {
      const names = ctx.names();
      const pengendali = st.mode === 'serve' ? st.server : (st.kok.vx > 0 ? 1 : 0);
      return {
        kind: 'arcade', waiting: false,
        prompt: st.over ? 'Permainan selesai'
          : st.mode === 'serve' ? names[st.server] + ' servis — tekan Servis'
            : 'Rally ke-' + (st.rally + 1),
        note: st.last,
        turnTag: st.paused ? 'Dijeda' : 'Servis: ' + names[st.server],
        progress: names[0] + ' ' + st.set[0] + ' set (' + st.skor[0] + ') · ' +
          names[1] + ' ' + st.set[1] + ' set (' + st.skor[1] + ')',
        court: {
          w: st.dim.w, h: st.dim.h, kok: { x: st.kok.x, y: st.kok.y },
          pad: [st.pad[0], st.pad[1]], padH: PAD_H, padX: PAD_X, r: R_KOK,
          server: st.server, mode: st.mode, paused: st.paused, mine: p,
          kendali: pengendali, skor: st.skor.slice(), set: st.set.slice(), names
        },
        choices: []
      };
    },
    auto(st, p) {
      if (st.mode === 'serve') return p === st.server ? ['serve', null] : ['tick', 1];
      // Selang-seling: majukan fisika, lalu kejar kok dengan pemukul.
      if (st.ticks % 2 === 0) return ['tick', 8];
      return ['move', { p: p, y: st.kok.y + st.kok.vy * 0.1 }];
    }
  });

  R.register({
    id: 'badminton', kind: 'arcade', version: 1,
    how: {
      alat: 'Satu HP · lapangan 100×60 · online dua HP',
      steps: [
        'Kok bergerak dengan langkah tetap 1/60 detik, jadi kecepatannya sama di semua HP.',
        'Geser pemukulmu naik-turun. Pemukul kiri milik pemain 1, kanan milik pemain 2.',
        'Yang kalah rally melakukan servis. Tekan Servis untuk memulai rally berikutnya.',
        'Set dimenangkan pada 11 poin. Pertandingan best-of-three: dua set lebih dulu menang.'
      ],
      menang: 'Menang dua set lebih dulu. Pemenang mendapat satu poin dan satu ronde tercatat.',
      tips: 'Pukul dengan ujung pemukul supaya sudut kok tajam — memukul tepat di tengah membuat kok terbang datar dan mudah dikembalikan.'
    },
    render(ui, v, ctx) {
      ui.question(v.prompt);
      const c = v.court;
      const wrap = ui.el('div', 'court');
      wrap.style.aspectRatio = c.w + ' / ' + c.h;
      wrap.setAttribute('role', 'img');
      wrap.setAttribute('aria-label', 'Lapangan badminton. Skor ' + c.names[0] + ' ' + c.skor[0] +
        ', ' + c.names[1] + ' ' + c.skor[1] + '.');
      const net = ui.el('div', 'court-net', '');
      net.style.left = '50%';
      wrap.appendChild(net);
      for (let p = 0; p < 2; p++) {
        const pad = ui.el('div', 'paddle p' + p, '');
        pad.style.top = ((c.pad[p] / c.h) * 100) + '%';
        pad.style.height = ((c.padH / c.h) * 100) + '%';
        pad.style.left = (p === 0 ? (c.padX / c.w) * 100 : 100 - ((c.padX / c.w) * 100)) + '%';
        pad.setAttribute('aria-label', 'Pemukul ' + c.names[p]);
        wrap.appendChild(pad);
      }
      const kok = ui.el('div', 'shuttle', '');
      kok.style.left = ((c.kok.x / c.w) * 100) + '%';
      kok.style.top = ((c.kok.y / c.h) * 100) + '%';
      wrap.appendChild(kok);
      ui.body.appendChild(wrap);

      const bar = ui.el('div', 'court-hud', '');
      bar.appendChild(ui.el('span', 'hud-set', 'Set ' + c.set[0] + '–' + c.set[1]));
      bar.appendChild(ui.el('span', 'hud-skor', c.skor[0] + ' : ' + c.skor[1]));
      bar.appendChild(ui.el('span', 'hud-kendali', c.mode === 'serve' ? 'Servis: ' + c.names[c.server] : 'Rally'));
      ui.body.appendChild(bar);

      const pad = ui.el('div', 'court-pad');
      const mk = (label, dy, who, extra) => ui.btn(label, 'court-btn' + (extra ? ' ' + extra : ''),
        () => ctx.act('move', { p: who, y: c.pad[who] + dy }));
      pad.appendChild(mk('▲', -PAD_H / 3, 0, 'up0'));
      pad.appendChild(mk('▼', PAD_H / 3, 0, 'down0'));
      pad.appendChild(mk('▲', -PAD_H / 3, 1, 'up1'));
      pad.appendChild(mk('▼', PAD_H / 3, 1, 'down1'));
      ui.body.appendChild(pad);

      const acts = ui.el('div', 'choices');
      if (c.mode === 'serve') {
        const b = ui.btn('Servis', 'choice', () => ctx.act('serve', null));
        if (c.kendali !== c.mine) b.disabled = true;
        acts.appendChild(b);
      } else {
        const b = ui.btn(c.paused ? 'Lanjutkan' : 'Jeda', 'choice',
          () => ctx.act(c.paused ? 'resume' : 'pause', null));
        acts.appendChild(b);
      }
      ui.body.appendChild(acts);
      if (v.note) ui.note(v.note);

      // Waktu hanya dimajukan saat rally oleh pemain 0 (host / HP lokal).
      if (c.mode === 'rally' && !c.paused && c.mine === 0) startLoop(ctx);
      else stopLoop();
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
