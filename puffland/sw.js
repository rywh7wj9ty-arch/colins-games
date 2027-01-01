var V = "puffland-v14-20270101";
var FILES = [
  "./", "index.html", "style.css", "manifest.webmanifest",
  "js/level.js", "js/level_v10.js", "js/sim.js", "js/audio.js", "js/render.js", "js/game.js", "js/art.js", "fredoka.ttf",
  "vendor/three/three.module.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png", "icons/favicon-32.png",
  "assets/art/sky.webp", "assets/art/mountains.webp", "assets/art/hills.webp",
  "assets/art/ground_tile.webp", "assets/art/cave_tile.webp", "assets/art/title_bg.webp"
];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (n) { return n.indexOf("puffland-") === 0 && n !== V; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (r) {
    return r || fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(V).then(function (c) { c.put(e.request, copy); });
      return res;
    });
  }).catch(function () { return caches.match("index.html"); }));
});
