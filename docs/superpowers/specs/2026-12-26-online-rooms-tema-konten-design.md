# Desain: Main Online Beda Perangkat + Tema + Konten Baru

Tanggal: 2026-12-26
Status: menunggu persetujuan

## 1. Maksud

Dua orang (pasangan) ingin memainkan Dua Hati dari **HP berbeda** lewat internet,
dengan **banyak pilihan tema** dan **konten kartu yang jauh lebih banyak dan
berkualitas** (truth/dare, quiz, topik cerita, dll).

## 2. Tujuan dan batas

**Tujuan**
- Mode **Main Online**: satu orang buat room, dapat kode 5 huruf + link; pasangan
  buka link / ketik kode, lalu main bersama realtime dari perangkat berbeda.
- Mode **Satu Perangkat** yang sekarang tetap ada dan tetap jalan.
- 8 tema konten + tema "Campur":
  Manis & Receh, Kenalan, Deep Talk, Kenangan Kita, Masa Depan & Impian,
  Lucu & Konyol, Romantis & Flirty, Sehari-hari.
- Game baru **Cerita Berdua** (topik cerita untuk diceritakan bergantian).
- Total konten baru ±790 kartu (lihat §5), kualitas bahasa Indonesia natural,
  aman, suportif; kartu "berani" tetap sopan dan menekankan nyaman/batas.

**Bukan tujuan (v1)**
- Lebih dari 2 pemain, room publik, akun/login, chat.
- Main lintas waktu saat pasangan offline.
- Riwayat/skor online tersimpan permanen antar-room.
- Panel owner online (tetap hanya mode satu perangkat).

**Anti-tujuan**
- Jangan sampai jawaban rahasia Quiz terkirim ke HP penebak sebelum dibuka.
- Jangan sampai pilihan Would You Rather dkk. terlihat lawan sebelum keduanya memilih.
- Jangan merusak alur satu perangkat yang sudah lulus 48 tes.

## 3. Keputusan yang sudah diambil

- **Online: PeerJS cloud (WebRTC P2P)**, tanpa akun/server sendiri. Library
  `peerjs@1.5.4` di-vendor di `vendor/peerjs.min.js`. Kode room = ID peer
  `duahati-v1-<KODE>`.
- **Tema**: 9 pilihan seperti di atas (Campur + 8 tema).
- **Arsitektur**: satu mesin permainan ("engine") untuk dua mode; host
  (pemain 0) memegang state, tamu (pemain 1) hanya menerima *view* untuk dirinya
  dan mengirim aksi.

## 4. Cara kerja

### 4.1 Berkas
- `index.html` — markup + CSS saja, memuat `content.js`, `vendor/peerjs.min.js`, `app.js`.
- `content.js` — `THEMES`, `CONTENT`, metadata game.
- `app.js` — engine, UI, transport lokal & online.
- `test/flow.test.cjs`, `test/online.test.cjs` — tes jsdom.

### 4.2 Bentuk konten (`content.js`)

```js
THEMES = [{id:'mix', name:'Campur', emoji:'🎲', desc}, ...8 tema lain]
CONTENT[themeId] = {
  mem:     ['🌙','🍓',...8 emoji],         // 8 pasangan emoji untuk Memory Match
  quiz:    {r:[pertanyaan...], b:[...]},  // jawaban diisi pemain, ditebak pasangan
  truth:   {r:['J: ...','T: ...'], b:[...]},
  rather:  {r:['Pilihan A/Pilihan B'], b:[...]},
  this:    {r:['Pilihan A/Pilihan B'], b:[...]},
  likely:  {r:['Situasi?'], b:[...]},     // "Siapa yang lebih mungkin: <situasi>?"
  mission: {r:['Misi...'], b:[...]},
  spicy:   {r:['Gombalan/tantangan ringan...'], b:[...]},
  story:   {r:['Topik cerita...'], b:[...]}, // mode baru Cerita Berdua
}
```

Ukuran kolam per tema (8 tema; `mix` = gabungan semua tema, tanpa isi sendiri):
quiz r8/b4, truth r10/b5, rather r8/b4, this r8/b4, likely r8/b4, mission r8/b4,
spicy r6/b4, story r10/b4 → 99 kartu/tema → **792 kartu**.

Deal per permainan: `buildDeck(game, theme, lvl)` mengambil pool
`CONTENT[theme][game][lvl]` (atau gabungan semua tema untuk `mix`), diacak,
diambil maksimal **10 kartu**. Memory selalu 8 pasangan emoji tema.
Tingkat `ringan` pakai `r`, `berani` pakai `b`. Level & tema disimpan di `S`
(`S.theme`, `S.lvl`).

### 4.3 Engine

State sesi (authoritative di host / lokal):
`{mode, code, names[2], theme, lvl, game, deck, i, turn, got[2], scores[2],
rounds, hist[], phase, picks[2], secret, card, flipped[], lock}`.

API:
- `startGame(key)` — siapkan deck, `i=0, turn=0, got=[0,0]`, mulai kartu pertama.
- `act(player, action, value)` — validasi fase + pemain, ubah state, lanjut fase.
- `viewFor(player)` — `{gameTag, turnTag, progress, prompt, kind, choices:[{label, action, value}], waiting, reveal, memory}`.
  Hanya berisi informasi yang boleh dilihat pemain itu.

Fase per game:

| Game | Fase | Pemain yang bisa aksi | Aksi |
|------|------|----------------------|------|
| truth, story, mission, spicy | `prompt` | giliran (`turn`) | `done` (+1 ke `turn`), `skip` |
| quiz | `quizAnswer` | subjek=`turn` | `answer` (teks 1–120) |
| | `quizGuess` | penebak=`1-turn` | `reveal` |
| | `quizReveal` | penebak | `correct` (+1 penebak), `wrong` |
| rather, this | `pick` | keduanya, rahasia | `pick` (0/1) |
| | `reveal` | host (0) | `next` — kompak: +1 keduanya |
| likely | `pick` | keduanya, rahasia | `pick` (0/1 = nama) |
| | `reveal` | host (0) | `next` — kompak: +1 keduanya |
| memory | `mem` | `turn` | `flip` (indeks 0–15) |
| selesai | `end` | host (0) | `again`, `menu` |
| pilih game | `menu` | host (0) | `theme`, `level`, `start` |

Aturan giliran setelah kartu selesai: `i++`, `turn = 1 - turn`; bila
`i >= deck.length` → `end`. Memory: cocok → poin + `got` + `rounds`, giliran
tetap, bila semua terbuka → `end`; tidak cocok → `lock` 800 ms, tutup, `turn`
bertukar. `end`: pemenang dari `got`, tambah `hist` (maks 10), kirim view.

Privasi: `viewFor(penebak)` pada `quizAnswer`/`quizGuess` tidak memuat
`secret`; `viewFor(lawan)` pada fase `pick` hanya memuat status "sudah memilih",
bukan pilihannya.

Mode lokal: UI memakai `viewFor(0/1)` bergantian; fase `pick` menampilkan
layar serah perangkat ke pemain yang belum memilih (pemain `turn` dulu, lalu
`1-turn`); `quizGuess` diserahkan ke penebak. Skor/hist lokal disalin ke `S`
dan disimpan ke `localStorage` tiap aksi.

### 4.4 Online (PeerJS)

- **Host**: pilih "Buat Room" → isi nama → generate KODE 5 huruf (alfabet tanpa
  0/O/1/I/L), buat `Peer('duahati-v1-'+KODE)` (ulang 3× bila `unavailable-id`).
  URL diubah ke `#room=KODE`. Layar room: kode, tombol salin kode, tombol salin
  link (`origin+pathname#room=KODE`), status koneksi, skor, riwayat, pemilih
  tema, level, dan daftar game (hanya host).
- **Tamu**: buka link `#room=KODE` (atau isi kode di tab Online) → isi nama →
  `Peer()` acak → `connect('duahati-v1-'+KODE)` → kirim `{t:'hello', name}`.
  Timeout ±12 dtk → pesan "Room tidak ditemukan".
- **Pesan** (JSON, lewat DataConnection):
  - Tamu→Host: `hello {name}`, `act {action, value}`.
  - Host→Tamu: `welcome {hostName, view}`, `view {view}`, `full`, `bye {reason}`.
  - Host membatasi: nama ≤ 18 huruf (di-escape saat render), `value` string ≤ 200
    huruf, aksi hanya diproses bila `act(1, ...)` valid untuk fase saat ini.
- **Sinkron**: setelah setiap aksi/perubahan, host merender `viewFor(0)` untuk
  dirinya dan mengirim `viewFor(1)` ke tamu. Tamu merender view yang diterima;
  tombol pilihannya mengirim `{t:'act', action, value}` ke host.
- **Room penuh**: koneksi tamu kedua saat tamu pertama masih tersambung →
  kirim `full` lalu tutup.
- **Tamu putus / refresh**: host menandai tamu terputus (status di layar host,
  permainan menunggu). Tamu yang membuka ulang link mengirim `hello` lagi;
  host mengirim `welcome` + `view` terakhir sehingga skor & kartu berlanjut.
- **Host keluar / refresh**: tamu dapat event tutup → overlay "Koneksi ke host
  terputus" dengan tombol "Coba Sambung Ulang" (connect ulang ke kode yang sama)
  dan "Keluar".
- Broker PeerJS terputus → `peer.reconnect()`; error jaringan → pesan jelas +
  tombol coba lagi.
- Nama online: host = `S.myname` atau "Pemain 1"; tamu dari input.
  Skor online hanya di sesi room (tidak disimpan ke `S`).

### 4.5 UI

- Panel setup berisi tab **Satu Perangkat** | **Main Online**.
- Pemilih tema: deretan chip (emoji + nama), tersimpan di `S.theme`; tema
  terpilih memfilter daftar game? Tidak — semua 9 game selalu tersedia, isi
  kartu mengikuti tema.
- Level tantangan: chip Ringan / Berani.
- Game ke-9: **Cerita Berdua 🗣️** — "Topik cerita untuk diceritakan bergantian.
  Poin untuk yang bercerita."
- Layar permainan: chip giliran, progress, prompt, pilihan, dan status
  "Menunggu …" untuk pemain yang tidak punya aksi. Di mode online ada chip
  status koneksi.
- Layar hasil: pemenang/seri, skor, tombol host "Main lagi" / "Ganti game".
- Aksesibilitas dipertahankan: `aria-live` untuk perubahan status, fokus ke
  tombol/input aktif, kontras aman, ukuran sentuh nyaman.

## 5. Risiko dan mitigasi

| Risiko | Mitigasi |
|--------|----------|
| NAT ketat membuat P2P gagal | Pesan jelas + saran ganti jaringan (Wi-Fi/HP lain); tanpa relay di v1 |
| Broker PeerJS cloud down/lambat | Timeout + tombol coba lagi; library lokal di `vendor/` |
| Jawaban rahasia bocor | View per pemain; tes memeriksa semua pesan ke tamu |
| XSS lewat nama/jawaban | Semua teks lewat `textContent`/`esc`; batas panjang |
| Regresi mode lokal | Tes lokal lama dipertahankan + tes konten + tes online |
| Konten tidak konsisten | Tes memeriksa format tiap pool, jumlah minimal, tanpa duplikat |

## 6. Tes

- `test/flow.test.cjs`: alur lokal semua game (termasuk story, tema, level,
  tanggal, owner, XSS) + validasi konten (semua tema × game × level terisi,
  total ≥ 600 kartu, format `A/B`, prefix `J:`/`T:`, tanpa duplikat dalam pool).
- `test/online.test.cjs`: `FakePeer` in-memory (dua peer tersambung) —
  buat/gabung room, kode salah, room penuh, host memilih game, sinkronisasi
  skor/giliran, quiz (rahasia tidak pernah ada di pesan ke penebak sebelum
  reveal), pilihan rahasia (status saja sebelum keduanya memilih), memory
  lintas perangkat, tamu putus lalu join ulang, host keluar.
- Manual: dua tab browser berbeda + screenshot desktop/HP.

## 7. Yang diserahkan ke builder

- Gaya visual persis pemilih tema/level dan tab mode (mengikuti gaya pink
  lembut yang ada).
- Penulisan 792 kartu sesuai panduan nada di §2.
- Detail penanganan error PeerJS.

## 8. Hasil builder check

1. **Host refresh** → diputuskan: refresh/keluar host **menutup room**; tamu
   mendapat overlay "Host keluar dari room" + tombol "Keluar ke Beranda" /
   "Coba Sambung Ulang" (akan gagal bila host sudah pergi). Tamu yang refresh
   bisa join ulang ke room yang sama selama host masih di halaman.
2. **Tes lama** → diputuskan: tes lama boleh diessuaikan dengan UI baru
   (chip tema/level, tombol "Ganti game"), tetapi cakupan perilaku yang sudah
   diuji wajib tetap ada di tes baru (skor, giliran, privasi, tanggal, owner,
   XSS, memory).
3. **Kartu saat berjauhan** → diputuskan pemilik proyek (LDR): **semua kartu
   bisa dimainkan online dari tempat berbeda maupun saat berdekatan**. Kartu
   misi/tantangan fisik ditulis dengan alternatif jarak jauh (mis. "Peluk 20
   detik bila berdekatan; bila jauh, kirim voice note pelukan"). Tidak ada
   kartu yang mustahil dilakukan saat online. Nada konten ramah LDR: rindu,
   kabar harian, kencan virtual, rencana ketemuan.
