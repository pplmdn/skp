/* SKP Generator — service worker mode offline.
   Strategi: network-first untuk halaman (navigasi) dan berkas
   seasal, supaya saat online pengguna selalu mendapat versi
   terbaru dan cache ikut diperbarui; saat offline, versi
   terakhir yang tersimpan di cache yang dibuka. Jadi versi lama
   tidak pernah terkunci selamanya.
   Naikkan angka CACHE setiap kali berkas ini berubah. */
const CACHE = "skp-generator-v1";
const BERKAS_AWAL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(BERKAS_AWAL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((nama) => Promise.all(
        nama.filter((n) => n !== CACHE).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  /* Hanya berkas seasal (webapp sendiri) yang ditangani.
     Permintaan ke luar (Gemini, GoatCounter, broker online,
     TikTok, Saweria) dibiarkan lewat jaringan seperti biasa;
     saat offline mereka gagal wajar tanpa merusak webapp. */
  if (url.origin !== self.location.origin) return;
  /* Unduhan APK/ekstensi jangan masuk cache. */
  if (/\.(apk|zip)$/i.test(url.pathname)) return;

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const salinan = res.clone();
          caches.open(CACHE).then((c) => {
            /* Halaman disimpan juga sebagai ./index.html supaya
               navigasi ber-query (?t=... dari APK) tetap ketemu
               saat offline. */
            if (req.mode === "navigate") c.put("./index.html", salinan.clone());
            c.put(req, salinan);
          }).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true })
          .then((r) => r || (req.mode === "navigate"
            ? caches.match("./index.html", { ignoreSearch: true })
            : undefined))
          .then((r) => r || Response.error())
      )
  );
});
