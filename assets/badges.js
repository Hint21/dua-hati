/* DUA HATI — daftar lencana (Tahap 9).
   Lencana dasar (perjalanan bersama) + satu lencana dinamis untuk SETIAP game
   yang terdaftar, diambil dari katalog (judul + emoji). Jadi menambah game baru
   otomatis menambah lencananya, tanpa menyunting berkas ini. */
(function (W) {
  'use strict';

  const BASE = [
    { id: 'first', icon: '🌱', name: 'Langkah Pertama', desc: 'Selesaikan 1 permainan.' },
    { id: 'berani', icon: '🔥', name: 'Mode Berani', desc: 'Selesaikan permainan di level Berani.' },
    { id: 'combo3', icon: '⚡', name: 'Kombo 3x', desc: '3 jawaban benar berturut-turut.' },
    { id: 'combo5', icon: '🌟', name: 'On Fire', desc: '5 jawaban benar berturut-turut.' },
    { id: 'allgames', icon: '🎮', name: 'Kolektor', desc: 'Mainkan semua permainan yang ada.' },
    { id: 'themes5', icon: '🎭', name: 'Penjelajah', desc: 'Coba 5 tema berbeda.' },
    { id: 'games10', icon: '🏆', name: 'Setia', desc: 'Selesaikan 10 permainan.' },
    { id: 'endgame', icon: '🎉', name: 'Finisher', desc: 'Selesaikan 3 permainan.' }
  ];

  // id lencana per game: 'main:<id game>'
  function list(games) {
    const out = BASE.map(b => ({ id: b.id, icon: b.icon, name: b.name, desc: b.desc }));
    const src = games && typeof games === 'object' ? games : {};
    Object.keys(src).forEach(id => {
      const g = src[id] || {};
      const title = g.title || id;
      out.push({
        id: 'main:' + id,
        icon: g.emoji || '🎲',
        name: title,
        desc: 'Mainkan ' + title + ' sekali.'
      });
    });
    return out;
  }

  function find(games, id) {
    const all = list(games);
    for (let i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }

  W.DuaBadges = { BASE: BASE, list: list, find: find };
})(typeof window !== 'undefined' ? window : globalThis);
