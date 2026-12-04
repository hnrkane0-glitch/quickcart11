// QuickCart Service Worker v4 — network-first, offline fallback
const CACHE = 'quickcart-v22';
const PRECACHE = ['/app-login.html', '/assets/qc-app.css', '/assets/qc-app.js', '/assets/qc-app-admin.js', '/assets/qc-app-pos.js', '/assets/qc-install.js', '/manifest.json', '/icon-512.png', '/store-builder.html', '/page-editor.html', '/', '/index.html', '/landing.html', '/features.html', '/demo.html', '/how-it-works.html', '/pricing.html', '/faq.html', '/contact.html', '/assets/site.css', '/assets/site.js', '/terms.html', '/privacy.html', '/assets/platform.js', '/icon-192.png', '/pos.html', '/admin.html', '/payment.html', '/assets/qc-ui.js', '/assets/pos.js', '/assets/pos-addons.js', '/shop.html', '/qc-db.js', '/qc-live.js', '/assets/shop.css', '/assets/shop.js', '/assets/geist-icons.js', '/assets/qc-theme.css', '/assets/qc-catalog.js', '/assets/qc-entitle.js', '/signup.html', '/welcome.html', '/assets/admin-pages.js', '/assets/admin-tools.js', '/assets/qc-modules.js', '/assets/qc-categories.js', '/assets/qc-bankaccts.js', '/assets/qc-industry.js', '/track.html', '/assets/qc-idle.js', '/assets/qc-money-link.js'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // add one by one so a single missing file never blocks installation
    return Promise.all(PRECACHE.map(function (u) { return c.add(u).catch(function () {}); }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request, url = req.url;
  // never touch writes, payment/API calls or Firebase
  if (req.method !== 'GET' || url.includes('/api/') || url.includes('firebaseio.com')) return;
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && url.startsWith(self.location.origin)) {
        // The router loads pages as admin.html?<timestamp>. Caching under the full URL created a NEW entry on every
        // page view (the cache grew until the phone ran out of storage). Store one copy per file instead.
        var copy = res.clone(), key = new URL(url); key.search = '';
        caches.open(CACHE).then(function (c) { c.put(key.toString(), copy); }).catch(function () {});
      }
      return res;
    }).catch(function () { /* ignoreSearch: the router loads pages as admin.html?<timestamp>, which must still match the cached copy offline */
      return caches.match(req, { ignoreSearch: true }).then(function (r) { return r || (req.mode === 'navigate' ? caches.match('/index.html', { ignoreSearch: true }) : undefined); }); })
  );
});
