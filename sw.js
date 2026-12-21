/**
 * PWA Service Worker for Kreier ToDo
 *
 * Purpose:
 *   • Makes the app installable as "ToDo" on smartphones and desktop browsers.
 *   • Caches the app shell for fast startup and offline launch.
 *
 * NOTE: This browser Service Worker is NOT a Google Cloud Service Account.
 * Background Google Drive folder access runs in GitHub Actions via a Service Account secret.
 */

const CACHE_NAME = 'kreier-todo-shell-v3';
const APP_SHELL = [
  './',
  './index.html',
  './css/styles.css',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './js/config.js',
  './js/firebase-config.js',
  './js/store.js',
  './js/auth.js',
  './js/drive.js',
  './js/importer.js',
  './js/stats.js',
  './js/recurring.js',
  './js/tasks.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function shouldBypassCache(url) {
  if (url.origin !== self.location.origin) {
    return true; // Never cache Firebase, Google APIs, Firestore, OAuth, or external CDNs
  }
  if (url.pathname.startsWith('/__/')) {
    return true; // Firebase Hosting reserved endpoints (init.json, etc.)
  }
  return false;
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (shouldBypassCache(url)) return;

  const isFreshPreferred =
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('public_stats.json') ||
    url.pathname.endsWith('firebase-config.js');

  if (isFreshPreferred) {
    // Network-first with cache fallback so updates & fresh stats show up right away
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // Stale-while-revalidate for static app shell assets
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
