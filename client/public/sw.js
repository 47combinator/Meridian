// Meridian PWA Service Worker
const CACHE_NAME = 'meridian-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', () => self.clients.claim());

// Network-first strategy (always fetch fresh, fallback to cache)
self.addEventListener('fetch', (event) => {
  // Skip API requests from caching
  if (event.request.url.includes('/api/')) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
