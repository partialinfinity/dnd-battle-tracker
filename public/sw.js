/* eslint-disable */
// A new name deletes the old cache on activate, with every share link v2 kept.
const cacheName = 'dndbattletracker-v3';

const contentToCache = ['/', '/favicon.png'];

// The app's own scripts and styles, as the entry page references them, and
// the fonts its styles load. The first page load happens before this worker
// controls the page, so these are cached here for the app to work offline
// after that first load.
async function entryAssets(cache) {
  const entry = await cache.match('/');
  const html = await entry.text();
  const references = html.matchAll(/<(?:script|link)\b[^>]*\b(?:src|href)="([^"]+)"/g);
  return [...references]
    .map(([, url]) => new URL(url, location.origin))
    .filter((url) => url.origin === location.origin && /\.(js|css)$/.test(url.pathname))
    .map((url) => url.pathname);
}

async function fontAssets(cache, assets) {
  const fonts = await Promise.all(
    assets
      .filter((asset) => asset.endsWith('.css'))
      .map(async (stylesheet) => {
        const css = await (await cache.match(stylesheet)).text();
        const stylesheetURL = new URL(stylesheet, location.origin);
        return [...css.matchAll(/url\(\s*['"]?([^'")]+\.woff2)['"]?\s*\)/g)]
          .map(([, url]) => new URL(url, stylesheetURL))
          .filter((url) => url.origin === location.origin)
          .map((url) => url.pathname);
      }),
  );
  return [...new Set(fonts.flat())];
}
self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(contentToCache);
      const assets = await entryAssets(cache);
      await cache.addAll(assets);
      await cache.addAll(await fontAssets(cache, assets));
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keyList) => {
      return Promise.all(
        keyList.map((key) => {
          if (key === cacheName) {
            return;
          }
          return caches.delete(key);
        }),
      );
    }),
  );
});

// Network first, falling back to the cache offline. Every page the app opens
// is the same single page, so a navigation is kept under '/' alone: a share
// link, Battle ID and key and all, is never stored. Only a GET that came back
// ok is kept.
self.addEventListener('fetch', function (event) {
  const { request } = event;
  const requestURL = new URL(request.url);

  if (requestURL.origin == location.origin) {
    const cacheKey = request.mode === 'navigate' ? '/' : request;
    event.respondWith(
      caches.open(cacheName).then(function (cache) {
        return fetch(request)
          .then((fetchedResponse) => {
            if (request.method === 'GET' && fetchedResponse.ok) {
              cache.put(cacheKey, fetchedResponse.clone()).catch(() => {});
            }
            return fetchedResponse;
          })
          .catch(async (error) => {
            const cached = await cache.match(cacheKey);
            if (cached) return cached;
            throw error;
          });
      }),
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(function (response) {
      return response || fetch(event.request);
    }),
  );
});
