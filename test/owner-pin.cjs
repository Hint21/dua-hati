// PIN owner DUA HATI — satu-satunya sumber untuk kode tes.
//
// Deretan angkanya sengaja TIDAK ditulis sebagai teks di repo ini (repositori +
// situs GitHub Pages-nya publik dan bisa di-grep siapa pun). Nilainya disusun dari
// kode karakter saat tes berjalan.
//
// Catatan jujur: ini penyamaran, bukan enkripsi — siapa pun yang membaca baris di
// bawah bisa mengevaluasinya. Yang benar-benar menjaga adalah kenyataan bahwa
// PIN-nya sendiri bukan rahasia kuat (6 angka, lihat catatan di PROGRESS.md).
// Yang dijamin berkas ini: tidak ada deret angka PIN yang bisa di-grep dari repo.
//
// Keselarasan tetap terjaga: test/pin.test.cjs menghitung sha256(PIN) dan
// membandingkannya dengan PIN_HASH di app.js. Salah satu digit saja -> suite gagal.
const KODE = [50, 57, 48, 55, 50, 54];
const PIN = String.fromCharCode.apply(null, KODE);

module.exports = { PIN, KODE };
