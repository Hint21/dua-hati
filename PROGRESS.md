# PROGRES — DUA HATI ARCADE EXPANSION

Branch: `feature/dua-hati-arcade-expansion` (dari `21a9a5c`, tag `checkpoint-20261226-stage0`)

## Commit
| Tahap | Commit | Isi |
|---|---|---|
| 1 | `732aeb0` | tokens.css, app.css, catalog.css, games.css, assets/art.js, assets/brand/mark.svg, favicon |
| 2 | `794d299` | index.html + app.js: header brand, hero ≤40vh, panel Main Bersama, katalog 9 kartu, filter kategori/durasi/mode/favorit + search, panel profil/statistik, play shell |
| 3 | `c2e0518` | assets/steps.js, sheet `#gameDetail`, tombol info kartu, HUD `#shellPlayers`, meter `#progFill`, layar hasil `.result`, serah perangkat `.handoff`, `#roomState`, `#connBanner`, test/detail.test.cjs |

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

## Peta file
- `assets/css/tokens.css` — palet (#E85D86 primary, #19141F dark), spacing, radius, shadow, tipografi, `html.dark`
- `assets/css/app.css` — reset, header/nav, `.logo`, `.brand-word`, hero, `.panel`, `.btn`(ghost/quiet/sm/small), `.field`, `.chipbtn`, `.chip`, `.note`, room, grid utils
- `assets/css/catalog.css` — `.filterbar`, `.search-wrap/.search-clear/.has-value`, `.gamecard` + `.gamecard-main/.art/.body/.name/.desc/.meta/.tag(.online/.local/.hot)`, `.fav-btn`, `.empty`, stats/badge/history, `.overlay/.modal/.sheet`, `.toast`, footer
- `assets/css/games.css` — `.gameshell`, `.panel.gameshell`, `.gameshell-top`, `.gameplay`, `.question`, `.choice`, memgrid, board/cell/piece, four-grid, UNO, chess, canvas wrap, draw toolbar, touch-pad, handoff, result, talk-card, meter, spinner, `.reacts/.react`
- `assets/art.js` — `ART.heroArt()`, `ART.emptyArt(kind)`, `ART.gameArt({id,category,title})`, `ART.brandMark()` (semua SVG inline, tanpa aset eksternal)
- `assets/catalog-meta.js` — `window.DUA_CATALOG` = metadata 9 game (cat, dur, mode, hot)
- `app.js` — blok katalog mulai ~line 342: `ART`, `CATALOG`, `CATS`, `DURS`, `catMeta/catName/durName/modeName`, `F`, `isFav/toggleFav`, `matchesFilter`, `buildFilters`, `paintFilterState`, `paintGames`, `resetFilters`, `buildHome`; binding filter ~line 940-1000; bootstrap `[data-art]` (hero/empty/brand) sebelum `$('p1').value = ...`

## Aturan teknis yang wajib dipertahankan
- Jangan hapus blok `<style>` kritis kecil di `index.html` baris 11–24: flow.test.cjs:371-373 meng-assert string `/prefers-reduced-motion/`, `/min-height:44px/`, `/\.iconbtn\{width:44px;height:44px/` ada di outerHTML dokumen.
- `#games [data-game]` = 9 dan `data-game` ada di `<button class="gamecard-main">` (bukan di `article`).
- `#themes [data-theme]` = 9.
- `.logo` = role=button + tabindex=0, 5× tap/Enter ≤4000 ms → `#ownerModal`, PIN 290726 (hash, jangan ditulis plaintext).
- Semua label tombol & teks `.question` persis seperti kontrak tes.
- Tidak ada `<img>` di DOM (uji XSS).

## Langkah berikut — Tahap 4
Registry modular + adapter engine untuk 9 game lama.
Target: `assets/games/<id>.js` mendaftar ke `W.DUA_REGISTRY` (id, meta, mount(el, ctx)),
`engine.js` tetap sumber state, `app.js` memanggil adapter lewat registry (bukan if/else per game).
