/* ==========================================================================
   DUA HATI — metadata katalog (satu sumber untuk filter & kartu)
   Dipakai app.js. Tidak bergantung pada isi konten permainan.
   cat  : pasangan | kreatif | puzzle | papan | arkade
   dur  : kilat (<10 mnt) | singkat (10-20 mnt) | panjang (>20 mnt)
   mode : satu (1 perangkat) | online (2 HP) | dua (keduanya)
   ========================================================================== */
(function (W) {
  'use strict';

  const CATS = [
    { id: 'pasangan', name: 'Pasangan', icon: 'heart' },
    { id: 'kreatif', name: 'Kreatif', icon: 'chat' },
    { id: 'puzzle', name: 'Puzzle', icon: 'grid' },
    { id: 'papan', name: 'Papan', icon: 'board' },
    { id: 'arkade', name: 'Arkade', icon: 'gamepad' }
  ];

  const DURS = [
    { id: 'kilat', name: 'Kilat', note: '< 10 menit' },
    { id: 'singkat', name: 'Singkat', note: '10–20 menit' },
    { id: 'panjang', name: 'Panjang', note: '> 20 menit' }
  ];

  const MODES = [
    { id: 'satu', name: '1 Perangkat' },
    { id: 'online', name: 'Online' },
    { id: 'dua', name: 'Keduanya' }
  ];

  // id permainan -> metadata. Urutan di sini = urutan tampil di katalog.
  const META = {
    truth:      { cat: 'pasangan', dur: 'kilat',   mode: 'dua', players: 2, hot: true },
    rather:     { cat: 'pasangan', dur: 'kilat',   mode: 'dua', players: 2, hot: true },
    quiz:       { cat: 'pasangan', dur: 'kilat',   mode: 'dua', players: 2 },
    this:       { cat: 'pasangan', dur: 'kilat',   mode: 'dua', players: 2 },
    likely:     { cat: 'pasangan', dur: 'kilat',   mode: 'dua', players: 2 },
    spicy:      { cat: 'pasangan', dur: 'kilat',   mode: 'dua', players: 2 },
    memory:     { cat: 'pasangan', dur: 'kilat',   mode: 'dua', players: 2 },
    story:      { cat: 'kreatif',  dur: 'singkat', mode: 'dua', players: 2, hot: true },
    talk:       { cat: 'kreatif',  dur: 'singkat', mode: 'dua', players: 2, hot: true },
    ranking:    { cat: 'kreatif',  dur: 'singkat', mode: 'dua', players: 2 },
    photo:      { cat: 'kreatif',  dur: 'singkat', mode: 'dua', players: 2 },
    draw:       { cat: 'kreatif',  dur: 'singkat', mode: 'dua', players: 2, hot: true },
    taboo:      { cat: 'kreatif',  dur: 'singkat', mode: 'dua', players: 2 },
    q20:        { cat: 'kreatif',  dur: 'singkat', mode: 'dua', players: 2 },
    speed:      { cat: 'kreatif',  dur: 'kilat',   mode: 'dua', players: 2 },
    wordchain:  { cat: 'kreatif',  dur: 'singkat', mode: 'dua', players: 2 },
    wordbattle: { cat: 'kreatif',  dur: 'singkat', mode: 'dua', players: 2 },
    emoji:      { cat: 'kreatif',  dur: 'kilat',   mode: 'dua', players: 2 },
    escape:     { cat: 'puzzle',   dur: 'panjang', mode: 'satu', players: 2 },
    codewords:  { cat: 'puzzle',   dur: 'singkat', mode: 'dua', players: 2 },
    codebreaker:{ cat: 'puzzle',   dur: 'singkat', mode: 'dua', players: 2 },
    maze:       { cat: 'puzzle',   dur: 'singkat', mode: 'satu', players: 2 },
    slidepuzzle:{ cat: 'puzzle',   dur: 'singkat', mode: 'satu', players: 1 },
    ladder:     { cat: 'papan',    dur: 'panjang', mode: 'dua', players: 2, hot: true },
    ludo:       { cat: 'papan',    dur: 'panjang', mode: 'dua', players: 2 },
    uno:        { cat: 'papan',    dur: 'panjang', mode: 'dua', players: 2, hot: true },
    chess:      { cat: 'papan',    dur: 'panjang', mode: 'dua', players: 2 },
    monopoly:   { cat: 'papan',    dur: 'panjang', mode: 'dua', players: 2 },
    four:       { cat: 'papan',    dur: 'singkat', mode: 'dua', players: 2 },
    mission:    { cat: 'arkade',   dur: 'kilat',   mode: 'dua', players: 2 },
    badminton:  { cat: 'arkade',   dur: 'singkat', mode: 'dua', players: 2, hot: true }
  };

  function meta(id) { return META[id] || { cat: 'pasangan', dur: 'kilat', mode: 'dua', players: 2 }; }
  function catName(id) { const c = CATS.find(x => x.id === id); return c ? c.name : id; }
  function durName(id) { const d = DURS.find(x => x.id === id); return d ? d.name : id; }
  function modeName(id) { const m = MODES.find(x => x.id === id); return m ? m.name : id; }

  W.DUA_CATALOG = { CATS, DURS, MODES, META, meta, catName, durName, modeName };
})(typeof window !== 'undefined' ? window : globalThis);
