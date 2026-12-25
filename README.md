# DUA HATI — Couple Game

Game kecil untuk dimainkan berdua: di **satu perangkat** bergantian, atau **online** dari HP masing-masing lewat kode room.

Live: https://hint21.github.io/dua-hati/

## Fitur

- **Satu Perangkat** — bermain bergantian dengan layar serah perangkat.
- **Main Online** — buat room (kode 5 huruf + link `#room=KODE`), pasangan tinggal gabung. Koneksi P2P lewat PeerJS cloud, tanpa akun. Skor online hanya berlaku selama room.
- **9 tema kartu** — 🎲 Campur, 🍬 Manis & Receh, 🌱 Kenalan, 🧠 Deep Talk, 📸 Kenangan Kita, 🚀 Masa Depan, 🤪 Lucu & Konyol, 🌹 Romantis & Flirty, 🏡 Sehari-hari.
- **9 permainan** — Couple Quiz, Truth or Dare, Would You Rather, This or That, Who Is More Likely, Memory Match, Mission, Spicy, dan Cerita Berdua.
- **Level Ringan / Berani**, ±792 kartu baru yang ramah LDR, riwayat 10 permainan terakhir di mode lokal, tanggal jadian → hitung hari bersama & level.

## Menjalankan

Situs ini terdiri dari beberapa file statis (bukan satu file HTML mandiri). Sumber utama ada di folder ini:

- `index.html` — markup & CSS
- `app.js` — UI mode lokal & online, penyimpanan `localStorage` (`duahati`)
- `engine.js` — aturan permainan (state, `act`, `viewFor` per pemain)
- `online.js` — transport PeerJS (`window.DuaOnline`)
- `content/` — daftar tema, game, dan kartu
- `vendor/peerjs.min.js` — PeerJS 1.5.4

Jalankan server statis lokal dari folder ini, misalnya `python -m http.server 8080`, lalu buka `http://localhost:8080`. Mode online membutuhkan HTTPS atau `localhost`.

Deploy: push ke branch `main`, GitHub Pages menyajikan folder root.

> Catatan: salinan lama `C:\Users\ILHAM AR\Downloads\dua_hati.html` adalah snapshot satu file sebelum fitur online & tema. Sumber yang benar adalah folder situs ini.

## Tes

Membutuhkan Node 24 dan `jsdom` (tes `flow` & `online`). Contoh di Windows:

```powershell
$env:NODE_PATH="$env:TEMP\duahati-test\node_modules"
node test\content.test.cjs
node test\engine.test.cjs
node test\audit.cjs          # sapuan 9 game x 9 tema x 2 level
node test\flow.test.cjs
node test\online.test.cjs
node test\pin.test.cjs <KODE>  # verifikasi kode akses owner, tanpa ditulis di repo
```

## Catatan

- Tidak ada akun/login. Kode room adalah alamat peer di broker publik PeerJS Cloud; siapa pun yang tahu kode bisa mencoba bergabung selama room terbuka, dan room menolak pemain ketiga.
- Mode online bergantung pada PeerJS Cloud sebagai broker sinyal dan WebRTC; NAT/jaringan yang sangat ketat bisa membuat koneksi gagal (akan muncul pesan + tombol coba lagi).
- Panel owner (`5× klik logo` atau `#kita-berdua`) hanya **"kunci main-main"** untuk mode satu perangkat, bukan keamanan sungguhan: PIN disimpan sebagai hash SHA-256 di `app.js`, jadi siapa pun yang membuka source atau devtools bisa membacanya. PIN tidak pernah ditulis polos di HTML/README, tidak pernah ditampilkan di layar, dan 5 percobaan salah berturut-turut mengunci panel selama 30 detik agar tidak di-brute-force iseng.
