/* Mini Escape Room (escape) — tiga ruang, satu teka-teki tiap ruang, kerja sama. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const TRY = 2;

  P.register({
    id: 'escape',
    version: 1,
    init(ctx) {
      const rooms = U.take(ctx.arcade.escape || [], 3, ctx.rng);
      return { rooms, i: 0, solved: 0, tryLeft: TRY, stage: 'puzzle', lastOk: false };
    },
    handle(st, p, action, value, ctx) {
      const room = st.rooms[st.i];
      if (!room) { ctx.finish('Tidak ada ruang tersisa.'); return { ok: true }; }
      if (st.stage === 'puzzle') {
        if (action !== 'pick') return { ok: false, error: 'aksi tidak tersedia' };
        const idx = U.clampInt(value, -1, room.opts.length - 1);
        if (idx < 0) return { ok: false, error: 'pilihan tidak valid' };
        if (idx === room.a) {
          st.solved += 1; st.lastOk = true; st.stage = 'reveal';
          ctx.addPoint(0); ctx.addPoint(1);
          return { ok: true };
        }
        st.tryLeft -= 1;
        if (st.tryLeft <= 0) { st.lastOk = false; st.stage = 'reveal'; ctx.addRound(); }
        return { ok: true };
      }
      if (st.stage === 'reveal') {
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        st.i += 1; st.tryLeft = TRY; st.stage = 'puzzle';
        if (st.lastOk) ctx.addRound();
        if (st.i >= st.rooms.length) {
          ctx.finish(st.solved === st.rooms.length
            ? 'Kompak! ' + st.solved + ' dari ' + st.rooms.length + ' ruang terbuka.'
            : st.solved + ' dari ' + st.rooms.length + ' ruang terbuka. Coba lagi?');
          return { ok: true };
        }
        return { ok: true };
      }
      return { ok: false, error: 'aksi tidak tersedia' };
    },
    target() { return { p: 0, hand: false }; },
    view(st, p, ctx) {
      const room = st.rooms[Math.min(st.i, st.rooms.length - 1)];
      if (!room) return { kind: 'waiting', waiting: true, wait: 'Menyiapkan ruang…' };
      const base = {
        progress: 'Ruang ' + (st.i + 1) + ' dari ' + st.rooms.length,
        turnTag: 'Terbuka: ' + st.solved + '/' + st.rooms.length
      };
      if (st.stage === 'puzzle') {
        return Object.assign({
          kind: 'choices', waiting: false, prompt: room.q,
          note: 'Sisa ' + st.tryLeft + ' percobaan. Diskusikan dulu, lalu pilih satu.',
          choices: room.opts.map((label, idx) => ({ label: label, action: 'pick', value: idx }))
        }, base);
      }
      return Object.assign({
        kind: 'choices', waiting: false,
        prompt: st.lastOk ? 'Terbuka!' : 'Belum tepat',
        note: room.explain + (st.lastOk ? '' : ' Jawabannya: ' + room.opts[room.a] + '.'),
        choices: [{ label: st.i + 1 >= st.rooms.length ? 'Lihat hasil' : 'Ruang berikutnya', action: 'next', value: null }]
      }, base);
    },
    auto(st) {
      const room = st.rooms[st.i];
      if (st.stage === 'puzzle') return ['pick', room ? room.a : 0];
      return ['next', null];
    }
  });

  R.register({
    id: 'escape', kind: 'choices', version: 1,
    how: {
      alat: 'Satu HP · tiga ruang teka-teki',
      steps: [
        'Tiap ruang menampilkan satu teka-teki dengan empat pilihan.',
        'Baca ulang petunjuknya bersama — jangan buru-buru, tiap ruang cuma dua percobaan.',
        'Pilihan tepat membuka pintu ruang itu dan memberi satu poin untuk kalian berdua.',
        'Dua pilihan salah di ruang yang sama menutup ruang itu tanpa poin, lanjut ke ruang berikutnya.'
      ],
      menang: 'Kalian kompak kalau tiga ruang terbuka. Skor akhir dihitung dari jumlah ruang yang berhasil dibuka.',
      tips: 'Cari kata kunci di teka-tekinya — biasanya satu kata itu yang membedakan jawaban benar dari umpan.'
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
