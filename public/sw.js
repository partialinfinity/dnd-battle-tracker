/* eslint-disable */
const cacheName = 'dndbattletracker-v2';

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

self.addEventListener('fetch', function (event) {
  const requestURL = new URL(event.request.url);

  if (requestURL.origin == location.origin) {
    event.respondWith(
      caches.open(cacheName).then(function (cache) {
        return fetch(event.request.url)
          .then((fetchedResponse) => {
            cache.put(event.request, fetchedResponse.clone());
            return fetchedResponse;
          })
          .catch(() => {
            return cache.match(event.request.url);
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
