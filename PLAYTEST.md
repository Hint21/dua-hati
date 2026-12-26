# PANDUAN PLAYTEST — DUA HATI

Automation sudah menutup aturan, data, alur, privasi, dan bahan tata letak
(15 suite, lihat `PROGRESS.md`). Yang **tidak bisa** diperiksa jsdom dan harus
dicoba dengan mata dan jempol:

- tata letak sungguhan (jsdom tidak menghitung posisi/ukuran),
- gulir mendatar dan tinggi layar di HP asli,
- rasa sentuh, ukuran tombol di jempol, dan keyboard di perangkat nyata,
- suara (PeerJS, WebRTC, NAT), dan
- keseimbangan permainan: apakah sebuah game seru atau cuma ribet.

Catat temuan sebagai satu baris: `game · perangkat · langkah · yang salah`.

## 0. Persiapan

```bat
python -m http.server 8080
```

Buka `http://localhost:8080`. Untuk uji online di dua perangkat, pakai HTTPS
(GitHub Pages) atau `localhost` — PeerJS menolak konteks tidak aman.

Siapkan juga emulator/perangkat dengan lebar: **320, 360, 390, 430, 768, 1280**.
Di DevTools cukup ganti lebar; yang dicari hanya satu hal: **tidak boleh ada
gulir mendatar** di halaman maupun di layar permainan (kecuali `.hand`,
`.board-scroll`, dan baris filter, yang memang dirancang bisa digeser).

## 1. Wajib lulus sebelum menyentuh game

| # | Cek | Harapan |
|---|---|---|
| 1 | Buka beranda di 320 px | Tidak ada gulir mendatar; hero tidak menutupi katalog |
| 2 | Klik kartu game (31 kartu) | Semua membuka layar main, tidak ada yang kosong |
| 3 | Tombol ⓘ di tiap kartu | Sheet detail muncul dengan 4 bagian: alat, langkah, menang, tips |
| 4 | Filter kategori/durasi/mode + pencarian + ♥ | Jumlah kartu berubah benar; "Reset" mengembalikan 31 |
| 5 | Isi nama, tanggal jadian, tekan Mulai | Serah perangkat muncul dengan nama yang benar |
| 6 | Selesaikan satu game kartu | Layar hasil: skor, pemenang/seri, tombol Main lagi & Ganti game |
| 7 | Kembali ke beranda | Kartu statistik (sesi, menang, seri, kompak) dan riwayat bertambah |
| 8 | Muat ulang halaman | Statistik, favorit, tema, level tetap ada |
| 9 | 5× klik logo (≤4 detik) | Panel PIN muncul; PIN salah 5× mengunci 30 detik |
| 10 | Tab sampai ke kartu katalog | Fokus terlihat, Enter membuka game, tombol ⓘ dan ♥ bisa dijangkau |

## 2. Per kategori

### Pasangan (7)
Couple Quiz · Truth or Dare · Would You Rather · This or That · Who Is More
Likely? · Memory Match · Flirty Mix.
Fokus: kartu tidak terulang terlalu cepat, level Berani benar-benar lebih berani,
Memory Match bisa diselesaikan tanpa bug balik kartu, giliran pemain bergantian.

### Kreatif (11)
Cerita Berdua · Topik Obrolan · Blind Ranking · Taboo Berdua · 20 Pertanyaan ·
Kecepatan Kategori · Rantai Kata · Word Battle · Tebak Emoji · Gambar & Tebak ·
Photo Hunt.

Per game, cek satu hal yang paling mudah rusak:

- **Blind Ranking** — urutan hasil seret/klik benar, tidak ada item hilang.
- **Taboo Berdua** — penebak **tidak** melihat kata yang dijelaskan (coba dua HP online).
- **20 Pertanyaan** — rahasia baru muncul di tahap pembukaan; 20 pertanyaan habis = seri.
- **Kecepatan Kategori** — dua pemain bisa mengetik tanpa kehilangan fokus input.
- **Rantai Kata** — kata duplikat dan kata <3 huruf ditolak dengan pesan jelas.
- **Word Battle** — jawaban lawan tidak terlihat sebelum ronde selesai.
- **Tebak Emoji** — emoji tampil (bukan kotak kosong) di HP Android & iOS.
- **Gambar & Tebak** — papan 12×12 bisa diwarnai & dihapus; penebak tidak melihat kata.
- **Photo Hunt** — jumlah temuan bertambah, tidak ada gambar dari internet (semua SVG).

### Puzzle (5)
Mini Escape Room · Kode Berdua · Codebreaker · Temukan Jalan Bersama · Puzzle
Foto Bersama.
Fokus: papan labirin & geser tidak terpotong di 320 px, tombol arah cukup besar,
petunjuk tidak membocorkan kode, dan pemain tahu kapan giliran berpindah.

### Papan (6)
Ular Tangga · Ludo Mini · UNO Berdua · Catur Berdua · Monopoli Keliling · Empat Sejajar.
Fokus: dadu terlihat jelas, keping tidak menumpuk tak terbaca, papan bisa digeser
(`.board-scroll`), kartu UNO di tangan bisa digeser mendatar, Catur: langkah tidak
sah ditolak dengan pesan, Monopoli: sewa masuk ke pemilik dan bangkrut mengakhiri
permainan.

### Arkade (2)
Couple Mission · Badminton Duel.
Badminton adalah satu-satunya game realtime:

1. Satu HP: tombol ▲/▼ untuk pemukul kiri dan kanan, Servis aktif untuk yang berhak.
2. Dua HP online: host menjalankan fisika, tamu melihat kok sedikit tertinggal
   (±150 ms) tapi tetap halus. Kalau koneksi jelek, kok boleh tersendat —
   yang tidak boleh: kok menembus pemukul atau keluar lapangan.
3. Set selesai di 11 poin, pertandingan best-of-three.
4. Cek `prefers-reduced-motion` (DevTools → Rendering → Emulate): konfeti berhenti.

## 3. Online (dua perangkat)

1. HP A: isi nama → Buat Room. Muncul kode 5 huruf + tombol Salin kode / Salin link.
2. HP B: buka link `#room=KODE` (atau masukkan kode) → Gabung Room.
3. Cek: HP B tidak bisa memulai game sendiri, tampilan mengikuti host, dan
   permainan ketiga ditolak.
4. Uji satu game kartu, satu game plugin (mis. Tebak Emoji), dan Badminton.
5. Matikan Wi-Fi HP B di tengah permainan → muncul banner koneksi + tombol coba lagi;
   setelah tersambung lagi, permainan lanjut tanpa kehilangan skor.

## 4. Privasi (manual, cepat)

Buka DevTools di HP B saat bermain, lalu periksa:

- Tab Network/console: pesan yang masuk hanya `{t:'state', view}` — tidak ada state
  permainan, tidak ada kunci jawaban.
- Cari `3935` (awal hash PIN) di Application → Local Storage: **tidak boleh ada**.
- Main Taboo/20 Pertanyaan/Codebreaker online: pemain yang tidak berhak tidak
  melihat kata/kode/rahasia di layar maupun di devtools.

## 5. Aksesibilitas

- Keyboard saja: Tab melewati header → katalog → filter → kartu; Enter/Space aktif.
- Fokus selalu terlihat (cincin fokus), tidak pernah "hilang" di dalam sheet.
- Pembaca layar: judul game, `.question`, dan tombol punya nama yang masuk akal;
  lapangan badminton punya `role="img"` dengan label skor.
- Mode gelap: kontras teks tetap terbaca; emoji & papan tidak berubah warna aneh.
- Teks diperbesar 200% (zoom browser): tidak ada teks terpotong permanen.

## 6. Format laporan

```
[game] · [perangkat/lebar] · [langkah] · [yang terjadi] · [yang diharapkan]
contoh:
badminton · Pixel 6 / 412px · servis lalu kok keluar atas · kok hilang dari layar · harus memantul dari dinding
```
