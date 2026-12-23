// Pré-cache de todo o app. Aumente VERSION a cada publicação.
const VERSION = 'v4';
const CACHE = `orbita-${VERSION}`;
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/app.css', './css/views.css',
  './js/app.js', './js/store.js', './js/db.js', './js/ui.js', './js/dates.js', './js/sync.js',
  './js/views/home.js', './js/views/settings.js', './js/views/tasks.js', './js/views/calendar.js',
  './js/views/projects.js', './js/views/notes.js', './js/views/stats.js',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('orbita-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return; // a API do GitHub passa direto
  event.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(request);
    } catch (error) {
      if (request.mode === 'navigate') return cache.match('./index.html');
      throw error;
    }
  }));
});
