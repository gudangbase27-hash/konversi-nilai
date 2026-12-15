# Panduan Deploy Konversi Nilai ke GitHub Pages

## Cara 1 — Upload lewat situs GitHub (paling mudah)

1. Ekstrak file ZIP proyek.
2. Login ke GitHub, klik **+ → New repository**.
3. Isi nama repository, misalnya `konversi-nilai`.
4. Pilih **Public**, lalu klik **Create repository**.
5. Klik **Add file → Upload files**.
6. Upload **seluruh isi folder `konversi-nilai`**, termasuk folder `assets`, `css`, `data`, `docs`, `js`, dan `licenses`.
7. Pastikan hasil akhirnya seperti ini di akar repository:

   ```text
   index.html
   manifest.webmanifest
   sw.js
   assets/
   css/
   data/
   docs/
   js/
   licenses/
   ```

   Jangan sampai strukturnya menjadi `konversi-nilai/index.html` di dalam repository, karena alamat utama GitHub Pages akan mencari `index.html` di root.

8. Klik **Commit changes**.
9. Buka **Settings → Pages**.
10. Pada **Build and deployment**, pilih:
    - **Source:** Deploy from a branch
    - **Branch:** `main`
    - **Folder:** `/ (root)`
11. Klik **Save**.
12. Tunggu 1–5 menit, refresh halaman Pages, lalu buka alamat yang ditampilkan:

    ```text
    https://USERNAME.github.io/konversi-nilai/
    ```

## Cara 2 — Git dari komputer

Jalankan perintah berikut di dalam folder proyek:

```bash
git init
git add .
git commit -m "Deploy Konversi Nilai"
git branch -M main
git remote add origin https://github.com/USERNAME/konversi-nilai.git
git push -u origin main
```

Setelah push selesai, aktifkan GitHub Pages melalui **Settings → Pages** seperti langkah di atas.

## Memperbarui aplikasi

Upload file yang berubah atau lakukan commit dan push baru. GitHub Pages akan memperbarui situs secara otomatis.

Bila pengguna masih melihat tampilan lama:

1. Tunggu proses deploy selesai di tab **Actions** repository.
2. Refresh aplikasi.
3. Bila perlu, lakukan hard refresh dengan `Ctrl+Shift+R` di komputer atau tutup lalu buka kembali aplikasi di HP.

Setiap rilis besar, naikkan nomor versi cache di `sw.js` dan parameter `?v=` pada `index.html` agar browser mengambil aset terbaru.

## Pemeriksaan setelah deploy

- Judul aplikasi terbaca **Konversi Nilai**.
- Klik **Muat Contoh** dan pastikan tabel serta statistik terisi.
- Coba ubah level, batas nilai, dan KKM.
- Coba **Template Excel**, **Impor Excel**, **Salin Hasil**, dan **Unduh Excel**.
- Buka dari HP dan komputer lain untuk memastikan tampilan responsif.
- Setelah kunjungan pertama, coba matikan koneksi lalu buka kembali aplikasi untuk memeriksa mode offline PWA.

## Catatan data pengguna

GitHub Pages hanya menyediakan file aplikasi. Data setiap guru tersimpan lokal di browser perangkatnya masing-masing, sehingga:

- Pengguna lain tidak dapat melihat data tersebut.
- Data tidak otomatis tersinkron ke HP/laptop lain.
- Perpindahan data dilakukan dengan **Cadangkan** lalu **Pulihkan** file JSON.
- Data siswa asli tidak boleh dimasukkan ke repository.
