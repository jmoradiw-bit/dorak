const CACHE_NAME = 'dorakzi-tree-v1';
const urlsToCache = [
  './index.html',
  './tree.html',
  './css/theme.css',
  './css/style.css',
  // می‌توانید فایل‌های CSS/JS مهم دیگر را نیز اضافه کنید
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(urlsToCache))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});