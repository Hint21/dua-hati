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

## Baseline tes (jangan turun)
| Suite | Hasil |
|---|---|
| content.test.cjs | 778 lulus, 0 gagal |
| engine.test.cjs | 130 lulus, 0 gagal |
| audit.cjs | 4717 lulus, 0 gagal |
| flow.test.cjs | 112 lulus, 0 gagal (butuh NODE_PATH=%TEMP%\duahati-test\node_modules) |
| online.test.cjs | 75 lulus, 0 gagal (idem) |
| pin.test.cjs | 22 lulus, 0 gagal (idem) |
| detail.test.cjs | 46 lulus, 0 gagal (idem) — baru di Tahap 3 |
| pin.test.cjs | 23 lulus, 0 gagal (idem) |
| registry.test.cjs | 232 lulus, 0 gagal (idem) — Tahap 4, diperluas ke 19 adapter |
| games.creative.test.cjs | 269 lulus, 0 gagal (idem) — baru di Tahap 5 |
| registry.test.cjs | 288 lulus, 0 gagal (idem) — Tahap 6, 24 adapter + kind move/slide |
| games.puzzle.test.cjs | 255 lulus, 0 gagal (idem) — baru di Tahap 6 |

## Peta file
- `assets/css/tokens.css` — palet (#E85D86 primary, #19141F dark), spacing, radius, shadow, tipografi, `html.dark`
- `assets/css/app.css` — reset, header/nav, `.logo`, `.brand-word`, hero, `.panel`, `.btn`(ghost/quiet/sm/small), `.field`, `.chipbtn`, `.chip`, `.note`, room, grid utils
- `assets/css/catalog.css` — `.filterbar`, `.search-wrap/.search-clear/.has-value`, `.gamecard` + `.gamecard-main/.art/.body/.name/.desc/.meta/.tag(.online/.local/.hot)`, `.fav-btn`, `.empty`, stats/badge/history, `.overlay/.modal/.sheet`, `.toast`, footer
- `assets/css/games.css` — `.gameshell`, `.panel.gameshell`, `.gameshell-top`, `.gameplay`, `.question`, `.choice`, memgrid, board/cell/piece, four-grid, UNO, chess, canvas wrap, draw toolbar, touch-pad, handoff, result, talk-card, meter, spinner, `.reacts/.react`
- `assets/art.js` — `ART.heroArt()`, `ART.emptyArt(kind)`, `ART.gameArt({id,category,title})`, `ART.brandMark()` (semua SVG inline, tanpa aset eksternal)
- `assets/catalog-meta.js` — `window.DUA_CATALOG` = metadata 19 game (cat, dur, mode, hot)
- `assets/games/registry.js` — `W.DUA_REGISTRY` { register, get, has, list, size, howTo, render }: satu pintu pendaftaran game; `render(ui, view, ctx)` memilih papan kartu / input rahasia / render kustom adapter / renderer umum
- `assets/games/<id>.js` — 9 adapter (`truth, rather, quiz, this, likely, memory, story, mission, spicy`): `{id, kind, version, handoff?, how{alat,steps,menang,tips}}`; game baru cukup menambah satu file ini
- `assets/steps.js` — cadangan instruksi per kategori (`pasangan/kreatif/puzzle/papan/arkade`); `get(id)` ambil dari registry dulu
- `app.js` — `makeUi(body, ctx)` = `question/note/choiceList/memoryGrid/secretInput/generic`; `renderView` hanya: chrome → waiting → `DUA_REGISTRY.render(ui, v, ctx)`
- `app.js` — blok katalog mulai ~line 342: `ART`, `CATALOG`, `CATS`, `DURS`, `catMeta/catName/durName/modeName`, `F`, `isFav/toggleFav`, `matchesFilter`, `buildFilters`, `paintFilterState`, `paintGames`, `resetFilters`, `buildHome`; binding filter ~line 940-1000; bootstrap `[data-art]` (hero/empty/brand) sebelum `$('p1').value = ...`

## Aturan teknis yang wajib dipertahankan
- Jangan hapus blok `<style>` kritis kecil di `index.html` baris 11–24: flow.test.cjs:371-373 meng-assert string `/prefers-reduced-motion/`, `/min-height:44px/`, `/\.iconbtn\{width:44px;height:44px/` ada di outerHTML dokumen.
- `#games [data-game]` = 19 dan `data-game` ada di `<button class="gamecard-main">` (bukan di `article`).
- `#themes [data-theme]` = 9.
- `.logo` = role=button + tabindex=0, 5× tap/Enter ≤4000 ms → `#ownerModal`, PIN 290726 (hash, jangan ditulis plaintext).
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

## Langkah berikut — Tahap 7
Gelombang 3: game papan & kartu (UNO 108 kartu, catur, dam, monopoli 32 petak) —
aturan di `assets/games/`, render papan di adapter sendiri, semua lewat fase `plugin`.
