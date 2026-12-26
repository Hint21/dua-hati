# PROGRES — DUA HATI ARCADE EXPANSION

Branch: `feature/dua-hati-arcade-expansion` (dari `21a9a5c`, tag `checkpoint-20261226-stage0`)

## Commit
| Tahap | Commit | Isi |
|---|---|---|
| 1 | `732aeb0` | tokens.css, app.css, catalog.css, games.css, assets/art.js, assets/brand/mark.svg, favicon |
| 2 | `794d299` | index.html + app.js: header brand, hero ≤40vh, panel Main Bersama, katalog 9 kartu, filter kategori/durasi/mode/favorit + search, panel profil/statistik, play shell |
| 3 | `c2e0518` | assets/steps.js, sheet `#gameDetail`, tombol info kartu, HUD `#shellPlayers`, meter `#progFill`, layar hasil `.result`, serah perangkat `.handoff`, `#roomState`, `#connBanner`, test/detail.test.cjs |
| 4 | _(commit berikut)_ | assets/games/registry.js (`W.DUA_REGISTRY`), 9 adapter `assets/games/<id>.js` dengan `how`, `steps.js` jadi cadangan kategori, `makeUi` + dispatch registry di `app.js`, test/registry.test.cjs |

## Baseline tes (jangan turun)
| Suite | Hasil |
|---|---|
| content.test.cjs | 775 lulus, 0 gagal |
| engine.test.cjs | 130 lulus, 0 gagal |
| audit.cjs | 4717 lulus, 0 gagal |
| flow.test.cjs | 112 lulus, 0 gagal (butuh NODE_PATH=%TEMP%\duahati-test\node_modules) |
| online.test.cjs | 75 lulus, 0 gagal (idem) |
| pin.test.cjs | 22 lulus, 0 gagal (idem) |
| detail.test.cjs | 46 lulus, 0 gagal (idem) — baru di Tahap 3 |
| registry.test.cjs | 122 lulus, 0 gagal (idem) — baru di Tahap 4 |

## Peta file
- `assets/css/tokens.css` — palet (#E85D86 primary, #19141F dark), spacing, radius, shadow, tipografi, `html.dark`
- `assets/css/app.css` — reset, header/nav, `.logo`, `.brand-word`, hero, `.panel`, `.btn`(ghost/quiet/sm/small), `.field`, `.chipbtn`, `.chip`, `.note`, room, grid utils
- `assets/css/catalog.css` — `.filterbar`, `.search-wrap/.search-clear/.has-value`, `.gamecard` + `.gamecard-main/.art/.body/.name/.desc/.meta/.tag(.online/.local/.hot)`, `.fav-btn`, `.empty`, stats/badge/history, `.overlay/.modal/.sheet`, `.toast`, footer
- `assets/css/games.css` — `.gameshell`, `.panel.gameshell`, `.gameshell-top`, `.gameplay`, `.question`, `.choice`, memgrid, board/cell/piece, four-grid, UNO, chess, canvas wrap, draw toolbar, touch-pad, handoff, result, talk-card, meter, spinner, `.reacts/.react`
- `assets/art.js` — `ART.heroArt()`, `ART.emptyArt(kind)`, `ART.gameArt({id,category,title})`, `ART.brandMark()` (semua SVG inline, tanpa aset eksternal)
- `assets/catalog-meta.js` — `window.DUA_CATALOG` = metadata 9 game (cat, dur, mode, hot)
- `assets/games/registry.js` — `W.DUA_REGISTRY` { register, get, has, list, size, howTo, render }: satu pintu pendaftaran game; `render(ui, view, ctx)` memilih papan kartu / input rahasia / render kustom adapter / renderer umum
- `assets/games/<id>.js` — 9 adapter (`truth, rather, quiz, this, likely, memory, story, mission, spicy`): `{id, kind, version, handoff?, how{alat,steps,menang,tips}}`; game baru cukup menambah satu file ini
- `assets/steps.js` — cadangan instruksi per kategori (`pasangan/kreatif/puzzle/papan/arkade`); `get(id)` ambil dari registry dulu
- `app.js` — `makeUi(body, ctx)` = `question/note/choiceList/memoryGrid/secretInput/generic`; `renderView` hanya: chrome → waiting → `DUA_REGISTRY.render(ui, v, ctx)`
- `app.js` — blok katalog mulai ~line 342: `ART`, `CATALOG`, `CATS`, `DURS`, `catMeta/catName/durName/modeName`, `F`, `isFav/toggleFav`, `matchesFilter`, `buildFilters`, `paintFilterState`, `paintGames`, `resetFilters`, `buildHome`; binding filter ~line 940-1000; bootstrap `[data-art]` (hero/empty/brand) sebelum `$('p1').value = ...`

## Aturan teknis yang wajib dipertahankan
- Jangan hapus blok `<style>` kritis kecil di `index.html` baris 11–24: flow.test.cjs:371-373 meng-assert string `/prefers-reduced-motion/`, `/min-height:44px/`, `/\.iconbtn\{width:44px;height:44px/` ada di outerHTML dokumen.
- `#games [data-game]` = 9 dan `data-game` ada di `<button class="gamecard-main">` (bukan di `article`).
- `#themes [data-theme]` = 9.
- `.logo` = role=button + tabindex=0, 5× tap/Enter ≤4000 ms → `#ownerModal`, PIN 290726 (hash, jangan ditulis plaintext).
- Semua label tombol & teks `.question` persis seperti kontrak tes.
- Tidak ada `<img>` di DOM (uji XSS).

## Langkah berikut — Tahap 5
Gelombang 1 game baru (kreatif): adapter mandiri di `assets/games/<id>.js` + entri `DUA_CATALOG`,
tanpa menyentuh `renderView`. `makeUi`/registry sudah siap dipakai.
Catatan terbuka: `.gameshell-top` masih dipakai stylesheet tapi markup baru pakai `.shell-hud` — rapikan di Tahap 5.
