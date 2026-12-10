/* VIBE Online-Only App Shell Service Worker
 * Strictly caches static application shell assets ONLY.
 * Never caches /api requests, copyrighted audio streams, or external media files.
 */

const CACHE_NAME = 'vibe-app-shell-v1';
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/vibe-logo.png',
  '/minecraft-avatar.jpg',
  '/artist-placeholder.svg',
  '/track-placeholder.svg',
  '/icons/favicon-32.png',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
];

const AUDIO_EXT_REGEX = /\.(mp3|mp4|m4a|aac|ogg|wav|flac|webm|opus)(\?|$)/i;
const STATIC_ASSET_REGEX = /\.(js|css|svg|png|jpg|jpeg|webp|ico|woff|woff2|webmanifest)(\?|$)/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => undefined))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept cross-origin audio/lyrics/media requests
  if (url.origin !== self.location.origin) return;

  // Never cache API endpoints (online-only auth, playlists, history, streaming search)
  if (url.pathname.startsWith('/api/')) return;

  // Never cache audio/video streams or byte-range media requests
  if (
    request.destination === 'audio' ||
    request.destination === 'video' ||
    request.headers.has('range') ||
    AUDIO_EXT_REGEX.test(url.pathname)
  ) {
    return;
  }

  // SPA navigation: network-first, falling back to cached shell so offline warning screen can display
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          }
          return networkRes;
        })
        .catch(async () => {
          const cachedShell = await caches.match('/index.html');
          return (
            cachedShell ||
            new Response('Offline — Please reconnect to use VIBE.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        })
    );
    return;
  }

  // Same-origin static assets (JS/CSS/icons/UI imagery): stale-while-revalidate
  if (STATIC_ASSET_REGEX.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && res.ok && res.type === 'basic') {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);

        return cached || networkPromise;
      })
    );
  }
});
