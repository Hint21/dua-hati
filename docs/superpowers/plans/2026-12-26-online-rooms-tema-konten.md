# Dua Hati Online + Tema + Konten — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Dua Hati bisa dimainkan dua orang dari perangkat berbeda (room online PeerJS), dengan 8 tema + Campur dan ±792 kartu baru termasuk game Cerita Berdua.

**Architecture:** `content/*.js` menyimpan data tema & kartu; `engine.js` adalah mesin aturan murni (state + `act()` + `viewFor(pemain)`) tanpa DOM; `app.js` merender view untuk mode lokal dan host online; `online.js` membungkus PeerJS (host = pemain 0, tamu = pemain 1, host mengirim `viewFor(1)` saja).

**Tech Stack:** HTML/CSS/JS klasik (tanpa bundler), PeerJS 1.5.4 (`vendor/peerjs.min.js`), tes jsdom di Node 24.

**Spec:** `docs/superpowers/specs/2026-12-26-online-rooms-tema-konten-design.md`

## Global Constraints

- Bahasa UI Indonesia; nada konten ramah LDR: semua kartu bisa dimainkan jarak jauh, kartu fisik diberi alternatif jarak jauh.
- Semua teks dari pengguna (nama, jawaban, kartu paksa owner) dirender lewat `esc()`/`textContent`.
- Batas: nama ≤ 18 huruf, jawaban quiz ≤ 120 huruf, nilai aksi tamu string ≤ 200 huruf, kartu paksa ≤ 160.
- `DEAL = 10` kartu per permainan; memory 8 pasangan emoji.
- Kode room: 5 huruf dari `ABCDEFGHJKMNPQRSTUVWXYZ23456789`; ID peer host `duahati-v1-<KODE>`.
- Konten: per tema `quiz r8/b4, truth r10/b5, rather r8/b4, this r8/b4, likely r8/b4, mission r8/b4, spicy r6/b4, story r10/b4`.
- Tes dijalankan: `NODE_PATH=%TEMP%\duahati-test\node_modules node test/<file>.cjs`.
- Commit di repo `C:\Users\ILHAM AR\dua-hati-site` (branch `main`), push ke `Hint21/dua-hati`.

## Review Focus

- Tamu mengirim aksi saat bukan gilirannya, aksi tak dikenal, atau nilai bukan angka → ditolak, state tidak berubah.
- Dua pemain memilih bersamaan (balapan pesan `pick`) → dua pilihan tercatat rahasia, tidak saling menimpa; hasil baru tampil setelah keduanya memilih.
- Timer mismatch memory (800 ms) masih berjalan saat host menekan "Ganti game"/"Main lagi" → timer lama tidak boleh mengubah state game baru.
- Tamu konek ulang di tengah quiz/memory → menerima view terbaru tanpa pernah menerima jawaban rahasia sebelum fase reveal.
- Nama/jawaban panjang atau berisi HTML dari tamu → dipotong, di-escape, tidak error.

---

### Task 1: Data tema & konten

**Files:**
- Create: `content/themes.js`, `content/manis.js`, `content/kenalan.js`, `content/deep.js`, `content/kenangan.js`, `content/masadepan.js`, `content/lucu.js`, `content/romantis.js`, `content/harian.js`
- Test: `test/content.test.cjs`

**Interfaces:**
- Produces: `window.DUA_THEMES` = `[{id, name, emoji, desc}]` urutan: mix, manis, kenalan, deep, kenangan, masadepan, lucu, romantis, harian.
  `window.DUA_GAMES` = `{quiz:{title,emoji,desc}, truth, rather, this, likely, memory, mission, spicy, story}` (urutan tampil: quiz, truth, rather, this, likely, memory, mission, spicy, story).
  `window.DUA_CONTENT[id]` = `{mem:[8 emoji], quiz:{r,b}, truth, rather, this, likely, mission, spicy, story}`.

- [ ] **Step 1: Tulis `test/content.test.cjs`** — cek: semua 9 tema ada; 8 tema konten punya semua 8 game × level r/b dengan panjang minimal persis (8/4,10/5,8/4,8/4,8/4,8/4,6/4,10/4); `mem` 8 emoji unik; total kartu ≥ 700; tidak ada duplikat dalam satu pool; `truth` diawali `J:`/`T:`; `rather`/`this` berisi tepat satu `/`; tidak ada `|` di kartu; panjang kartu ≤ 140; `story`/`mission`/`spicy` tidak memuat kata terlarang tanpa alternatif (cek regex `/\b(suapi|cium bibir|telanjang)\b/i` → gagal).
- [ ] **Step 2: Jalankan tes → FAIL** (file belum ada).
- [ ] **Step 3: Tulis `content/themes.js`**, lalu 8 file tema; tiap file `(window.DUA_CONTENT=window.DUA_CONTENT||{}).manis={...}`. Konten ditulis tangan sesuai §4.2 & nada LDR.
- [ ] **Step 4: Jalankan `node test/content.test.cjs` → PASS.**
- [ ] **Step 5: Commit** `feat: add themes and ~792 cards`.

### Task 2: Engine aturan permainan

**Files:**
- Create: `engine.js`
- Test: `test/engine.test.cjs`

**Interfaces:**
- `window.DuaEngine = { createSession, DEAL:10 }`; di Node tes dibaca lewat `window.DuaEngine` setelah skrip dimuat di jsdom.
- `createSession(opts)` opts: `{mode:'local'|'online', names:[a,b], scores:[0,0], rounds:0, hist:[], theme:'mix', lvl:'ringan', rng:Math.random, timeout:(fn,ms)=>setTimeout(fn,ms), onChange:fn}` → `session` dengan properti `s` (state), `act(p, action, value) → {ok:true}|{ok:false,error}`, `viewFor(p) → view`, `setForced(text)`.
- `viewFor(p)` selalu berisi: `phase, game, gameTitle, desc, prompt, kind, choices[{label,action,value}], note, wait, canFlip, memory[{label,state}]|null, names, scores, rounds, hist, theme, lvl, turn, turnTag, progress, result`.
- Fase & aksi: `menu` (`start, theme, level, names, guestName`; `next`/`again`/`menu` khusus p=0), `prompt` (`done, skip` p=turn), `quizAnswer` (`answer` p=turn), `quizGuess` (`reveal` p=1-turn), `quizReveal` (`correct, wrong` p=1-turn), `pick` (`pick` 0/1, pemain yang belum memilih), `reveal` (`next` p=0), `mem` (`flip` indeks 0..15 p=turn saat tidak lock), `end` (`again, menu` p=0).
- `onChange` dipanggil setiap state berubah, termasuk setelah timer mismatch memory selesai.

- [ ] **Step 1: Tulis tes engine** (minimal): truth selesai/skip + giliran; quiz lengkap (rahasia tidak ada di `JSON.stringify(viewFor(penebak))` sebelum `reveal`, jawaban kosong/terlalu panjang ditolak, salah tebak tanpa poin, giliran bergantian); rather/this/likely (pilihan rahasia, kompak +1 keduanya, beda tanpa poin, `next` hanya p=0); memory (mismatch lock + timeout → tutup + tukar giliran, cocok lanjut giliran sama, 8 pasangan → `end`, timer lama tidak mengubah state setelah `menu` + `start` game lain); story/mission/spicy memakai alur `prompt`; `start` tak dikenal/aksi saat bukan giliran ditolak; `buildDeck` tema & level & mix (10 kartu, isi sesuai pool), `guestName` & batas panjang; `end` → hist maks 10, hasil "menang"/"Seri, kalian kompak!"/"Tidak ada poin kali ini."; `setForced` dipakai kartu berikutnya.
- [ ] **Step 2: Jalankan → FAIL** (engine.js belum ada).
- [ ] **Step 3: Implementasi `engine.js`**: konstanta, `shuffle`, `pool`, `buildDeck`, `buildMem`, `createSession` dengan state `s` sesuai desain; `act` memvalidasi pemain/fase/nilai (number-int untuk pick/flip; string trim + slice untuk teks); `viewFor` per fase; timer mismatch lewat `opts.timeout` dengan cek `s.mem===memRef`; `progress` = `Kartu ${i+1} dari ${deck.length}` (non-memory), `Skor ${got[0]} - ${got[1]}` (memory), `Selesai` (end), `''` (menu).
- [ ] **Step 4: Jalankan → PASS.**
- [ ] **Step 5: Commit** `feat: add game engine with per-player views`.

### Task 3: UI satu perangkat di atas engine

**Files:**
- Modify: `index.html` (markup + CSS; hapus `<script>` inline; muat `content/*.js`, `engine.js`, `vendor/peerjs.min.js`, `app.js`, `online.js`)
- Create: `app.js`, `vendor/peerjs.min.js` (unduh `https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js`)
- Modify: `test/flow.test.cjs` (pakai `test/helpers.cjs`)

**Interfaces:**
- DOM wajib (tes memakainya): `#home`, `#play`, tab `[data-mode=local]`, `[data-mode=online]`, `#p1`, `#p2`, `#anniv`, `#start`, `#themes [data-theme]`, `#levels [data-lvl]`, `#themeDesc`, `#games [data-game]`, `#score1/#score2/#rounds`, `#hist`, `#turnLabel`, `#back`, `#gameTag`, `#turnTag`, `#gameTitle`, `#gameDesc`, `#gameBody`, `#progress`, `#toast`, `#ownerModal`, `#ownerPanel`, `#pin`, `#unlock`, `#closeOwner`, `#ownerPlayer`, `#ownerPoints`, `#addPoints`, `#force`, `#reset`, `#closePanel`.
- View renderer `renderView(view, ctx)`: `ctx.act(action,value)`, `kind` → `text|choices|input|memory|waiting|menu`. Local memakai `viewFor(p)` yang sesuai fase (lihat desain §4.3–4.5), layar serah perangkat untuk `quizGuess`/`quizReveal` (penebak) dan tiap pemilih di `pick`; tombol hasil: "Main lagi", "Ganti game".
- Local adapter: sinkron `session.scores/rounds/hist` ↔ `S` (localStorage `duahati`) tiap `onChange`; `#start` → `act(0,'names',[n1,n2])` + simpan `S.anniv` + toast `Profil tersimpan`; `#turnLabel` memuat `"<n> hari bersama · "` (tanggal lokal) + `Level <1 + floor(total/25)>`; owner: 5 klik logo / hash `#kita-berdua`, PIN SHA-256 sama, `addPoints`/`reset`/`force` bekerja di sesi lokal, label reset kembali normal saat panel ditutup.

- [ ] **Step 1: Tulis `test/helpers.cjs`** (server statis 127.0.0.1 + `boot({storage})` mengembalikan `{dom, window, document, clickText, visible, act}`) dan **`test/flow.test.cjs` baru**: semua cakupan tes lama (truth, rather, quiz+Enter, likely, memory, tanggal 03:00 lokal, level tersimpan, toast z-index, owner reset, XSS) memakai label baru ("Ganti game", chip tema/level `[data-lvl]`, `#level` tidak ada lagi) + tes baru: pilih tema `romantis` + `berani` → kartu berasal dari pool tema itu; game `story` tampil dan memberi poin; menu tema/level tersimpan setelah reload.
- [ ] **Step 2: Jalankan → FAIL.**
- [ ] **Step 3: Tulis ulang `index.html`** (pertahankan gaya pink lembut; tambah tab mode, pemilih tema, chip level, kartu game ke-9 `story`, wadah `#roomPanel` kosong untuk Task 4, CSS modal/overlay/toast/z-index/aria yang sudah diperbaiki).
- [ ] **Step 4: Tulis `app.js`** (init sesi lokal, render home/menu & play, handoff lokal, owner, toast, hash `#kita-berdua`, `window.DuaApp = {render, state}` secukupnya untuk Task 4).
- [ ] **Step 5: Jalankan `test/flow.test.cjs` → PASS; cek `test/engine.test.cjs` & `test/content.test.cjs` tetap PASS.**
- [ ] **Step 6: Commit** `feat: local UI on shared engine with themes and story game`.

### Task 4: Mode online (PeerJS)

**Files:**
- Create: `online.js`, `test/fake-peer.cjs`
- Modify: `app.js`, `index.html`, `test/online.test.cjs`

**Interfaces:**
- `window.DuaOnline = { host(opts), join(opts), makeCode(rnd), PREFIX:'duahati-v1-' }`.
  - `host({code, hostName, engine, PeerCtor, onStatus, onClose}) → {broadcast(), destroy(reason)}`. `onStatus({state:'waiting'|'connected'|'guest-left'|'error', guestName?, error?})`. Mengirim `{t:'welcome', hostName, view}` saat `hello` valid, `{t:'view', view: engine.viewFor(1)}` saat `broadcast()`, `{t:'full'}` ke tamu kedua, `{t:'bye'}` saat `destroy`. `broadcast()` juga dipanggil dari `engine` `onChange` milik app.
  - `join({code, name, PeerCtor, onView, onStatus, onClose}) → {send(action, value), leave()}`. `onStatus({state:'connecting'|'connected'|'reconnecting'|'error', hostName?, error?})`; `onClose(reason)` dengan `reason ∈ 'full'|'not-found'|'host-left'|'bye'|'network'|'left'`.
  - `makeCode(rnd)` → 5 huruf dari `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.
- UI online: `#oname`, `#createRoom`, `#jcode`, `#joinRoom`, `#roomPanel` (kode `#roomCode`, `#copyCode`, `#copyLink`, status `#roomStatus`, `#leaveRoom`), overlay `#connModal` (pesan `#connMsg`, `#retryConn`, `#leaveConn`). Hash `#room=KODE` → tab online + isi `#jcode`. Host: setelah room dibuat `#roomPanel` tampil di atas menu tema/game; tamu: hanya `#roomPanel` + menunggu; view dengan `phase !== 'menu'` → layar `#play`.
- Perilaku: kode tabrakan (`unavailable-id`) → coba kode baru maks 3×; room penuh → tamu dapat `full`; host refresh/keluar → tamu overlay "Host keluar dari room" dengan tombol Keluar; tamu putus → host status `guest-left`, tamu bisa join ulang dengan kode sama dan menerima view terbaru; tombol salin memakai `navigator.clipboard` dengan fallback toast berisi teks.

- [ ] **Step 1: Tulis `test/fake-peer.cjs`** (registry in-memory: `Peer(id, opts)`, event `open/connection/error/disconnected/close`, `connect(id)`, DataConnection `send/close/on('open'|'data'|'close')`, error `unavailable-id`/`peer-unavailable`) dan **`test/online.test.cjs`** (pakai `helpers.cjs`): host buat room → kode 5 huruf, hash `#room=`; tamu join (instans DOM kedua) → keduanya terhubung, nama tamu tampil di host; host pilih game truth → tamu melihat kartu, hanya pemain giliran punya tombol, skor tersinkron; quiz: host subjek → tamu tidak pernah menerima teks jawaban rahasia di pesan sebelum fase `quizReveal`; tamu subjek → host yang menebak; pilihan rahasia `rather` → sebelum keduanya memilih pesan ke tamu tidak memuat pilihan host; tamu kirim aksi saat bukan gilirannya / `pick` ganda / `flip` kartu tertutup → diabaikan; memory online 16 kartu sinkron sampai selesai; tamu putus lalu join ulang → view terbaru (skor tetap); tamu kedua saat room penuh → `full`; kode salah → `not-found`; host keluar → tamu `host-left`; "Main lagi"/"Ganti game" tersinkron; nama tamu berisi HTML → tidak jadi elemen.
- [ ] **Step 2: Jalankan → FAIL.**
- [ ] **Step 3: Implementasi `online.js`** dengan validasi pesan (objek, `t`, action string, value string ≤ 200 / angka), sanitasi nama, timeout 12 dtk untuk join, `peer.reconnect()` saat `disconnected`.
- [ ] **Step 4: Sambungkan UI online di `app.js` + `index.html`** (tab mode, room panel, host/tamu, overlay reconnect, hash routing, pembersihan saat keluar, timer mismatch tetap via engine `onChange` → `room.broadcast()`).
- [ ] **Step 5: Jalankan semua tes (`content`, `engine`, `flow`, `online`) → PASS.**
- [ ] **Step 6: Commit** `feat: online rooms with PeerJS`.

### Task 5: Rilis & verifikasi

- [ ] **Step 1:** Semua tes lulus; `node --check` untuk `engine.js`, `app.js`, `online.js` lolos.
- [ ] **Step 2:** Screenshot Edge headless (1280px & 500px) home bertema + layar permainan → periksa tidak ada yang terpotong/rusak.
- [ ] **Step 3:** Salin `index.html` (atau seluruh situs?) — sinkronkan file utama ke `C:\Users\ILHAM AR\Downloads\dua_hati.html` bila masih satu file mandiri; jika tidak lagi mandiri, catat di README bahwa sumber ada di folder situs.
- [ ] **Step 4:** `git add -A && git commit` (dokumen desain + rencana) lalu `git push`; tunggu Pages, cek `https://hint21.github.io/dua-hati/` memuat `app.js`, `content/themes.js`, `online.js`, `vendor/peerjs.min.js` (status 200).
- [ ] **Step 5:** Verifikasi live dengan tes online terhadap URL live (FakePeer untuk alur; cek manual bahwa `Peer` asli termuat dari `vendor/`).
