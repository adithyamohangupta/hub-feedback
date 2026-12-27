// Keeps the app's own files for a quick start. Results, people and PDFs are never stored here.
const NAME = 'hub-feedback-10', SHELL = ['./', 'style.css', 'app.js', 'api.js', 'messages.js', 'assistant.js', 'swarm.js', 'people.js', 'insight.js', 'lock.js', 'trends.js', 'font.woff2', 'manifest.webmanifest', 'icon-192.png', 'reader.js', 'demo.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), root = new URL('./', self.registration.scope);
  if (e.request.method !== 'GET' || u.origin !== root.origin || !SHELL.some(f => new URL(f, root).pathname === u.pathname)) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
