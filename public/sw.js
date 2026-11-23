const CACHE_NAME = 'veltrio-shell-v1';
const APP_SHELL = [
  '/index.html',
  '/product.html',
  '/manifest.webmanifest',
  '/icons/veltrio-pwa-192.png',
  '/icons/veltrio-pwa-512.png',
  '/viewport-gate.css',
  '/viewport-gate.js',
  '/pwa-register.js',
  '/install-app.js',
  '/install-app.css',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('veltrio-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok) await (await caches.open(CACHE_NAME)).put(request, response.clone());
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('/index.html')),
      ),
    );
    return;
  }

  const isAppAsset = url.pathname.startsWith('/assets/')
    || url.pathname.startsWith('/icons/')
    || ['/viewport-gate.css', '/viewport-gate.js', '/pwa-register.js', '/install-app.js', '/install-app.css'].includes(url.pathname);
  if (!isAppAsset) return;
  event.respondWith(
    caches.match(request).then((cached) => {
      const update = fetch(request).then(async (response) => {
        if (response.ok) await (await caches.open(CACHE_NAME)).put(request, response.clone());
        return response;
      }).catch(() => cached);
      return cached || update;
    }),
  );
});
