/* Lanternlings v1.0. Own cache name and folder scope. */
var CACHE = 'lanternlings-v10-20261220b';
var PREFIX = 'lanternlings-v10-';
var FILES = [
  './',
  'index.html',
  'style.css',
  'manifest.webmanifest',
  'js/level.js',
  'js/sim.js',
  'js/audio.js',
  'js/render.js',
  'js/game.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (n) { return n.indexOf(PREFIX) === 0 && n !== CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(function (r) {
      var c = r.clone();
      caches.open(CACHE).then(function (x) { x.put('index.html', c); });
      return r;
    }).catch(function () { return caches.match('index.html'); }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    return r || fetch(e.request).then(function (r2) {
      if (r2 && r2.ok) {
        var c = r2.clone();
        caches.open(CACHE).then(function (x) { x.put(e.request, c); });
      }
      return r2;
    });
  }));
});
