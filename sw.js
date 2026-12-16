// Caches the app shell so it opens fast and offline. Model calls are never cached.
const CACHE = 'overshoulder-v2';
const SHELL = ['./', 'index.html', 'app.css', 'icon.svg', 'manifest.webmanifest',
  'src/main.js', 'src/guide.js', 'src/prompt.js', 'src/image.js', 'src/providers.js',
  'src/overlay.js', 'src/camera.js', 'src/speech.js', 'vendor/qrcode.mjs'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) =>
  Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    const copy = r.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request)));
});
