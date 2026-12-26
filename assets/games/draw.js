/* Gambar & Tebak (draw) — papan kotak 12x12, penebak tidak melihat katanya. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const SIDE = 12, CELLS = SIDE * SIDE;

  const blank = () => new Array(CELLS).fill(0);

  P.register({
    id: 'draw',
    version: 1,
    init(ctx) {
      return {
        deck: U.take(ctx.arcade.draw, 3, ctx.rng), i: 0, who: 0,
        grid: blank(), stage: 'draw', guess: '', lastOk: false
      };
    },
    handle(st, p, action, value, ctx) {
      const word = st.deck[st.i];
      if (!word) { ctx.finish(); return { ok: true }; }
      if (st.stage === 'draw') {
        if (p !== st.who) return { ok: false, error: 'bukan giliranmu' };
        if (action === 'paint' || action === 'erase') {
          const idx = U.clampInt(value, 0, CELLS - 1);
          if (idx < 0) return { ok: false, error: 'kotak tidak valid' };
          st.grid[idx] = action === 'paint' ? 1 : 0;
          return { ok: true };
        }
        if (action === 'clear') { st.grid = blank(); return { ok: true }; }
        if (action === 'done') {
          let ink = 0;
          for (let k = 0; k < CELLS; k++) ink += st.grid[k];
          if (ink < 3) return { ok: false, error: 'gambar dulu, minimal tiga kotak' };
          st.stage = 'guess';
          return { ok: true };
        }
        return { ok: false, error: 'aksi tidak tersedia' };
      }
      if (st.stage === 'guess') {
        if (p !== 1 - st.who) return { ok: false, error: 'bukan giliranmu' };
        if (action !== 'submit') return { ok: false, error: 'aksi tidak tersedia' };
        const text = U.norm(value);
        if (!text) return { ok: false, error: 'tulis tebakan dulu' };
        if (text.length > 40) return { ok: false, error: 'tebakan terlalu panjang' };
        st.guess = text; st.stage = 'judge';
        return { ok: true };
      }
      if (st.stage === 'judge') {
        if (p !== st.who) return { ok: false, error: 'bukan giliranmu' };
        if (action !== 'kena' && action !== 'lewat') return { ok: false, error: 'aksi tidak tersedia' };
        st.lastOk = action === 'kena';
        if (st.lastOk) ctx.addPoint(1 - st.who);
        ctx.addRound();
        st.stage = 'reveal';
        return { ok: true };
      }
      if (st.stage === 'reveal') {
        if (p !== 0) return { ok: false, error: 'hanya host' };
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        st.i += 1; st.who = 1 - st.who; st.grid = blank(); st.guess = ''; st.stage = 'draw';
        if (st.i >= st.deck.length) { ctx.finish(); return { ok: true }; }
        return { ok: true };
      }
      return { ok: false, error: 'aksi tidak tersedia' };
    },
    target(st) {
      if (st.stage === 'draw') return { p: st.who, hand: true };
      if (st.stage === 'guess') return { p: 1 - st.who, hand: true };
      if (st.stage === 'judge') return { p: st.who, hand: true };
      return { p: 0, hand: false };
    },
    view(st, p, ctx) {
      const names = ctx.names();
      const word = st.deck[Math.min(st.i, st.deck.length - 1)];
      if (!word) return { kind: 'waiting', waiting: true, wait: 'Menunggu…' };
      const grid = st.grid.slice();
      const base = { grid, progress: 'Gambar ' + (st.i + 1) + ' dari ' + st.deck.length };

      if (st.stage === 'draw') {
        if (p !== st.who) {
          return Object.assign({ kind: 'waiting', waiting: true, wait: 'Menunggu ' + names[st.who] + ' menggambar…' }, base);
        }
        return Object.assign({
          kind: 'paint', waiting: false, prompt: 'Gambar: ' + word, stage: 'draw', canPaint: true,
          note: 'Tekan kotak untuk mewarnai, tekan lagi untuk menghapus.',
          turnTag: 'Penggambar: ' + names[st.who]
        }, base);
      }

      if (st.stage === 'guess') {
        if (p !== 1 - st.who) {
          return Object.assign({ kind: 'waiting', waiting: true, wait: 'Menunggu ' + names[1 - st.who] + ' menebak…' }, base);
        }
        return Object.assign({
          kind: 'typing', waiting: false, prompt: 'Tebak gambar ini', stage: 'guess',
          placeholder: 'Gambar apa ini?', sendLabel: 'Kunci tebakan',
          turnTag: 'Penebak: ' + names[1 - st.who]
        }, base);
      }

      if (st.stage === 'judge') {
        if (p !== st.who) {
          return Object.assign({ kind: 'waiting', waiting: true, wait: 'Menunggu ' + names[st.who] + ' menilai…' }, base);
        }
        return Object.assign({
          kind: 'choices', waiting: false, prompt: 'Tebakan: ' + st.guess, note: 'Jawabannya: ' + word,
          choices: [
            { label: 'Tebakan cocok', action: 'kena', value: null },
            { label: 'Belum cocok', action: 'lewat', value: null }
          ],
          turnTag: 'Penilai: ' + names[st.who]
        }, base);
      }

      return Object.assign({
        kind: 'choices', waiting: false, prompt: 'Jawaban: ' + word,
        note: (st.lastOk ? 'Tebakan tepat' : 'Belum tepat') + ' — ' + names[1 - st.who] + ' menebak "' + st.guess + '".',
        choices: [{ label: 'Lanjut', action: 'next', value: null }],
        turnTag: 'Hasil gambar'
      }, base);
    },
    auto(st) {
      if (st.stage === 'draw') {
        let ink = 0;
        for (let k = 0; k < CELLS; k++) ink += st.grid[k];
        return ink < 3 ? ['paint', ink] : ['done', null];
      }
      if (st.stage === 'guess') return ['submit', 'gambar'];
      if (st.stage === 'judge') return ['kena', null];
      return ['next', null];
    }
  });

  R.register({
    id: 'draw', kind: 'board', version: 1,
    how: {
      alat: 'Satu HP · papan kotak 12×12',
      steps: [
        'Penggambar melihat satu kata rahasia; penebak tidak pernah melihatnya.',
        'Warnai kotak-kotak untuk menggambar. Tekan kotak lagi untuk menghapus.',
        'Setelah selesai, serahkan HP — penebak menulis tebakannya.',
        'Penggambar menilai tebakan itu tepat atau belum, lalu giliran bertukar.'
      ],
      menang: 'Setiap tebakan tepat memberi satu poin ke penebak. Tiga gambar, peran bertukar.',
      tips: 'Garis luar dulu, detail belakangan. Kotak 12×12 cukup untuk bentuk paling sederhana.'
    },
    render(ui, v, ctx) {
      if (v.phase === 'end') return ui.generic(v, ctx);
      ui.question(v.prompt);
      const grid = ui.el('div', 'paint-grid');
      (v.grid || []).forEach((on, idx) => {
        const b = ui.btn('', 'paint-cell' + (on ? ' on' : ''), () => {
          if (!v.canPaint) return;
          ctx.act(on ? 'erase' : 'paint', idx);
        });
        b.setAttribute('data-cell', String(idx));
        b.setAttribute('aria-label', on ? 'Kotak ' + (idx + 1) + ' terisi' : 'Kotak ' + (idx + 1) + ' kosong');
        grid.appendChild(b);
      });
      ui.body.appendChild(grid);
      if (v.kind === 'waiting') { if (v.wait) ui.note(v.wait); return; }
      if (v.kind === 'paint') {
        if (v.note) ui.note(v.note);
        const row = ui.row('draw-tools');
        row.appendChild(ui.btn('Hapus semua', 'btn quiet small', () => ctx.act('clear', null)));
        row.appendChild(ui.btn('Selesai menggambar', 'choice', () => ctx.act('done', null)));
        return;
      }
      if (v.note) ui.note(v.note);
      if (v.kind === 'typing') {
        ui.textInput({ placeholder: v.placeholder, sendLabel: v.sendLabel, maxLength: 40, label: 'Tebakan gambar' },
          txt => ctx.act('submit', txt));
        return;
      }
      ui.choiceList(v.choices, ctx);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
