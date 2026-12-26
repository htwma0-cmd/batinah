/* خدمة العمل أوفلاين — تطبيق الباطنة */
var VER = 'batinah-shell-v1.4.17';
var SHELL = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
  './data/sections.json',
  './data/heart.json',
  './data/chest.json',
  './data/git.json',
  './data/neuro.json',
  './data/rheum.json',
  './data/blood.json',
  './data/renal.json',
  './data/endocrine.json',
  './data/infectious.json',
  './data/oncology.json',
  './data/fluids.json',
  './data/emergency.json',
  './data/cases.json',
  './data/_template.json'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VER).then(function (c) {
      return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k.indexOf('batinah-shell-') === 0 && k !== VER) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    var shell = new URL('./index.html', self.location.href).href, root = new URL('./', self.location.href).href;
    e.respondWith(
      fetch(req).then(function (res) {
        var p = req.url.split('?')[0];
        if (res && res.ok && (p === shell || p === root)) { var copy = res.clone(); caches.open(VER).then(function (c) { c.put('./index.html', copy); }); }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (r) { return r || caches.match('./index.html').then(function (x) { return x || caches.match('./'); }); });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      var net = fetch(req).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(VER).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || net;
    })
  );
});
