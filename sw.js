/* Service Worker: macht den Trainer offline nutzbar */
const VERSION = 'v2.1.1';
const CACHE = 'ableitungs-trainer-' + VERSION;
const CORE = [
    './',
    'index.html',
    'css/style.css',
    'js/parser.js',
    'js/tasks.js',
    'js/app.js',
    'manifest.webmanifest',
    'icons/icon.svg',
    'icons/icon-192.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ableitungs-trainer-') && k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

// Eigene Dateien: erst Netz (damit Updates sofort ankommen), sonst Cache.
// MathJax vom CDN: erst Cache, sonst Netz (Version ist fest).
self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    const sameOrigin = url.origin === self.location.origin;
    const isCdn = url.hostname === 'cdn.jsdelivr.net';
    if (!sameOrigin && !isCdn) return;

    if (isCdn) {
        event.respondWith(
            caches.match(req).then((hit) => hit || fetch(req).then((res) => {
                if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
                return res;
            }))
        );
        return;
    }

    event.respondWith(
        fetch(req).then((res) => {
            if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
            return res;
        }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html')))
    );
});
