# CHANGELOG — DUA HATI

Riwayat fitur disusun per tahap pada branch `feature/dua-hati-arcade-expansion`
(titik awal `21a9a5c`, tag `checkpoint-20261226-stage0`). Setiap tahap adalah
satu commit fitur + satu commit dokumentasi, dan setiap tahap harus meninggalkan
seluruh suite tes di 0 gagal.

## Tahap 1 — Fondasi visual
`732aeb0` · 4 file CSS (`tokens`, `app`, `catalog`, `games`), `assets/art.js`
(SVG inline: wordmark, ikon kategori, 31 ilustrasi game, penanda brand),
`assets/brand/mark.svg`, favicon. Palet, spacing, radius, bayangan, dan mode
gelap dipusatkan di `tokens.css`.

## Tahap 2 — Kerangka halaman
`794d299` · Header brand, hero ≤40vh, panel "Main Bersama", katalog 31 kartu,
filter kategori/durasi/mode + pencarian + favorit, panel profil/statistik, dan
cangkang layar permainan.

## Tahap 3 — Detail game & serah perangkat
`c2e0518` · `assets/steps.js`, sheet `#gameDetail` (spesifikasi, cara main,
tips), tombol info di setiap kartu, HUD `#shellPlayers`, meter `#progFill`,
layar hasil `.result`, layar serah perangkat `.handoff`, `#roomState`,
`#connBanner`, dan `test/detail.test.cjs`.

## Tahap 4 — Registry adapter
`2459304` · `assets/games/registry.js` (`W.DUA_REGISTRY`) + 9 adapter game kartu
dengan `how`; `renderView` di `app.js` menjadi dispatcher tipis; `test/registry.test.cjs`.

## Tahap 5 — Fase `plugin` + 10 game kreatif
`41e0fb3` · Fase baru `plugin` di `engine.js` (`W.DUA_PLUGINS`),
`assets/games/{plugins,util}.js`, dan 10 aturan game: Topik Obrolan, Blind
Ranking, Taboo Berdua, 20 Pertanyaan, Kecepatan Kategori, Rantai Kata, Word
Battle, Tebak Emoji, Gambar & Tebak, Photo Hunt. Data di `content/arcade.js`,
`test/games.creative.test.cjs` (269 asersi).

## Tahap 6 — 5 game puzzle & kerja sama
`e650198` · Mini Escape Room, Kode Berdua, Codebreaker, Temukan Jalan Bersama,
Puzzle Foto Bersama. Kind render baru `move` dan `slide`; privasi codewords
dikunci (view hanya memuat `shown` + `pick`), `test/games.puzzle.test.cjs` (255).

## Tahap 7 — 6 game papan & kartu
`00bfdd4` · Ular Tangga, Ludo Mini, UNO Berdua, Catur Berdua, Monopoli Keliling,
Empat Sejajar. Kind `board`. Perbaikan: sewa monopoli benar-benar pindah ke
pemilik properti (sebelumnya koin hilang ke bank), bangkrut = lawan menang,
80 giliran tanpa bangkrut = koin terbanyak menang. `test/games.board.test.cjs` (226).

## Tahap 8 — Badminton Duel + protokol realtime
`aa66554` · Fisika kok langkah tetap 1/60 detik (gravitasi 34, servis 62, batas
150, pantulan 0,9), pemukul dibatasi tepi lapangan, set 11 poin, best-of-three.
`assets/net-snap.js` (`DuaSnap`): snapshot 15 Hz, interpolasi, buffer 2 detik.
`online.js` memakai jalur snapshot hanya untuk game bertanda `realtime`. Loop
gambar hanya jalan di host dan berhenti sendiri bila permainan berganti.
`test/games.arcade.test.cjs` (128).

## Tahap 9 — Penyimpanan v2, lencana, statistik
`cb16ab4` · `assets/store.js` skema v2 dengan migrasi otomatis dari bentuk lama,
sanitasi data rusak, `addResult()`, `tick()`, `motionOk()`. `assets/badges.js`:
39 lencana (8 perjalanan + satu per game, dibangun dari katalog sehingga game
baru otomatis dapat lencana). Kartu statistik (sesi/menang/seri/kompak), tombol
favorit, riwayat, dan sakelar suara/timer memakai store. `test/stats.test.cjs` (114).

## Tahap 10 — Audit, dokumentasi, panduan playtest
`test/privacy.cjs` (3981 asersi): rahasia tiap game tidak bocor ke pemain lain,
tidak ada `pstate`/`rng`/`pool`/hash PIN di view, nama berbahaya tetap teks,
`localStorage` bersih, transport hanya mengirim view.
`test/responsive.cjs` (178 asersi): setiap kelas yang dipakai renderer punya
aturan CSS, meta viewport, `overflow-x` aman, kontainer bergeser, target sentuh
≥44 px, teks panjang aman, breakpoint HP/desktop, `prefers-reduced-motion`,
tanpa aset dari internet, dan halaman tetap hidup di 320/360/390/430/768/1280 px.
Perbaikan nyata dari audit: `.hud-set` dan `.hud-kendali` dipakai
`assets/games/badminton.js` tapi belum punya aturan CSS (skor set dan status
servis/rally tampil tanpa gaya); `.clue-word` diberi `overflow-wrap` agar kata
panjang tidak menembus layar. Blok lapangan (`.court`, `.paddle`, `.shuttle`,
`.court-hud`, `.court-pad`, `.court-btn`) sendiri sudah ada sejak Tahap 8 —
sempat ditambahkan ulang saat audit, lalu duplikatnya dibuang agar hanya ada
satu definisi per kelas.
Dokumentasi: `README.md` diperbarui (31 game, 15 suite), ditambah
`ARCHITECTURE.md`, `CHANGELOG.md`, dan `PLAYTEST.md`.
