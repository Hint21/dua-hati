/* Kode Berdua (codewords) — masing-masing cuma lihat separuh kode, isi separuh lawan. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const SLOTS = 4;
  const HALF = [[2, 3], [0, 1]];   // kotak yang diisi pemain 0 dan pemain 1

  P.register({
    id: 'codewords',
    version: 1,
    init(ctx) {
      const deck = U.take(ctx.arcade.codewords || [], 2, ctx.rng);
      return { deck, i: 0, stage: 'fill', who: 0, step: 0, pick: ['', '', '', ''], lastOk: false };
    },
    handle(st, p, action, value, ctx) {
      const card = st.deck[st.i];
      if (!card) { ctx.finish('Tidak ada kode tersisa.'); return { ok: true }; }
      if (st.stage === 'fill') {
        if (p !== st.who) return { ok: false, error: 'bukan giliran mengisi' };
        if (action !== 'pick') return { ok: false, error: 'aksi tidak tersedia' };
        const idx = U.clampInt(value, -1, card.pool.length - 1);
        if (idx < 0) return { ok: false, error: 'pilihan tidak valid' };
        const slot = HALF[st.who][st.step];
        st.pick[slot] = card.pool[idx];
        st.step += 1;
        if (st.step >= HALF[st.who].length) {
          st.step = 0;
          if (st.who === 0) { st.who = 1; st.stage = 'fill'; }
          else { st.stage = 'reveal'; st.lastOk = st.pick.join('|') === card.code.join('|'); }
        }
        return { ok: true };
      }
      if (st.stage === 'reveal') {
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        if (st.lastOk) { ctx.addPoint(0); ctx.addPoint(1); }
        ctx.addRound();
        st.i += 1; st.who = 0; st.step = 0; st.pick = ['', '', '', ''];
        if (st.i >= st.deck.length) {
          ctx.finish(st.lastOk ? 'Kode terbuka semua — kompak!' : 'Selesai. Coba lagi?');
          return { ok: true };
        }
        st.stage = 'fill';
        return { ok: true };
      }
      return { ok: false, error: 'aksi tidak tersedia' };
    },
    target(st) { return { p: st.who, hand: false }; },
    view(st, p, ctx) {
      const card = st.deck[Math.min(st.i, st.deck.length - 1)];
      if (!card) return { kind: 'waiting', waiting: true, wait: 'Menyiapkan kode…' };
      const names = ctx.names();
      const sees = HALF[1 - st.who];   // pemain melihat separuh milik partner, bukan miliknya
      const shown = st.pick.map((sym, idx) => {
        if (st.stage === 'reveal') return card.code[idx];
        return sees.indexOf(idx) !== -1 ? card.code[idx] : '·';
      });
      const base = {
        pick: st.pick.slice(), shown: shown, slots: SLOTS,
        progress: 'Kode ' + (st.i + 1) + ' dari ' + st.deck.length,
        turnTag: st.stage === 'reveal' ? 'Hasil kode' : 'Pengisi: ' + names[st.who]
      };
      if (st.stage === 'fill') {
        const visible = st.who === 0 ? 'kotak 1–2' : 'kotak 3–4';
        return Object.assign({
          kind: 'choices', waiting: false,
          prompt: names[st.who] + ', isi ' + visible + ' untuk pasanganmu',
          note: 'Kamu cuma melihat ' + (st.who === 0 ? 'kotak 1–2' : 'kotak 3–4') + '. ' + names[1 - st.who] +
            ' memegang sisa kotaknya — minta petunjuknya, jangan mengintip.',
          choices: card.pool.map((sym, idx) => ({ label: sym, action: 'pick', value: idx }))
        }, base);
      }
      return Object.assign({
        kind: 'choices', waiting: false,
        prompt: st.lastOk ? 'Kode tepat!' : 'Kode belum pas',
        note: 'Kodenya: ' + card.code.join(' · '),
        choices: [{ label: st.i + 1 >= st.deck.length ? 'Lihat hasil' : 'Kode berikutnya', action: 'next', value: null }]
      }, base);
    },
    auto(st) {
      if (st.stage !== 'fill') return ['next', null];
      const card = st.deck[st.i];
      const slot = HALF[st.who][st.step];
      const idx = card.pool.indexOf(card.code[slot]);
      return ['pick', idx < 0 ? 0 : idx];
    }
  });

  R.register({
    id: 'codewords', kind: 'choices', version: 1,
    how: {
      alat: 'Satu HP · berdua melihat layar',
      steps: [
        'Layar menampilkan empat kotak kode. Kamu hanya melihat dua kotak yang jadi bagianmu.',
        'Di giliranmu, isi dua kotak milik pasangan berdasarkan petunjuk yang dia sebutkan.',
        'Giliran lalu bertukar: pasangan mengisi dua kotak milikmu dari petunjukmu.',
        'Setelah empat kotak terisi, kodenya dibuka dan kalian lihat cocok atau tidak.'
      ],
      menang: 'Kode yang seluruhnya cocok memberi satu poin untuk kalian berdua. Dua kode per permainan.',
      tips: 'Sebutkan bentuk atau kegunaan bendanya, bukan namanya — kalau namanya disebut, permainan selesai terlalu cepat.'
    },
    render(ui, v, ctx) {
      ui.question(v.prompt);
      const row = ui.el('div', 'code-slots');
      (v.shown || []).forEach((sym, idx) => {
        const cell = ui.el('span', 'code-slot' + (sym === '·' ? ' hidden-slot' : ''), sym || '·');
        cell.setAttribute('data-slot', String(idx));
        row.appendChild(cell);
      });
      ui.body.appendChild(row);
      if (v.note) ui.note(v.note);
      if (v.kind === 'choices') ui.choiceList(v.choices, ctx);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
