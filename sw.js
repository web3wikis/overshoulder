// Caches the app shell so it opens fast and offline. Model calls are never cached.
const CACHE = 'overshoulder-v6';
const SHELL = ['./', 'index.html', 'app.css', 'icon.svg', 'manifest.webmanifest',
  'src/main.js', 'src/guide.js', 'src/prompt.js', 'src/image.js', 'src/providers.js',
  'src/overlay.js', 'src/camera.js', 'src/speech.js', 'src/kokoro.js', 'vendor/qrcode.mjs'];
// Take over at once, so a new version reaches people on their next visit.
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) =>
  Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Always ask the server first (cheap when nothing changed), so files never mix versions.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => {
    const copy = r.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request)));
});
