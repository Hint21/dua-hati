# ARSITEKTUR — DUA HATI

Dokumen ini menjelaskan **susunan** situs setelah ekspansi arcade (Tahap 1–10):
lapisan mana yang memiliki data apa, kontrak yang harus dipatuhi saat menambah
game, dan batas privasi antara dua perangkat.

## Lapisan

```
index.html            markup + CSS kritis (baris 11–24 di-assert tes, jangan dihapus)
app.js                UI: katalog, filter, kios game, serah perangkat, hasil, profil
engine.js             aturan kartu (fase prompt/quiz/pick/mem) + fase 'plugin'
assets/games/*.js     31 adapter + registry.js (render) + plugins.js (aturan) + util.js
assets/store.js       penyimpanan localStorage (skema v2 + migrasi)
assets/badges.js      daftar lencana, dibangun dari katalog
assets/net-snap.js    pembatas snapshot realtime + interpolasi
online.js             transport PeerJS (host otoritatif)
content/*.js          9 tema kartu, definisi game, data arkade
assets/css/*.css      tokens → app → catalog → games
```

Aturan pemisahan yang tidak boleh dilanggar:

1. **`app.js` tidak tahu aturan game.** `renderView` hanya menyiapkan chrome,
   menunggu, lalu menyerahkan ke `DUA_REGISTRY.render(ui, view, ctx)`.
2. **`engine.js` tidak tahu tampilan.** Ia hanya menghasilkan objek `view`.
3. **Data game ada di `content/`**, bukan di dalam renderer.
4. **Satu game = satu file** di `assets/games/` yang mendaftarkan diri sendiri.

## Alur data satu langkah

```
tekanan tombol → app.js ctx.act(action, value)
              → engine.act(p, action, value)
                   ├─ fase kartu  : aturan bawaan engine
                   └─ fase plugin : DUA_PLUGINS.get(id).handle(st, p, action, value, ctx)
              → engine menghitung viewFor(pemain)  (rahasia disaring di sini)
              → app.js renderView(view) → DUA_REGISTRY.render(ui, view, ctx)
```

`ctx` yang diterima aturan plugin: `addPoint(p, n)`, `addRound()`, `finish(text)`,
`names()`, `rng()`, `arcade` (isi `content/arcade.js`). Poin hanya boleh berubah
lewat `addPoint`, sehingga `scores` selalu sama dengan `got`.

## Kontrak adapter (`assets/games/registry.js`)

```js
R.register({
  id: 'chess',                 // wajib, sama dengan kunci DUA_GAMES
  kind: 'board',               // choices|quiz|memory|typing|board|hunt|rank|clue|move|slide|arcade
  version: 1,
  handoff: true,               // opsional: selalu minta serah perangkat
  how: { alat, steps: [..], menang, tips },   // isi sheet detail
  render(ui, v, ctx) {}        // opsional: override penuh
});
```

`render` menerima pembantu `ui`: `question`, `note`, `choiceList`, `memoryGrid`,
`secretInput`, `generic`, `el(tag, class, text)`, `btn(label, class, onAct)`.
Semua teks masuk lewat `textContent`; `innerHTML` hanya dipakai untuk SVG dari
`assets/art.js`.

## Kontrak aturan (`assets/games/plugins.js`)

```js
P.register({
  id: 'q20',
  version: 1,
  realtime: false,             // true → online.js mengirim snapshot 15 Hz
  init(ctx) {},                // -> state JSON-able
  handle(st, p, action, value, ctx) {},  // -> {ok:true} | {ok:false, error}
  view(st, p, ctx) {},         // -> potongan view, disaring PER PEMAIN
  target(st) {},               // opsional: {p, hand} routing serah-terima
  auto(st, p, ctx) {}          // opsional: [action, value] untuk audit otomatis
});
```

Hanya game berfase `plugin` yang punya entri di sini (22 dari 31). Sembilan game
kartu lama tetap memakai fase bawaan engine dan tidak disentuh.

## Batas privasi

`viewFor(p)` adalah **satu-satunya** yang boleh menyeberang ke perangkat lain.
Karena itu:

- kunci jawaban, kode sandi, kata target, dan kartu di tangan lawan disaring di
  `view(st, p, ctx)` — bukan disembunyikan di CSS;
- codewords hanya mengirim `shown` (separuh pasangan) + `pick`, tidak pernah
  `deck[].code`;
- q20 baru membuka rahasia di tahap pembukaan; taboo hanya mengirim kata ke
  juru petunjuk; UNO hanya mengirim tangan pemain itu sendiri + `count` lawan;
- tidak ada `pstate`, `rng`, `pool`, hash PIN, atau isi `localStorage` di view.

Semua ini diuji otomatis di `test/privacy.cjs` (ribuan asersi: sapuan 31 game
× 40 langkah, ditambah pemeriksaan khusus per game).

## Protokol online

Host otoritatif: tamu mengirim aksi, host yang menjalankan `engine.act`, lalu
menyiarkan hasilnya.

- Pesan biasa: `{t:'state', view}` — satu view per aksi.
- Game realtime (`badminton`): host menjalankan fisika langkah tetap 1/60 detik
  dan mengirim snapshot lewat `DuaSnap.snapshotter` maksimal **15 Hz**; tamu
  menghaluskan posisi dengan `DuaSnap.interp` + `DuaSnap.buffer` (delay gambar
  ±150 ms). Snapshot lebih rapat dari 66,67 ms dibuang, bukan diantrikan.
- Room menolak pemain ketiga; kode room = alamat peer di broker publik PeerJS.

## Penyimpanan

Satu kunci `localStorage`: `duahati`, skema **v2**:

```js
{ v:2, names, scores, rounds, hist, log, fav, stat{sesi,menang[2],seri,koop},
  played{game:n, 'theme:id':n, _end:n}, badges[], lvl, theme, anniv, myname,
  muted, dark, timer }
```

`parse()` membaca data lama (v1) apa adanya lalu menaikkannya ke v2; data rusak
dibuang, teks dipotong, daftar diiris (log 50, riwayat 20, lencana 60). Tulis
berikutnya selalu v2. `addResult()` mencatat satu sesi (statistik + log),
`tick()`/`fmt()` menangani timer (berhenti saat tab tersembunyi atau dialog
terbuka), `motionOk()` membaca `prefers-reduced-motion`.

## Strategi tes

| Lapis | Suite |
|---|---|
| Data & konten | `content.test.cjs` (778) |
| Aturan kartu | `engine.test.cjs` (130), `audit.cjs` (4717) |
| Halaman & alur | `flow.test.cjs` (112), `detail.test.cjs` (46) |
| Render per game | `registry.test.cjs` (367) |
| Online & transport | `online.test.cjs` (75), `pin.test.cjs` (23) |
| Game baru | `games.creative` (269), `games.puzzle` (255), `games.board` (226), `games.arcade` (128) |
| Profil & data | `stats.test.cjs` (114) |
| Privasi & responsif | `privacy.cjs` (3981), `responsive.cjs` (178) |

Tes game baru memakai sandbox `vm` (tanpa DOM) untuk aturan, dan `jsdom`
(`test/helpers.cjs`) untuk tampilan. Semua waktu dan acak disuntik agar hasilnya
deterministik; `window.DUA_NO_AUTO_LOOP` mematikan loop gambar badminton.
