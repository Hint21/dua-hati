# DUA HATI — Couple Game

Game kecil untuk dimainkan berdua: di **satu perangkat** bergantian, atau **online** dari HP masing-masing lewat kode room. Semua jalan tanpa build step, tanpa framework, tanpa akun.

Live: https://hint21.github.io/dua-hati/

## Fitur

- **Satu Perangkat** — bergantian dengan layar serah perangkat.
- **Main Online** — buat room (kode 5 huruf + link `#room=KODE`), pasangan tinggal gabung. Koneksi P2P lewat PeerJS cloud. Skor online hanya berlaku selama room.
- **9 tema kartu** — 🎲 Campur, 🍬 Manis & Receh, 🌱 Kenalan, 🧠 Deep Talk, 📸 Kenangan Kita, 🚀 Masa Depan, 🤪 Lucu & Konyol, 🌹 Romantis & Flirty, 🏡 Sehari-hari.
- **31 permainan** dalam lima kategori:

| Kategori | Jumlah | Game |
|---|---|---|
| Pasangan | 7 | Couple Quiz · Truth or Dare · Would You Rather · This or That · Who Is More Likely? · Memory Match · Flirty Mix |
| Kreatif | 11 | Cerita Berdua · Topik Obrolan · Blind Ranking · Taboo Berdua · 20 Pertanyaan · Kecepatan Kategori · Rantai Kata · Word Battle · Tebak Emoji · Gambar & Tebak · Photo Hunt |
| Puzzle | 5 | Mini Escape Room · Kode Berdua · Codebreaker · Temukan Jalan Bersama · Puzzle Foto Bersama |
| Papan | 6 | Ular Tangga · Ludo Mini · UNO Berdua · Catur Berdua · Monopoli Keliling · Empat Sejajar |
| Arkade | 2 | Couple Mission · Badminton Duel |

- **Profil & progres** — level Ringan/Berani, ±792 kartu, statistik (sesi, menang, seri, kompak), riwayat, favorit, dan 39 lencana yang datang sendiri saat game baru ditambahkan.
- **Aksesibilitas** — target sentuh ≥44 px, `prefers-reduced-motion` dipatuhi, semua teks lewat `textContent` (tanpa `innerHTML` untuk masukan pengguna), tidak ada aset atau font dari internet.

## Menjalankan

Situs ini terdiri dari file statis (bukan satu file HTML mandiri):

- `index.html` — markup + CSS kritis
- `app.js` — UI mode lokal & online, katalog, kios game, profil
- `engine.js` — aturan kartu (state, `act`, `viewFor` per pemain) + fase `plugin`
- `assets/games/` — 31 adapter game + `registry.js` (satu pintu render) + `plugins.js` (aturan fase `plugin`) + `util.js`
- `assets/store.js` — penyimpanan `localStorage` skema v2 + migrasi dari bentuk lama
- `assets/badges.js` — daftar lencana (dibangun dari katalog)
- `assets/net-snap.js` — pembatas snapshot 15 Hz + interpolasi untuk game realtime
- `assets/css/` — `tokens`, `app`, `catalog`, `games`
- `content/` — 9 tema kartu, definisi game, dan data arkade (`content/arcade.js`)
- `online.js` — transport PeerJS (`window.DuaOnline`)
- `vendor/peerjs.min.js` — PeerJS 1.5.4

Jalankan server statis lokal dari folder ini, misalnya `python -m http.server 8080`, lalu buka `http://localhost:8080`. Mode online butuh HTTPS atau `localhost`.

Deploy: push ke `main`, GitHub Pages menyajikan folder root.

## Tes

Butuh Node 24 dan `jsdom`. Di Windows (cmd):

```bat
set "NODE_PATH=%TEMP%\duahati-test\node_modules"
node test\content.test.cjs
node test\engine.test.cjs
node test\audit.cjs
node test\flow.test.cjs
node test\online.test.cjs
node test\registry.test.cjs
node test\detail.test.cjs
node test\stats.test.cjs
node test\privacy.cjs
node test\responsive.cjs
node test\games.creative.test.cjs
node test\games.puzzle.test.cjs
node test\games.board.test.cjs
node test\games.arcade.test.cjs
node test\pin.test.cjs <KODE>   # verifikasi kode akses owner, tanpa ditulis di repo
```

Angka terakhir (semua 0 gagal) ada di `PROGRESS.md`. Tes yang menyentuh DOM butuh `NODE_PATH` karena `jsdom` sengaja tidak di-commit.

## Dokumentasi

- `PROGRESS.md` — log per tahap: commit, baseline tes, peta file, aturan yang wajib dipertahankan.
- `ARCHITECTURE.md` — alur data, kontrak adapter, protokol online, dan batas privasi.
- `PLAYTEST.md` — panduan uji manual (termasuk cek visual 320–1280 px yang tidak bisa dilakukan jsdom).
- `CHANGELOG.md` — riwayat fitur per tahap.

## Catatan

- Tidak ada akun/login. Kode room adalah alamat peer di broker publik PeerJS Cloud; siapa pun yang tahu kode bisa mencoba bergabung selama room terbuka, dan room menolak pemain ketiga.
- Mode online bergantung pada PeerJS Cloud + WebRTC; NAT/jaringan sangat ketat bisa membuat koneksi gagal (muncul pesan + tombol coba lagi).
- Yang dikirim ke pasangan hanya **tampilan** (`viewFor`), bukan state permainan: kunci jawaban, kode sandi, dan kartu di tangan lawan tidak ikut terkirim. Diuji di `test/privacy.cjs`.
- Panel owner (`5× klik logo` atau `#kita-berdua`) hanya **"kunci main-main"** untuk mode satu perangkat, bukan keamanan sungguhan: PIN disimpan sebagai hash SHA-256 di `app.js`, jadi siapa pun yang membuka source bisa membacanya. PIN tidak pernah ditulis polos, tidak ditampilkan di layar, dan 5 percobaan salah berturut-turut mengunci panel selama 30 detik.
