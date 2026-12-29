/* خدمة العمل أوفلاين — تطبيق الباطنة */
var VER = 'batinah-shell-v1.5.0';
var IMG_CACHE = 'batinah-img-v1';
// نطاقات الصور التي تُخزَّن في كاش الصور (ويكيميديا + Open-i)
var IMG_HOSTS = ['upload.wikimedia.org', 'thumb.wikimedia.org', 'openi.nlm.nih.gov'];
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
  './batinah3d/viewer.html',
  './batinah3d/engine.js',
  './batinah3d/vendor/three.module.min.js',
  './batinah3d/assets/manifest.json',
  './batinah3d/animations/heart.json',
  './batinah3d/animations/chest.json'
];

// تثبيت القشرة: كل مورد يُخزَّن لحاله — فشل ملف واحد لا يُسقط التثبيت كله، والخطأ يُطبع ولا يُكتَم
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VER).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return fetch(new Request(u, { cache: 'reload' })).then(function (res) {
          if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : 'none'));
          return c.put(u, res);
        }).catch(function (err) {
          console.warn('[batinah sw] لم يُخزَّن:', u, err && err.message);
        });
      }));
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
  // صور ويكيميديا و Open-i: كاش-أولاً حتى يبقى معرض الصور شغّالاً أوفلاين بعد أول فتح
  if (IMG_HOSTS.indexOf(url.hostname) >= 0) {
    e.respondWith(
      caches.open(IMG_CACHE).then(function (c) {
        return c.match(req).then(function (hit) {
          if (hit) return hit;
          return fetch(req).then(function (res) {
            if (res && (res.status === 200 || res.type === 'opaque')) { var ic = res.clone(); c.put(req, ic); }
            return res;
          });
        });
      }).catch(function () { return fetch(req); })
    );
    return;
  }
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
