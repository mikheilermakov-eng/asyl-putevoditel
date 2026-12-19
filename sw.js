/* Service worker: сохраняет все файлы приложения в кэш, чтобы оно работало офлайн.
   При изменении файлов приложения увеличьте VERSION — старый кэш удалится. */
var VERSION = '1.0.0';
var CACHE_NAME = 'putevoditel-asyl-' + VERSION;

var PRECACHE = [
  './',
  './index.html',
  './styles.css',
  './data.js',
  './app.js',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './qr.svg',
  './laws-data.js',
  './summaries-data.js'
];

var LARGE_FILE = './laws-data.js';

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      var core = PRECACHE.filter(function (path) { return path !== LARGE_FILE; });
      return cache.addAll(core).then(function () {
        // Большая база законов кэшируется отдельно: её загрузка не должна
        // задерживать установку и ломать офлайн-режим остального приложения.
        return cache.add(LARGE_FILE).catch(function () { /* догрузится при первом поиске */ });
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key !== CACHE_NAME) return caches.delete(key);
          return null;
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Страницы: всегда отдаём сохранённый index.html (навигация по hash работает офлайн).
  if (request.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then(function (cached) {
        return cached || fetch(request);
      })
    );
    return;
  }

  // Остальные файлы: сначала кэш, потом сеть (и кладём ответ в кэш).
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});
