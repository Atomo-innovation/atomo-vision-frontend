/* Cache standard OpenStreetMap tiles that users actually view.
 * This is runtime caching only: it does not prefetch or bulk-download tiles.
 */
const TILE_CACHE = 'atomo-osm-gandhinagar-v1';
const TILE_HOST = /^https:\/\/[abc]\.tile\.openstreetmap\.org\//;

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith('atomo-osm-') && name !== TILE_CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !TILE_HOST.test(request.url)) return;

  event.respondWith((async () => {
    const cache = await caches.open(TILE_CACHE);
    try {
      const response = await fetch(request);
      const cacheControl = response.headers.get('Cache-Control') || '';
      if (response.ok && !/no-store/i.test(cacheControl)) {
        await cache.put(request, response.clone());
      }
      return response;
    } catch {
      const cached = await cache.match(request);
      if (cached) return cached;
      return new Response('', { status: 504, statusText: 'Tile unavailable offline' });
    }
  })());
});
