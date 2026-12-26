# PROGRES — DUA HATI ARCADE EXPANSION

Branch: `feature/dua-hati-arcade-expansion` (dari `21a9a5c`, tag `checkpoint-20261226-stage0`)

## Commit
| Tahap | Commit | Isi |
|---|---|---|
| 1 | `732aeb0` | tokens.css, app.css, catalog.css, games.css, assets/art.js, assets/brand/mark.svg, favicon |
| 2 | `794d299` | index.html + app.js: header brand, hero ≤40vh, panel Main Bersama, katalog 9 kartu, filter kategori/durasi/mode/favorit + search, panel profil/statistik, play shell |
| 3 | `c2e0518` | assets/steps.js, sheet `#gameDetail`, tombol info kartu, HUD `#shellPlayers`, meter `#progFill`, layar hasil `.result`, serah perangkat `.handoff`, `#roomState`, `#connBanner`, test/detail.test.cjs |
| 4 | `2459304` | assets/games/registry.js (`W.DUA_REGISTRY`), 9 adapter `assets/games/<id>.js` dengan `how`, `steps.js` jadi cadangan kategori, `makeUi` + dispatch registry di `app.js`, test/registry.test.cjs |
| 6 | `e650198` | 5 game puzzle & kerja sama (escape, codewords, codebreaker, maze, slidepuzzle), kind `move`+`slide`, data di content/arcade.js, test/games.puzzle.test.cjs |
| 5 | `41e0fb3` | fase `plugin` di engine.js (`W.DUA_PLUGINS`), assets/games/{plugins,util} + 10 aturan kreatif (talk, ranking, taboo, q20, speed, wordchain, wordbattle, emoji, draw, photo), content/arcade.js, 10 entri DUA_GAMES, test/games.creative.test.cjs |
| 8 | `aa66554` | Badminton Duel (fisika 1/60, set 11 poin, best-of-three, loop gambar hanya host) + `assets/net-snap.js` (`DuaSnap` 15 Hz, interp, buffer) + `online.js` snapshot realtime + test/games.arcade.test.cjs |
| 7 | `00bfdd4` | 6 game papan & kartu (four, ladder, ludo, uno, chess, monopoly), kind `board`, data di content/arcade.js, sewa monopoli masuk ke pemilik, test/games.board.test.cjs |
| 9 | `cb16ab4` | assets/store.js (skema v2 + migrasi + addResult/tick/motionOk), assets/badges.js (39 lencana dari katalog), kartu statistik + favorit + riwayat di app.js, test/stats.test.cjs |

## Baseline tes (jangan turun)
| Suite | Hasil |
|---|---|
| content.test.cjs | 778 lulus, 0 gagal |
| engine.test.cjs | 130 lulus, 0 gagal |
| audit.cjs | 4717 lulus, 0 gagal |
| flow.test.cjs | 112 lulus, 0 gagal (butuh NODE_PATH=%TEMP%\duahati-test\node_modules) |
| online.test.cjs | 75 lulus, 0 gagal (idem) |
| pin.test.cjs | 23 lulus, 0 gagal (idem) |
| detail.test.cjs | 46 lulus, 0 gagal (idem) — baru di Tahap 3 |
| registry.test.cjs | 367 lulus, 0 gagal (idem) — Tahap 8, 31 adapter + kind board/move/slide/arcade |
| games.creative.test.cjs | 269 lulus, 0 gagal (idem) — baru di Tahap 5 |
| games.puzzle.test.cjs | 255 lulus, 0 gagal (idem) — baru di Tahap 6 |
| games.board.test.cjs | 226 lulus, 0 gagal (idem) — baru di Tahap 7 |
| games.arcade.test.cjs | 128 lulus, 0 gagal (idem) — baru di Tahap 8 |
| stats.test.cjs | 114 lulus, 0 gagal (idem) — baru di Tahap 9 |
| privacy.cjs | 3981 lulus, 0 gagal (idem) — baru di Tahap 10, audit kebocoran rahasia |
| responsive.cjs | 178 lulus, 0 gagal (idem) — baru di Tahap 10, CSS & lebar layar |

## Peta file
- `assets/css/tokens.css` — palet (#E85D86 primary, #19141F dark), spacing, radius, shadow, tipografi, `html.dark`
- `assets/css/app.css` — reset, header/nav, `.logo`, `.brand-word`, hero, `.panel`, `.btn`(ghost/quiet/sm/small), `.field`, `.chipbtn`, `.chip`, `.note`, room, grid utils
- `assets/css/catalog.css` — `.filterbar`, `.search-wrap/.search-clear/.has-value`, `.gamecard` + `.gamecard-main/.art/.body/.name/.desc/.meta/.tag(.online/.local/.hot)`, `.fav-btn`, `.empty`, stats/badge/history, `.overlay/.modal/.sheet`, `.toast`, footer
- `assets/css/games.css` — `.gameshell`, `.panel.gameshell`, `.gameshell-top`, `.gameplay`, `.question`, `.choice`, memgrid, board/cell/piece, four-grid, UNO, chess, canvas wrap, draw toolbar, touch-pad, handoff, result, talk-card, meter, spinner, `.reacts/.react`
- `assets/art.js` — `ART.heroArt()`, `ART.emptyArt(kind)`, `ART.gameArt({id,category,title})`, `ART.brandMark()` (semua SVG inline, tanpa aset eksternal)
- `assets/catalog-meta.js` — `window.DUA_CATALOG` = metadata 31 game (cat, dur, mode, hot)
- `assets/store.js` — `W.DuaStore` { VERSION 2, KEY 'duahati', MAX_HIST 20, MAX_LOG 50 }: `parse`/`serialize`/`upgrade` (migrasi v1→v2 + sanitasi), `addResult(S, {game, title, got, result, at})` → `{seri, menang, skor}`, `tick({left, hidden, overlay})`, `fmt`, `motionOk(media)
- `assets/badges.js` — `W.DuaBadges` { BASE (8 lencana perjalanan), list(games), find(games, id), check(S, games) }: lencana per game dibangun dari katalog, jadi game baru otomatis dapat lencana
- `assets/games/plugins.js` — `W.DUA_PLUGINS` { register, get, has, list, size }: 22 aturan game fase `plugin` (init/handle/view/target/auto + tanda `realtime`)
- `assets/games/registry.js` — `W.DUA_REGISTRY` { register, get, has, list, size, howTo, render }: satu pintu pendaftaran game; `render(ui, view, ctx)` memilih papan kartu / input rahasia / render kustom adapter / renderer umum
- `assets/games/<id>.js` — 31 adapter (`truth, rather, quiz, this, likely, memory, story, mission, spicy, talk, ranking, taboo, q20, speed, wordchain, wordbattle, emoji, draw, photo, escape, codewords, codebreaker, maze, slidepuzzle, ladder, ludo, uno, chess, monopoly, four, badminton`): `{id, kind, version, handoff?, how{alat,steps,menang,tips}, render?}`; game baru cukup menambah satu file ini
- `assets/steps.js` — cadangan instruksi per kategori (`pasangan/kreatif/puzzle/papan/arkade`); `get(id)` ambil dari registry dulu
- `app.js` — `makeUi(body, ctx)` = `question/note/choiceList/memoryGrid/secretInput/generic`; `renderView` hanya: chrome → waiting → `DUA_REGISTRY.render(ui, v, ctx)`
- `app.js` — blok katalog mulai ~line 342: `ART`, `CATALOG`, `CATS`, `DURS`, `catMeta/catName/durName/modeName`, `F`, `isFav/toggleFav`, `matchesFilter`, `buildFilters`, `paintFilterState`, `paintGames`, `resetFilters`, `buildHome`; binding filter ~line 940-1000; bootstrap `[data-art]` (hero/empty/brand) sebelum `$('p1').value = ...`

## Aturan teknis yang wajib dipertahankan
- Jangan hapus blok `<style>` kritis kecil di `index.html` baris 11–24: flow.test.cjs:371-373 meng-assert string `/prefers-reduced-motion/`, `/min-height:44px/`, `/\.iconbtn\{width:44px;height:44px/` ada di outerHTML dokumen.
- `#games [data-game]` = 31 dan `data-game` ada di `<button class="gamecard-main">` (bukan di `article`).
- `#themes [data-theme]` = 9.
- `.logo` = role=button + tabindex=0, 5× tap/Enter ≤4000 ms → `#ownerModal`, PIN owner (hash saja, `PIN_HASH` di `app.js`; angka PIN tidak pernah ditulis di repo — tes memakainya lewat `test/owner-pin.cjs`).
- Semua label tombol & teks `.question` persis seperti kontrak tes.
- Tidak ada `<img>` di DOM (uji XSS).

## Catatan Tahap 5
- Engine punya fase baru `plugin`: `engine.js` meneruskan `target/act/view/auto` ke `W.DUA_PLUGINS.get(id)`.
- `app.js` `onLocalChange` mempertahankan serah perangkat hanya bila fase tetap `plugin` dan pemain sasaran sama
  (papan gambar & urutan pilihan butuh aksi beruntun); fase lain tetap minta serah tiap ganti fase.
- `registry.js` menerima `kind` baru: typing, board, hunt, rank, clue (dipakai view plugin).
- `test/audit.cjs` hanya menyapu 9 game kartu (fase prompt/quiz/pick/mem); game plugin diuji di `games.creative.test.cjs`.
- `.gameshell-top` ternyata masih dipakai `index.html:193`, jadi tidak dihapus.

## Catatan Tahap 6
- 5 game puzzle memakai fase `plugin` yang sama; masing-masing mendaftar ke `DUA_PLUGINS` + `DUA_REGISTRY` dari filenya sendiri.
- `registry.js` dapat kind baru `move` (maze, papan + pad 4 arah) dan `slide` (slidepuzzle, papan geser) — renderer sendiri, bukan `.choices`.
- Privasi codewords: view hanya memuat `shown` (separuh pasangan) + `pick`; `deck[].code` mentah tidak pernah masuk view.
- Data peta labirin & papan geser ada di `content/arcade.js` (`DUA_ARCADE.maze`, `.slides`).

## Catatan Tahap 7
- 6 game papan/kartu memakai fase `plugin` + `kind: 'board'`; masing-masing mendaftar ke `DUA_PLUGINS` dan `DUA_REGISTRY` dari filenya sendiri.
- `chess.js` memakai pencarian pseudo-legal lalu menyaring langkah yang membuat raja sendiri diskak; seri bila papan terkunci, tinggal dua raja, atau 100 langkah.
- `monopoly.js`: `settle(st, p, amount, ctx, to)` — sewa benar-benar pindah ke pemilik properti (sebelumnya koin menghilang ke bank); bangkrut = lawan langsung menang; 80 giliran tanpa bangkrut = koin terbanyak menang, koin sama = seri.
- `ladder.js` butuh angka pas untuk petak 100; `ludo.js` hanya keluar base dengan dadu 6 dan memakan keping lawan di petak yang sama.
- Renderer papan memakai kelas yang sudah ada (`.board/.cell/.piece`, `.chess-board`, `.four-*`, `.hand/.uno-card`) — tidak ada kelas paralel baru, hanya dua aturan posisi keping p0/p1 di games.css.
- `test/registry.test.cjs` dapat cabang `kind === 'board'`: papan dianggap tampil bila ada salah satu dari `.choices button`, `.chess-sq`, `.four-drop`, `.hand .uno-card`, atau `.board .cell`.
- `test/registry.test.cjs` juga menguji `steps.js` cadangan pakai id asing (`game-yang-tidak-ada`), bukan `uno`, karena `uno` sekarang punya adapter.

## Catatan Tahap 8
- Badminton memakai fase `plugin` dengan `realtime: true`. `plugins.js` kini menyimpan tanda itu di entri aturannya, sehingga `online.js` tahu kapan harus memakai jalur snapshot (bukan satu view per aksi).
- Fisika kok langkah tetap `dt = 1/60`: gravitasi 34, kecepatan servis 62, batas 150, pantulan dinding 0,9, pukulan mempercepat 1,05. Sudut servis diambil dari jumlah tick (bukan rng) supaya hasilnya sama di semua HP.
- Satu aksi `tick` maksimal 30 langkah; `pause` membuat tick diabaikan. Pemukul dibatasi `PAD_H/2` dari tepi atas/bawah.
- Loop gambar (`requestAnimationFrame`) hanya dijalankan pemain 0 (host / HP lokal) dan berhenti sendiri bila aksi `tick` ditolak (game sudah berganti). Tes mematikan loop lewat `window.DUA_NO_AUTO_LOOP`.
- `assets/net-snap.js` tidak menyentuh DOM dan tidak memakai timer: `now` disuntik, jadi bisa diuji dengan jam palsu. `snapshotter` membatasi kiriman 15 Hz (66,67 ms) dan menyimpan yang terbaru untuk `flush`; `buffer` menyimpan 2 detik riwayat dan memberi posisi yang diinterpolasi untuk tamu (delay gambar).
- Satu HP: `target()` memindahkan giliran ke pemegang servis, sehingga tombol Servis aktif untuk pemain yang berhak. Di mode online, tombol Servis mati bila `kendali !== mine`.

## Catatan Tahap 9
- Satu sumber kebenaran data = `assets/store.js`. Bentuk lama (v1) dibaca apa adanya lalu dinaikkan ke v2 saat dibaca; penulisan berikutnya selalu v2, dan data lama (skor, riwayat, nama, tanggal, level, tema, lencana) tidak hilang.
- `parse()` membershipkan data rusak: tipe salah dibuang, teks dipotong, daftar diiris (log 50, riwayat 20, lencana 60), nama theme asing tidak bikin crash. Skor berbentuk teks (`'1'`) tetap dihitung — adapter lama mengirim teks.
- `addResult()` mengisi statistik (sesi, menang per pemain, seri, kompak = dua-duanya dapat poin) dan log terstruktur. Pemenang dikembalikan ke layar hasil, jadi logika "seri/kompak" tidak diduplikasi di `app.js`.
- Lencana dinamis: 8 lencana perjalanan (`assets/badges.js` BASE) + satu lencana per game dari katalog → 39 sekarang, otomatis bertambah kalau katalog bertambah. `check()` tidak pernah menambah id ganda.
- Timer dipindah ke `STORE.tick()`: tab tersembunyi (`hidden`) atau dialog terbuka (`overlay`) tidak memotong waktu, dan `fmt()` selalu `0:0X`.
- `prefers-reduced-motion` dimatikan lewat `STORE.motionOk()` → `REDUCE` di `app.js`; semua konfeti/celebrate lewat satu pembungkus, jadi tidak ada animasi besar saat pengguna memintanya berhenti.
- `test/stats.test.cjs` menjalankan aplikasi sungguhan di jsdom (bukan hanya modul): migrasi dari data v1, tombol favorit (`#games [data-fav]` — tombolnya saudara `.gamecard-main`, bukan anak `[data-game]`), main sampai selesai, lalu kartu statistik di beranda.

## Catatan Tahap 10
- Audit privasi (`test/privacy.cjs`, 3981 asersi) menyapu 31 game × 40 langkah lalu membedah pesan yang dikirim: yang boleh lewat hanya `viewFor`, bukan state. Tidak ada `pstate`, `rng`, `pool`, kartu tangan lawan, kunci jawaban, atau hash PIN yang ikut. Nama pemain berbahaya (tag, kutip, emoji) tetap teks. `localStorage` tidak pernah menyimpan rahasia.
- Audit responsif (`test/responsive.cjs`, 178 asersi) mencocokkan setiap kelas yang dipakai renderer dengan aturan CSS-nya, lalu memeriksa meta viewport, `overflow-x`, kontainer yang memang digeser, target sentuh ≥44 px, teks panjang, breakpoint 320–1280 px, `prefers-reduced-motion`, dan tidak ada aset dari internet.
- Dua celah nyata ketemu dan ditutup: `.hud-set` + `.hud-kendali` dipakai `badminton.js` tapi belum punya aturan CSS, dan `.clue-word` (Taboo) tidak punya `overflow-wrap` sehingga kata panjang menembus layar.
- Blok lapangan `.court`/`.paddle`/`.shuttle` sudah ada sejak Tahap 8. Saat audit sempat ditambahkan ulang dan sempat ada dua definisi; duplikat dibuang supaya satu kelas = satu definisi, dan `test/responsive.cjs` menegaskan itu.
- Dokumentasi: `README.md` (31 game, 15 suite, cara tes), `ARCHITECTURE.md` (alur data, kontrak adapter, protokol online, batas privasi), `PLAYTEST.md` (uji manual per game + cek visual yang tidak bisa dijsdom), `CHANGELOG.md` (riwayat per tahap).

## Status akhir
Semua 10 tahap selesai. 31 game (9 kartu lama + 22 fase `plugin`), 15 suite tes, 0 gagal.
