// Service Worker: App-Shell offline verfügbar, API-Aufrufe niemals cachen.
const VERSION = 'rm-v1.0.0';
const SHELL = [
  '/', '/index.html', '/css/app.css', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png',
  '/js/app.js', '/js/core.js', '/js/i18n.js', '/js/mascot.js', '/js/media.js', '/js/sound.js', '/js/voice.js',
  '/js/render.js', '/js/card.js', '/js/video.js', '/js/share.js', '/js/extras.js',
  '/js/views/home.js', '/js/views/roast.js', '/js/views/result.js', '/js/views/battle.js', '/js/views/feed.js',
  '/js/views/shop.js', '/js/views/profile.js', '/js/views/auth.js', '/js/views/legal.js', '/js/views/admin.js', '/js/views/photo-picker.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/r/') || url.pathname.startsWith('/.well-known/')) return;
  // Network-first für Navigation, Stale-while-revalidate für Assets
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.match('/index.html')));
    return;
  }
  e.respondWith(caches.match(e.request).then((cached) => {
    const net = fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => cached);
    return cached || net;
  }));
});
