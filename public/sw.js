const version = 'km-shell-v201-stable1'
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
  '/privacy.html',
  '/terms.html',
]
const optional = [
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
      .then(async (cache) => {
        await cache.addAll(assets.map(path => new Request(path, {cache: 'reload'})))
        await Promise.allSettled(optional.map(path => cache.add(
          new Request(path, {cache: 'reload', signal: AbortSignal.timeout(8000)})
        )))
      })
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
    (!assets.includes(u.pathname) && !optional.includes(u.pathname)) ||
    u.search
  )
    return
  e.respondWith((async () => {
    const cache = await caches.open(version)
    let response
    try {
      response = await fetch(e.request, {signal: AbortSignal.timeout(12000)})
      if (response.status < 500) return response
    } catch {}
    return await cache.match(e.request) || response || Response.error()
  })())
})
