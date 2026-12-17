const CACHE_NAME = 'image-to-figma-toolkit-v2';
const APP_ASSETS = ['./', './index.html', './styles.css', './app.js', './detector.js', './manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(event.request)).then((cached) => cached || fetch(event.request)));
});

