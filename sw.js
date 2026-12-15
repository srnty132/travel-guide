/* Offline copy of the guidebook. Pages and data: network first (fresh when online), saved copy when offline.
   Versioned files, fonts and photos: saved copy first. Other sites (map tiles, weather, exchange rate) pass straight through. */
'use strict';
var VERSION = '73d42171';
var CORE = 'tg-core-' + VERSION;
var MEDIA = 'tg-media-v1';
var FILES = ["./", "manifest.webmanifest", "assets/guide.css?v=d95ec1d8", "assets/app.js?v=84778ab8", "assets/leaflet/leaflet.js?v=1.9.4", "assets/leaflet/leaflet.css", "assets/fonts/pretendard/pretendardvariable-dynamic-subset.css", "assets/fonts/anton.woff2", "icons/index-32.png", "icons/index-180.png", "hk/", "hk/data.js?v=409221e3", "hk/manifest.webmanifest", "icons/hk-32.png", "icons/hk-180.png", "osaka/", "osaka/data.js?v=805b3a8f", "osaka/manifest.webmanifest", "icons/osaka-32.png", "icons/osaka-180.png"];

self.addEventListener('install', function (ev) {
  ev.waitUntil(caches.open(CORE).then(function (c) {
    return Promise.all(FILES.map(function (f) {
      return c.add(new Request(f, { cache: 'reload' })).catch(function () { /* one missing file must not block the rest */ });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('tg-core-') === 0 && k !== CORE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function fresh(req) {
  // network first with a time limit, so a weak roaming signal falls back to the saved page quickly
  return new Promise(function (resolve) {
    var done = false;
    var fallback = function () {
      if (done) return;
      done = true;
      resolve(caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then(function (hit) {
        if (hit || req.mode !== 'navigate') return hit || Response.error();
        return caches.match(self.registration.scope).then(function (home) { return home || Response.error(); });
      }));
    };
    var timer = setTimeout(fallback, 4000);
    fetch(req).then(function (res) {
      clearTimeout(timer);
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CORE).then(function (c) { c.put(req, copy); });
      }
      if (!done) { done = true; resolve(res); }
    }).catch(function () { clearTimeout(timer); fallback(); });
  });
}

function saved(req) {
  return caches.match(req).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        caches.open(MEDIA).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      var u = req.url;
      if (/-1600\.jpg$/.test(u)) {
        return caches.match(u.replace(/-1600\.jpg$/, '-800.jpg')).then(function (small) { return small || Response.error(); });
      }
      return Response.error();
    });
  });
}

self.addEventListener('fetch', function (ev) {
  var req = ev.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf(new URL(self.registration.scope).pathname) !== 0) return;
  if (req.mode === 'navigate' || /\.(html|webmanifest)$/.test(url.pathname) || /\/data\.js$/.test(url.pathname) || /\/$/.test(url.pathname)) {
    ev.respondWith(fresh(req));
  } else {
    ev.respondWith(saved(req));
  }
});
