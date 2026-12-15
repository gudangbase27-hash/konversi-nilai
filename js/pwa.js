"use strict";

// Daftarkan service worker agar aplikasi dapat dibuka kembali lebih cepat
// dan tetap dapat digunakan saat koneksi terputus setelah kunjungan pertama.
if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("./sw.js").catch(function () {
      // Aplikasi tetap berjalan normal bila service worker tidak tersedia.
    });
  });
}
