const CACHE = 'katakana-gacha-v23';
const FILES = ['./', './index.html', './style.css', './main.mjs', './game.mjs', './data.mjs', './rule-art.mjs', './rule-review.html', './icon.svg', './assets/rule-icons.png', './assets/words.svg', './assets/story-scroll.png', './manifest.webmanifest'];
FILES.push('./assets/new-rule-icons.png');
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('katakana-gacha-') && key !== CACHE).map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request).then(cached => cached || Response.error())));
});
