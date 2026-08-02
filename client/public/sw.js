/* Service worker: makes the app open without a connection.
 *
 * Deliberately does NOT cache API responses for writes — logged sets are held
 * by the outbox in the page (src/api.js) and replayed when the connection is
 * back, which keeps ordering and error handling in one place.
 *
 * Bump CACHE when the shell changes; old caches are dropped on activate. */

const CACHE = 'training-shell-v2';
/* The app is served from "/" by the Node server but from "/<repo>/" on GitHub
   Pages, so every path is derived from the worker's own scope rather than
   hardcoded — absolute "/" paths would cache the wrong URLs there. */
const BASE = new URL(self.registration.scope).pathname;
const SHELL = [BASE, BASE + 'manifest.webmanifest', BASE + 'icon-192.png',
  BASE + 'icon-512.png', BASE + 'apple-touch-icon.png'];

/* Vite hashes the bundle filenames, so they cannot be listed here. On the first
   visit the page fetches its own assets before this worker takes control, which
   left them uncached and the app blank offline until the second visit. So the
   worker reads index.html itself and precaches whatever it references. */
async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  try {
    const res = await fetch(BASE, { cache: 'reload' });
    const html = await res.text();
    const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map(m => m[1])
      .filter(u => u.includes('/assets/'))
      .map(u => new URL(u, self.location.origin + BASE).href);
    if (assets.length) await cache.addAll(assets);
  } catch {
    // offline during install: the runtime cache picks them up on the next load
  }
}

self.addEventListener('install', event => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', e => { if (e.data === 'skip-waiting') self.skipWaiting(); });

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* API reads: network first so data is fresh, cache as a fallback so the
     last known state still renders in a basement with no signal. */
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request).then(hit => hit || Response.error())),
    );
    return;
  }

  /* Navigations always resolve to the cached shell when offline. */
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(BASE)));
    return;
  }

  /* Static assets: serve from cache, refresh in the background. */
  event.respondWith(
    caches.match(request).then(hit => {
      const network = fetch(request).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(request, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || network;
    }),
  );
});
