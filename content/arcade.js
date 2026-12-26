/* ==========================================================================
   DUA HATI — data permainan arcade (Tahap 5+)
   Dipakai aturan plugin di assets/games/<id>.js. Tidak bergantung pada tema
   kartu: isinya siap pakai untuk semua tema, aman dibaca semua umur.

   Setiap kunci = id permainan. Aturan permainan TIDAK membaca tema di sini;
   tema hanya memengaruhi game kartu lama (DUA_CONTENT).
   ========================================================================== */
(function (W) {
  'use strict';

  W.DUA_ARCADE = {
    // Topik Obrolan — satu topik, dua jawaban. `next` = pertanyaan lanjutan.
    talk: [
      { q: 'Hal paling kecil yang bikin kamu merasa diperhatikan minggu ini?', next: 'Kapan terakhir aku melakukannya?' },
      { q: 'Satu kebiasaanmu yang mungkin aku belum tahu?', next: 'Dari mana kebiasaan itu mulai?' },
      { q: 'Apa yang paling kamu tunggu dari minggu depan?', next: 'Apa yang bisa aku bantu supaya lebih ringan?' },
      { q: 'Momen biasa yang paling kamu suka kalau kita sedang bersama?', next: 'Kenapa momen itu yang paling menempel?' },
      { q: 'Hal yang belakangan bikin kamu overthinking?', next: 'Kalau aku boleh tahu, apa yang paling ingin kamu dengar?' },
      { q: 'Sesuatu yang kamu ingin coba tapi belum sempat bilang?', next: 'Apa langkah pertamanya versi kamu?' },
      { q: 'Bagian dari dirimu yang menurutmu paling berubah setahun ini?', next: 'Apa pemicunya?' },
      { q: 'Cara paling sederhana untuk membuat harimu lebih baik?', next: 'Seberapa sering itu terjadi belakangan ini?' },
      { q: 'Kalau punya satu hari kosong berdua, kamu mau isi dengan apa?', next: 'Detail kecil apa yang wajib ada di hari itu?' },
      { q: 'Satu hal yang ingin kamu bilang tapi sering ketahan?', next: 'Apa yang bikin sulit mengatakannya?' }
    ],

    // Blind Ranking — urutkan 5 hal tanpa tahu urutan pasangan.
    ranking: [
      { topik: 'Hal paling bikin nyaman saat kencan', items: ['Ditemani diam', 'Ngobrol panjang', 'Jalan kaki', 'Makan bareng', 'Dengar cerita'] },
      { topik: 'Cara paling manis menunjukkan sayang', items: ['Chat pagi', 'Peluk', 'Kejutan kecil', 'Dengerin keluh kesah', 'Ingat hal receh'] },
      { topik: 'Barang paling penting saat pergi berdua', items: ['HP', 'Dompet', 'Jaket', 'Air minum', 'Headset'] },
      { topik: 'Tempat paling enak buat ngobrol lama', items: ['Kafe sepi', 'Motor di pinggir jalan', 'Kamar', 'Taman', 'Chat tengah malam'] },
      { topik: 'Sifat yang paling bikin kagum', items: ['Sabar', 'Jujur', 'Lucu', 'Perhatian', 'Keras kepala tapi peduli'] },
      { topik: 'Hal yang paling sering bikin ketawa', items: ['Typo', 'Meme', 'Cerita masa kecil', 'Tingkah aneh', 'Ngejek halus'] }
    ],

    // Taboo — jelaskan kata ini tanpa 3 kata terlarang.
    taboo: [
      { kata: 'Kangen', larangan: ['Rindu', 'Ingin', 'Bertemu'] },
      { kata: 'Peluk', larangan: ['Dekap', 'Tangan', 'Badan'] },
      { kata: 'Kencan', larangan: ['Jalan', 'Pacar', 'Makan'] },
      { kata: 'Payung', larangan: ['Hujan', 'Basah', 'Buka'] },
      { kata: 'Kucing', larangan: ['Meong', 'Hewan', 'Bulu'] },
      { kata: 'Kopi', larangan: ['Pahit', 'Minum', 'Pagi'] },
      { kata: 'Motor', larangan: ['Jalan', 'Bensin', 'Helm'] },
      { kata: 'Tidur', larangan: ['Bantal', 'Kasur', 'Mimpi'] },
      { kata: 'Ponsel', larangan: ['Chat', 'Baterai', 'Layar'] },
      { kata: 'Nasi', larangan: ['Makan', 'Putih', 'Lauk'] },
      { kata: 'Sekolah', larangan: ['Belajar', 'Kelas', 'Guru'] },
      { kata: 'Ulang tahun', larangan: ['Kue', 'Lilin', 'Doa'] },
      { kata: 'Pantai', larangan: ['Pasir', 'Laut', 'Ombak'] },
      { kata: 'Foto', larangan: ['Kamera', 'Gambar', 'Pose'] }
    ],

    // 20 Pertanyaan — penebak tahu kategorinya, penjawab tahu rahasianya.
    q20: [
      { cat: 'Benda di dapur', items: ['Sendok', 'Panci', 'Lemari es', 'Teh', 'Piring', 'Kompor', 'Pisau', 'Gelas'] },
      { cat: 'Tempat di kotamu', items: ['Pantai', 'Pasar', 'Kampus', 'Bioskop', 'Terminal', 'Masjid', 'Taman', 'Warung'] },
      { cat: 'Hewan', items: ['Kucing', 'Ayam', 'Kuda', 'Burung', 'Ikan', 'Sapi', 'Semut', 'Kelelawar'] },
      { cat: 'Profesi', items: ['Dokter', 'Guru', 'Tukang', 'Nelayan', 'Sopir', 'Petani', 'Polisi', 'Pelukis'] },
      { cat: 'Benda di tas', items: ['Dompet', 'Pulpen', 'Tisu', 'Botol', 'Buku', 'Kunci', 'Kabel', 'Permen'] }
    ],

    // Kecepatan Kategori — satu huruf, satu kategori.
    speed: [
      { cat: 'Buah', letter: 'M' },
      { cat: 'Hewan', letter: 'K' },
      { cat: 'Nama orang', letter: 'A' },
      { cat: 'Kota di Indonesia', letter: 'B' },
      { cat: 'Makanan', letter: 'S' },
      { cat: 'Benda di rumah', letter: 'P' },
      { cat: 'Pekerjaan', letter: 'D' },
      { cat: 'Minuman', letter: 'J' },
      { cat: 'Warna', letter: 'H' },
      { cat: 'Bagian tubuh', letter: 'L' }
    ],

    // Rantai Kata — kata pembuka, lanjut dari huruf terakhir.
    wordchain: ['Cinta', 'Bulan', 'Hujan', 'Senyum', 'Kopi', 'Malam', 'Rumah', 'Tawa'],

    // Word Battle — kata diacak, hint sebagai petunjuk.
    wordbattle: [
      { kata: 'KANGEN', hint: 'Perasaan ingin bertemu' },
      { kata: 'SENYUM', hint: 'Ekspresi tanpa suara' },
      { kata: 'PELUKAN', hint: 'Cara hangat berdekatan' },
      { kata: 'BINTANG', hint: 'Titik terang di langit malam' },
      { kata: 'HUJAN', hint: 'Air turun dari langit' },
      { kata: 'KENCAN', hint: 'Pertemuan spesial berdua' },
      { kata: 'MIMPI', hint: 'Cerita saat tidur' },
      { kata: 'SAYANG', hint: 'Rasa yang sering ditahan' },
      { kata: 'JANJI', hint: 'Kata yang harus ditepati' },
      { kata: 'LIBURAN', hint: 'Waktu bebas tanpa tugas' },
      { kata: 'SEPEDA', hint: 'Kendaraan dua roda tanpa mesin' },
      { kata: 'MUSIK', hint: 'Suara yang diatur nadanya' }
    ],

    // Tebak Emoji — deretan emoji, satu jawaban.
    emoji: [
      { q: '🍕🎬🛋️', a: 'Nonton film sambil makan' },
      { q: '☕🌧️💬', a: 'Ngobrol saat hujan' },
      { q: '🌊🌅✋', a: 'Jalan di pantai' },
      { q: '🎓📚😴', a: 'Belajar sampai ngantuk' },
      { q: '🏍️🌙🍜', a: 'Keliling malam cari makan' },
      { q: '📱💬❤️', a: 'Chat manis' },
      { q: '🎂🎁🎉', a: 'Ulang tahun' },
      { q: '🚌⏰🏃', a: 'Hampir telat' },
      { q: '🌳🧺🍱', a: 'Piknik' },
      { q: '🛏️⏰😩', a: 'Susah bangun pagi' }
    ],

    // Gambar & Tebak — kata untuk digambar.
    draw: ['Kucing', 'Rumah', 'Payung', 'Sepeda', 'Bintang', 'Kopi', 'Bunga', 'Motor', 'Gunung', 'Kue', 'Buku', 'Kunci'],

    // Photo Hunt — benda yang harus ditemukan di sekitar.
    photo: ['Sesuatu yang berwarna merah', 'Benda bulat', 'Sesuatu yang bisa dibaca', 'Benda kecil di laci',
      'Sesuatu yang berpasangan', 'Benda yang berkilau', 'Sesuatu yang lembut', 'Benda berukuran lebih besar dari telapak tangan',
      'Sesuatu yang biasa dipakai pagi', 'Benda yang mengeluarkan suara', 'Sesuatu yang berbau', 'Benda kesayanganmu',
      'Sesuatu yang tidak dipakai sebulan terakhir', 'Benda yang bisa dilipat', 'Sesuatu yang ada di dekat pintu', 'Benda yang berwarna gelap']
  };
})(typeof window !== 'undefined' ? window : globalThis);
