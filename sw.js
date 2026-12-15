"use strict";

const CACHE_NAME = "konversi-nilai-v1.1.1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./css/styles.css?v=1.1.1",
  "./js/theme-init.js?v=1.1.1",
  "./js/app.js?v=1.1.1",
  "./js/pwa.js?v=1.1.1",
  "./assets/favicon.svg",
  "./assets/logo.svg",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./manifest.webmanifest"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(APP_SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys
          .filter(function (key) { return key !== CACHE_NAME; })
          .map(function (key) { return caches.delete(key); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Font Google: gunakan cache bila ada, lalu perbarui dari jaringan.
  if (url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com") {
    event.respondWith(
      caches.match(request).then(function (cached) {
        const network = fetch(request).then(function (response) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
          return response;
        }).catch(function () { return cached; });
        return cached || network;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Navigasi: coba jaringan dulu agar versi terbaru cepat diterima,
  // lalu gunakan salinan offline bila jaringan tidak tersedia.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put("./index.html", copy); });
          return response;
        })
        .catch(function () { return caches.match("./index.html"); })
    );
    return;
  }

  // Aset aplikasi: cache dulu untuk kecepatan di banyak perangkat.
  event.respondWith(
    caches.match(request).then(function (cached) {
      return cached || fetch(request).then(function (response) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        return response;
      });
    })
  );
});
