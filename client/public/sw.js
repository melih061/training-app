/* Service worker: offline shell + safe API read fallback.
 *
 * Security & privacy rules:
 * - NEVER cache /api/auth/* or /api/users/*/export.
 * - API reads live in a dedicated cache purged on logout, 401, or profile delete.
 * - Navigation responses refresh the cached shell so offline fallback never gets
 *   stuck on an outdated bundle manifest. */

const SHELL_CACHE = 'training-shell-v3';
const API_CACHE = 'training-api-v1';
const BASE = new URL(self.registration.scope).pathname;
const SHELL = [
  BASE,
  BASE + 'manifest.webmanifest',
  BASE + 'icon-192.png',
  BASE + 'icon-512.png',
  BASE + 'apple-touch-icon.png',
];

async function precache() {
  const cache = await caches.open(SHELL_CACHE);
  await cache.addAll(SHELL);
  try {
    const res = await fetch(BASE, { cache: 'reload' });
    const html = await res.text();
    const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map(m => m[1])
      .filter(u => u.includes('/assets/'))
      .map(u => new URL(u, self.location.origin + BASE).href);
    if (assets.length) await cache.addAll(assets);
  } catch { /* offline during install */ }
}

self.addEventListener('install', event => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  const keep = new Set([SHELL_CACHE, API_CACHE]);
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => !keep.has(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', event => {
  if (event.data === 'skip-waiting') self.skipWaiting();
  if (event.data === 'clear-api-cache') event.waitUntil(caches.delete(API_CACHE));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/api/')) {
    const isSensitive = url.pathname.startsWith('/api/auth/') || url.pathname.endsWith('/export');
    if (isSensitive) {
      event.respondWith(fetch(request));
      return;
    }
    event.respondWith(
      fetch(request)
        .then(res => {
          if (res.status === 401) {
            caches.delete(API_CACHE);
          } else if (res.ok) {
            const copy = res.clone();
            caches.open(API_CACHE).then(c => c.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.open(API_CACHE).then(c => c.match(request)).then(hit => hit || Response.error())),
    );
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then(c => c.put(BASE, copy));
          }
          return res;
        })
        .catch(() => caches.open(SHELL_CACHE).then(c => c.match(BASE)).then(hit => hit || Response.error())),
    );
    return;
  }

  event.respondWith(
    caches.open(SHELL_CACHE).then(cache =>
      cache.match(request).then(hit => {
        const network = fetch(request).then(res => {
          if (res.ok) cache.put(request, res.clone());
          return res;
        }).catch(() => hit || Response.error());
        return hit || network;
      }),
    ),
  );
});
