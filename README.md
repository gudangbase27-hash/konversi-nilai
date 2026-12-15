# Konversi Nilai

Aplikasi web untuk mengkalibrasi nilai siswa secara proporsional, lengkap dengan impor dan ekspor Excel. Aplikasi berjalan sepenuhnya di browser dan dapat dipasang di GitHub Pages untuk diakses banyak pengguna dari berbagai perangkat.

## Fitur

- 5 level kenaikan nilai dengan rumus yang ditampilkan secara terbuka
- Batas nilai terendah dan tertinggi yang dapat diatur
- KKM serta ketuntasan sebelum dan sesudah konversi
- Simulasi cepat satu nilai
- Statistik kelas dan grafik distribusi sebelum–sesudah
- Tabel siswa yang dapat ditambah, diedit, dicari, dan diurutkan
- Impor Excel/CSV, tempel data dari Excel, salin hasil, template, dan unduh Excel
- Beberapa sesi/kelas tersimpan lokal
- Undo/redo, validasi data, cadangan dan pulihkan JSON
- Laporan cetak/PDF
- Tema gelap dan terang (awal mengikuti pengaturan sistem)
- Tombol **Panduan Langkah** di pojok kanan atas: alur lengkap 7 langkah mengerjakan nilai
- Tampilan ramah HP: tabel dengan kolom No+Nama tetap terlihat, hasil konversi langsung tampak
- PWA: dapat ditambahkan ke layar utama dan dibuka kembali saat koneksi terputus setelah kunjungan pertama

## Rumus

```text
Hasil mentah = Nilai Dasar + Nilai Asli × (100 − Nilai Dasar) ÷ 100
Hasil akhir  = hasil mentah dibatasi antara batas terendah dan batas tertinggi
```

Level yang tersedia:

| Level | Nama | Nilai Dasar |
|---:|---|---:|
| 1 | Ringan | 46 |
| 2 | Standar | 54 |
| 3 | Kuat | 62 |
| 4 | Sangat Kuat | 70 |
| 5 | Maksimal | 78 |

## Struktur proyek

```text
konversi-nilai/
├── index.html
├── manifest.webmanifest
├── sw.js
├── robots.txt
├── .nojekyll
├── assets/
│   ├── favicon.svg
│   └── icons/
│       ├── icon-192.png
│       └── icon-512.png
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   ├── theme-init.js
│   ├── pwa.js
│   └── vendor/
│       └── xlsx.full.min.js
├── data/
│   └── contoh-nilai.csv
├── docs/
│   └── PANDUAN-DEPLOY-GITHUB.md
└── licenses/
    └── PIHAK-KETIGA.md
```

## Deploy ke GitHub Pages

Panduan lengkap tersedia di [`docs/PANDUAN-DEPLOY-GITHUB.md`](docs/PANDUAN-DEPLOY-GITHUB.md).

Ringkasnya:

1. Buat repository publik, misalnya `konversi-nilai`.
2. Upload **isi folder ini** ke akar repository. Pastikan `index.html` berada di root, bukan di dalam folder tambahan.
3. Buka **Settings → Pages**.
4. Pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu simpan.
5. Buka alamat `https://USERNAME.github.io/konversi-nilai/`.

## Menjalankan secara lokal

Karena aplikasi memakai service worker, jalankan melalui server lokal, bukan membuka file secara langsung:

```bash
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000`.

## Data dan privasi

- Tidak ada akun dan tidak ada server aplikasi.
- Data siswa, sesi kelas, dan pengaturan tersimpan di `localStorage` browser masing-masing pengguna.
- Data tidak otomatis berpindah antarperangkat dan tidak terlihat oleh pengguna lain.
- Untuk memindahkan data, gunakan menu **Cadangkan** pada perangkat lama dan **Pulihkan** pada perangkat baru.
- Jangan mengunggah data siswa asli ke repository GitHub.

Bila di masa depan data harus tersinkron otomatis antarperangkat dengan akun pengguna, diperlukan backend dan database terpisah; GitHub Pages hanya melayani file statis aplikasi ini.

## Kredit

Konversi Nilai oleh Mahe Studio. Pustaka Excel SheetJS digunakan sesuai lisensinya; lihat [`licenses/PIHAK-KETIGA.md`](licenses/PIHAK-KETIGA.md).

Logo aplikasi: "Gigi Kalibrasi" — roda gigi brass dengan batang nilai naik di tile emerald (v1.1.1).
