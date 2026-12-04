// Service Worker: speichert die Spieldateien, damit das Spiel auch offline läuft.
// Wenn du das Spiel änderst, erhöhe die Versionsnummer, damit Handys die neue Version laden.
const VERSION = "sternen-v1";
const DATEIEN = ["./", "./index.html", "./manifest.json", "./icon-180.png", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(DATEIEN)));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((namen) =>
    Promise.all(namen.filter((n) => n !== VERSION).map((n) => caches.delete(n)))));
  self.clients.claim();
});
// Erst im Internet nachsehen (neueste Version), sonst die gespeicherte nehmen
self.addEventListener("fetch", (e) => {
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
