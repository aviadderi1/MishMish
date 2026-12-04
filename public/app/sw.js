// טעינה מהירה ועבודה גם בקליטה גרועה: קודם מהרשת, ואם אין רשת מהמטמון
const CACHE = 'mishmish-app-v1';
const SHELL = ['./', 'manifest.json', 'icon-192.png', 'solo.css', 'db.js', 'app.js', 'report-solo.js', '../shared/app.css', '../shared/config.js', '../shared/data.js', '../shared/report.js',
  '../vendor/firebase-app-compat.js', '../vendor/firebase-auth-compat.js', '../vendor/firebase-firestore-compat.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); return r; }).catch(() => caches.match(e.request)));
});
