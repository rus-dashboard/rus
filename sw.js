/* RUS service worker — network-first, shell cached, version bumps with each build */
var CACHE = 'rus-11';
var SHELL = ['./', './index.html', './data.json', './rus-ar.woff2', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-512-maskable.png', './icon-180.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.status === 200) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      if (req.mode === 'navigate' && self.clients && self.clients.matchAll) {
        self.clients.matchAll({ type: 'window' }).then(function (cs) {
          cs.forEach(function (c) { c.postMessage({ type: 'rus-stale' }); });
        });
      }
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) {
          var hd = new Headers(hit.headers);
          hd.set('x-rus-stale', '1');
          return new Response(hit.body, { status: 200, statusText: 'OK', headers: hd });
        }
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('offline', { status: 503, statusText: 'offline' });
      });
    })
  );
});
