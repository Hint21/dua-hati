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
      'Sesuatu yang tidak dipakai sebulan terakhir', 'Benda yang bisa dilipat', 'Sesuatu yang ada di dekat pintu', 'Benda yang berwarna gelap'],

    // Mini Escape Room — tiga ruang, satu teka-teki per ruang. `a` = indeks jawaban.
    escape: [
      { q: 'Pintu pertama punya tiga saklar dan satu lampu. Saklar mana yang menyalakan lampu?',
        opts: ['Saklar paling dekat pintu', 'Saklar tengah', 'Saklar paling jauh', 'Tidak ada yang menyalakan'],
        a: 1, explain: 'Lampu di ruang tengah biasanya disambung ke saklar tengah — cek dulu sebelum memilih yang jauh.' },
      { q: 'Ada kunci di dalam botol kaca tanpa tutup. Bagaimana mengeluarkannya tanpa memecahkan botol?',
        opts: ['Ditunggingkan', 'Botol diisi air sampai kunci mengapung keluar', 'Botol dipanaskan', 'Kunci ditarik dengan magnet'],
        a: 1, explain: 'Kunci besi bisa tenggelam, tapi air yang meluap mendorongnya keluar lewat mulut botol.' },
      { q: 'Tiga kotak berlabel SALAH semua. Kotak mana yang harus dibuka lebih dulu?',
        opts: ['Kotak berlabel apel', 'Kotak berlabel jeruk', 'Kotak berlabel campuran', 'Semua harus dibuka bersamaan'],
        a: 2, explain: 'Kotak berlabel campuran pasti isinya satu jenis saja; dari situ dua label lain ikut terbaca.' },
      { q: 'Jam di ruang buntu menunjukkan 03.00 tapi matahari masih tinggi. Apa artinya?',
        opts: ['Jamnya rusak', 'Ruang itu di belahan bumi lain', 'Cermin membalik tampilan jam', 'Tidak ada yang aneh'],
        a: 2, explain: 'Cermin membalik angka; yang tampak 03.00 sebenarnya 09.00 di pagi hari.' },
      { q: 'Sebuah pintu hanya terbuka bila dua orang menekan tombol berbeda di saat yang sama. Apa yang harus dilakukan?',
        opts: ['Menekan bergantian', 'Menekan bersamaan setelah hitungan', 'Menekan tombol yang sama', 'Menunggu pintu terbuka sendiri'],
        a: 1, explain: 'Butuh kerja sama: hitung bertiga, lalu tekan bersamaan.' },
      { q: 'Lilin pendek dan lilin panjang, satu korek. Mana yang dinyalakan dulu?',
        opts: ['Lilin panjang', 'Lilin pendek', 'Koreknya dulu', 'Dua-duanya sekaligus'],
        a: 2, explain: 'Koreknya dulu — tanpa api, tidak ada lilin yang menyala.' }
    ],

    // Kode Berdua — satu kode empat kata, `pool` berisi enam pilihan.
    codewords: [
      { code: ['apel', 'bulan', 'harimau', 'roti'], pool: ['apel', 'bulan', 'harimau', 'roti', 'sepatu', 'pelangi'] },
      { code: ['kopi', 'gunting', 'awan', 'kunci'], pool: ['kopi', 'gunting', 'awan', 'kunci', 'sapu', 'gitar'] },
      { code: ['pantai', 'lilin', 'sikat', 'bintang'], pool: ['pantai', 'lilin', 'sikat', 'bintang', 'ember', 'cermin'] },
      { code: ['sepeda', 'pensil', 'hujan', 'sendok'], pool: ['sepeda', 'pensil', 'hujan', 'sendok', 'lampu', 'sabun'] },
      { code: ['kucing', 'pintu', 'gula', 'layang'], pool: ['kucing', 'pintu', 'gula', 'layang', 'kaus', 'jendela'] }
    ],

    // Codebreaker — kode empat simbol tanpa kembar; kandidat dibuat dari permutasi ini.
    codebreaker: { symbols: ['🍎', '🍋', '🍇', '🍒'] },

    // Temukan Jalan Bersama — '#' dinding, '.' jalan, 7x7, dari (0,0) ke (6,6).
    maze: [
      { name: 'Lorong Sempit', start: [0, 0], goal: [6, 6], grid: [
        '.......',
        '.#####.',
        '.....#.',
        '.###.#.',
        '.#...#.',
        '.#.####',
        '.......'
      ] },
      { name: 'Kamar Berputar', start: [0, 6], goal: [6, 0], grid: [
        '#####..',
        '...#...',
        '.#.#.#.',
        '.#...#.',
        '.#####.',
        '.......',
        '.######'
      ] },
      { name: 'Lorong Terbalik', start: [6, 6], goal: [0, 0], grid: [
        '.......',
        '.#####.',
        '.....#.',
        '.###.#.',
        '.#...#.',
        '.#.####',
        '.......'
      ] }
    ],

    // Ular Tangga — papan 100 petak, tangga naik, ular turun.
    ladder: {
      size: 100,
      ladders: { 4: 14, 9: 31, 20: 38, 28: 84, 51: 67, 71: 91 },
      snakes: { 17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 98: 79 }
    },

    // Ludo Mini — lintasan 20 petak, dua keping per pemain, keluar base dengan angka 6.
    ludo: { track: 20, tokens: 2 },

    // Monopoli Keliling — 32 petak, 19 properti, mulai dengan 1500 koin.
    monopoly: {
      cash: 1500, salary: 200, maxTurns: 80, bail: 50,
      tiles: [
        { t: 'start', name: 'Mulai' },
        { t: 'prop', name: 'Kayu Manis', price: 60, rent: 10 },
        { t: 'prop', name: 'Jahe', price: 60, rent: 12 },
        { t: 'chance', name: 'Kartu Kesempatan' },
        { t: 'prop', name: 'Lempeng', price: 100, rent: 20 },
        { t: 'tax', name: 'Sumbangan Pos', amount: 50 },
        { t: 'prop', name: 'Serai', price: 100, rent: 22 },
        { t: 'prop', name: 'Pandan', price: 120, rent: 28 },
        { t: 'jail', name: 'Penjara' },
        { t: 'prop', name: 'Melati', price: 140, rent: 32 },
        { t: 'prop', name: 'Cendana', price: 140, rent: 34 },
        { t: 'chance', name: 'Kartu Kesempatan' },
        { t: 'prop', name: 'Gaharu', price: 160, rent: 40 },
        { t: 'prop', name: 'Sagu', price: 160, rent: 42 },
        { t: 'free', name: 'Kebun Kosong' },
        { t: 'prop', name: 'Tebu', price: 180, rent: 46 },
        { t: 'free', name: 'Pinggir Pantai' },
        { t: 'prop', name: 'Kelapa', price: 180, rent: 48 },
        { t: 'chance', name: 'Kartu Kesempatan' },
        { t: 'prop', name: 'Kopi', price: 200, rent: 55 },
        { t: 'tax', name: 'Pajak Jalan', amount: 100 },
        { t: 'prop', name: 'Teh', price: 220, rent: 60 },
        { t: 'prop', name: 'Cengkeh', price: 220, rent: 62 },
        { t: 'chance', name: 'Kartu Kesempatan' },
        { t: 'free', name: 'Taman Kota' },
        { t: 'prop', name: 'Pala', price: 240, rent: 70 },
        { t: 'prop', name: 'Vanili', price: 240, rent: 72 },
        { t: 'free', name: 'Air Mancur' },
        { t: 'prop', name: 'Kayu Jati', price: 260, rent: 80 },
        { t: 'prop', name: 'Rotan', price: 260, rent: 82 },
        { t: 'tax', name: 'Dana Bersama', amount: 50 },
        { t: 'prop', name: 'Batu Akik', price: 300, rent: 95 }
      ]
    },

    badminton: { setPoin: 11, setMenang: 2, dt: 1 / 60, gravitasi: 34, kecepatanServis: 62 }
  };
})(typeof window !== 'undefined' ? window : globalThis);
