const version = 'km-shell-v20-weather1'
const assets = [
  '/',
  '/index.html',
  '/style.css',
  '/core.js',
  '/v2.js',
  '/report.js',
  '/app.js',
  '/centre.js',
  '/auth.js',
  '/location.js',
  '/map.js',
  '/tools.js',
  '/mandi.js',
  '/vendor.js',
  '/field.svg',
  '/icon.svg',
  '/icon192.png',
  '/icon512.png',
  '/manifest.webmanifest',
]
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) => c.addAll(assets))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('km-shell-') && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
)
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (
    e.request.method !== 'GET' ||
    u.origin !== location.origin ||
    !assets.includes(u.pathname) ||
    u.search
  )
    return
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)))
})
