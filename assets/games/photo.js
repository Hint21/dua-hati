/* Photo Hunt (photo) — cari benda di sekitar, tunjukkan, lalu tandai. */
(function (W) {
  'use strict';
  const R = W.DUA_REGISTRY, P = W.DUA_PLUGINS, U = W.DUA_GAME_UTIL;
  if (!R || !P || !U) return;

  const PER = 6, ROUNDS = 3;

  function deal(st, ctx) {
    const pool = U.shuffle(ctx.arcade.photo || [], ctx.rng);
    st.lists = [pool.slice(0, PER), pool.slice(PER, PER * 2)];
    st.found = [[], []];
    if (st.lists[1].length < PER) st.lists[1] = pool.slice(0, PER);
  }

  P.register({
    id: 'photo',
    version: 1,
    init(ctx) {
      const st = { round: 0, who: 0, stage: 'hunt', lists: [[], []], found: [[], []] };
      deal(st, ctx);
      return st;
    },
    handle(st, p, action, value, ctx) {
      if (st.stage === 'reveal') {
        if (p !== 0) return { ok: false, error: 'hanya host' };
        if (action !== 'next') return { ok: false, error: 'aksi tidak tersedia' };
        st.round += 1; st.who = 0; st.stage = 'hunt';
        if (st.round >= ROUNDS) { ctx.finish(); return { ok: true }; }
        deal(st, ctx);
        return { ok: true };
      }
      if (p !== st.who) return { ok: false, error: 'bukan giliranmu' };
      if (action === 'found') {
        const idx = U.clampInt(value, 0, PER - 1);
        if (idx < 0) return { ok: false, error: 'benda tidak valid' };
        const list = st.found[st.who];
        const at = list.indexOf(idx);
        if (at === -1) list.push(idx); else list.splice(at, 1);
        return { ok: true };
      }
      if (action === 'done') {
        if (st.who === 0) { st.who = 1; return { ok: true }; }
        for (let k = 0; k < 2; k++) if (st.found[k].length) ctx.addPoint(k, st.found[k].length);
        ctx.addRound();
        st.stage = 'reveal';
        return { ok: true };
      }
      return { ok: false, error: 'aksi tidak tersedia' };
    },
    target(st) {
      return st.stage === 'reveal' ? { p: 0, hand: false } : { p: st.who, hand: true };
    },
    view(st, p, ctx) {
      const names = ctx.names();
      const base = {
        progress: 'Ronde ' + (st.round + 1) + ' dari ' + ROUNDS,
        turnTag: st.stage === 'reveal' ? 'Hasil ronde' : 'Mencari: ' + names[st.who]
      };
      if (st.stage === 'reveal') {
        return Object.assign({
          kind: 'choices', waiting: false, prompt: 'Ronde ' + (st.round + 1) + ' selesai',
          results: [0, 1].map(k => ({
            name: names[k],
            found: st.found[k].map(idx => st.lists[k][idx]),
            score: st.found[k].length
          })),
          choices: [{ label: 'Lanjut', action: 'next', value: null }]
        }, base);
      }
      if (p !== st.who) {
        return Object.assign({ kind: 'waiting', waiting: true, wait: 'Menunggu ' + names[st.who] + ' mencari benda…' }, base);
      }
      return Object.assign({
        kind: 'hunt', waiting: false, prompt: 'Cari dan tunjukkan ke pasangan',
        note: 'Tekan benda yang sudah kamu temukan. Jujur, tidak ada yang mengawasi selain pasanganmu.',
        items: st.lists[st.who].map((label, idx) => ({ idx, label, found: st.found[st.who].indexOf(idx) !== -1 })),
        count: st.found[st.who].length
      }, base);
    },
    auto(st) {
      if (st.stage === 'reveal') return ['next', null];
      const list = st.found[st.who];
      if (list.length < 3) return ['found', list.length];
      return ['done', null];
    }
  });

  R.register({
    id: 'photo', kind: 'hunt', version: 1,
    how: {
      alat: 'Satu HP · benda di sekitar kalian',
      steps: [
        'Muncul enam benda atau ciri benda yang harus dicari di sekitar.',
        'Cari bendanya, tunjukkan ke pasangan, lalu tekan namanya.',
        'Setelah selesai, HP diserahkan — pasangan dapat daftar berbeda.',
        'Bandingkan hasil: siapa menemukan lebih banyak.'
      ],
      menang: 'Setiap benda yang ditemukan bernilai satu poin. Tiga ronde, daftar diganti tiap ronde.',
      tips: 'Sepakati dulu batas areanya — satu kamar atau satu rumah. Tunjuk bendanya, jangan cuma bilang sudah ketemu.'
    },
    render(ui, v, ctx) {
      if (v.phase === 'end') return ui.generic(v, ctx);
      ui.question(v.prompt);
      if (v.kind === 'waiting') { if (v.wait) ui.note(v.wait); return; }
      if (v.kind === 'hunt') {
        if (v.note) ui.note(v.note);
        const list = ui.el('div', 'hunt-list');
        (v.items || []).forEach(it => {
          const b = ui.btn((it.found ? '✓ ' : '○ ') + it.label, 'hunt-item' + (it.found ? ' on' : ''), () => ctx.act('found', it.idx));
          b.setAttribute('data-hunt', String(it.idx));
          b.setAttribute('aria-pressed', String(!!it.found));
          list.appendChild(b);
        });
        ui.body.appendChild(list);
        const row = ui.row('hunt-tools');
        row.appendChild(ui.btn('Selesai mencari (' + (v.count || 0) + ')', 'choice', () => ctx.act('done', null)));
        return;
      }
      if (v.note) ui.note(v.note);
      const box = ui.row('answer-list');
      (v.results || []).forEach(r => {
        const line = ui.el('div', 'answer-line');
        line.appendChild(ui.el('b', null, r.name + ' (' + r.score + '): '));
        line.appendChild(ui.el('span', null, r.found.length ? r.found.join(', ') : 'belum ada'));
        box.appendChild(line);
      });
      ui.choiceList(v.choices, ctx);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
