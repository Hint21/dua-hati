/* Codebreaker (codebreaker) — pecahkan kode empat simbol lewat petunjuk posisi. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const SLOTS = 4, TRIES = 8, CANDS = 8;

  // Kode & tebakan selalu permutasi dari simbol yang sama (tanpa huruf kembar),
  // jadi tiap tebakan memberi informasi bersih soal posisi.
  function perms(list) {
    if (list.length <= 1) return [list.slice()];
    const out = [];
    list.forEach((x, i) => {
      const rest = list.slice(0, i).concat(list.slice(i + 1));
      perms(rest).forEach(tail => out.push([x].concat(tail)));
    });
    return out;
  }

  function score(guess, code) {
    let tepat = 0, sama = 0;
    for (let k = 0; k < SLOTS; k++) if (guess[k] === code[k]) tepat += 1;
    guess.forEach(sym => { if (code.indexOf(sym) !== -1) sama += 1; });
    return { tepat: tepat, salah: sama - tepat };
  }

  P.register({
    id: 'codebreaker',
    version: 1,
    init(ctx) {
      const data = ctx.arcade.codebreaker || {};
      const symbols = (data.symbols || ['🍎', '🍋', '🍇', '🍒']).slice(0, SLOTS);
      const all = perms(symbols);
      const code = all[Math.floor(ctx.rng() * all.length)] || symbols.slice();
      const pool = all.filter(c => c.join('|') !== code.join('|'));
      const cands = U.take(pool, CANDS - 1, ctx.rng).concat([code.slice()]);
      return {
        code: code.slice(), symbols: symbols,
        candidates: U.shuffle(cands, ctx.rng),
        tried: [], left: TRIES, stage: 'guess', lastOk: false
      };
    },
    handle(st, p, action, value, ctx) {
      if (st.stage === 'guess') {
        if (action !== 'guess') return { ok: false, error: 'aksi tidak tersedia' };
        const idx = U.clampInt(value, -1, st.candidates.length - 1);
        if (idx < 0) return { ok: false, error: 'tebakan tidak valid' };
        if (st.tried.indexOf(idx) !== -1) return { ok: false, error: 'tebakan itu sudah dicoba' };
        const guess = st.candidates[idx];
        const f = score(guess, st.code);
        st.tried.push(idx);
        st.left -= 1;
        st.log = (st.log || []).concat([{ code: guess.slice(), tepat: f.tepat, salah: f.salah }]).slice(-6);
        if (f.tepat === SLOTS) {
          st.lastOk = true; st.stage = 'reveal';
          ctx.addPoint(0); ctx.addPoint(1); ctx.addRound();
          return { ok: true };
        }
        if (st.left <= 0) { st.lastOk = false; st.stage = 'reveal'; ctx.addRound(); }
        return { ok: true };
      }
      if (st.stage === 'reveal') {
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        ctx.finish(st.lastOk
          ? 'Kode pecah dengan ' + (TRIES - st.left) + ' tebakan!'
          : 'Kode tidak pecah. Kodenya ' + st.code.join(' ') + '.');
        return { ok: true };
      }
      return { ok: false, error: 'aksi tidak tersedia' };
    },
    target() { return { p: 0, hand: false }; },
    view(st, p, ctx) {
      const base = {
        log: (st.log || []).slice().reverse(),
        progress: 'Sisa ' + st.left + ' tebakan',
        turnTag: 'Pecahkan kodenya bersama'
      };
      if (st.stage === 'guess') {
        return Object.assign({
          kind: 'choices', waiting: false,
          prompt: 'Kode: empat simbol, satu posisi masing-masing',
          note: 'Tebak satu susunan, lalu baca petunjuknya: "tepat" = simbol & posisi benar, "salah posisi" = simbolnya ada tapi tempatnya beda.',
          choices: st.candidates.map((c, idx) => ({
            label: st.tried.indexOf(idx) !== -1 ? c.join(' ') + ' (sudah)' : c.join(' '),
            action: 'guess', value: idx
          }))
        }, base);
      }
      return Object.assign({
        kind: 'choices', waiting: false,
        prompt: st.lastOk ? 'Kode pecah!' : 'Kesempatan habis',
        note: 'Kodenya: ' + st.code.join(' '),
        choices: [{ label: 'Lihat hasil', action: 'next', value: null }]
      }, base);
    },
    auto(st) {
      if (st.stage !== 'guess') return ['next', null];
      const idx = st.candidates.findIndex(c => c.join('|') === st.code.join('|'));
      return ['guess', idx < 0 ? 0 : idx];
    }
  });

  R.register({
    id: 'codebreaker', kind: 'choices', version: 1,
    how: {
      alat: 'Satu HP · satu kode, delapan tebakan',
      steps: [
        'Kode terdiri dari empat simbol berbeda di empat posisi. Kalian tidak melihatnya.',
        'Tiap giliran, pilih satu susunan dari daftar tebakan.',
        'Petunjuk muncul: berapa simbol yang tepat posisinya, dan berapa yang benar tapi salah tempat.',
        'Delapan tebakan untuk memecahkan satu kode.'
      ],
      menang: 'Kode yang pecah memberi satu poin untuk kalian berdua.',
      tips: 'Mulai dari satu susunan, catat jumlah "tepat"-nya, lalu tukar dua simbol untuk melihat mana yang sebenarnya sudah benar.'
    },
    render(ui, v, ctx) {
      ui.question(v.prompt);
      if (v.note) ui.note(v.note);
      if (v.log && v.log.length) {
        const box = ui.el('div', 'code-log');
        v.log.forEach(row => {
          const line = ui.el('div', 'code-log-row');
          line.appendChild(ui.el('span', 'k', row.code.join(' ')));
          line.appendChild(ui.el('span', 'v', 'tepat ' + row.tepat + ' · salah posisi ' + row.salah));
          box.appendChild(line);
        });
        ui.body.appendChild(box);
      }
      if (v.kind === 'choices') ui.choiceList(v.choices, ctx);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
