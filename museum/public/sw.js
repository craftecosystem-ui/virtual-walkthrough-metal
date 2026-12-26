const VERSION = 'v1'
const STATIC = `metal-static-${VERSION}`
const TILES = `metal-tiles-${VERSION}`
const API = `metal-api-${VERSION}`
const PAGES = `metal-pages-${VERSION}`
const KEEP = [STATIC, TILES, API, PAGES]
const MAX_TILES = 2500
const MAX_API = 200
const MAX_STATIC = 400

const REVALIDATE_MS = 6 * 60 * 60 * 1000

const IMMUTABLE_PREFIXES = ['/_next/static/', '/fonts/', '/videos/']
const SWR_PREFIXES = ['/artworks/', '/models/', '/textures/', '/decor/', '/brand/', '/audio/']

/** The works, the rooms and their skins are sent on to another address, and they are large. They are left to the browser, whose own store keeps them by their names:
    WebKit closes a worker that has lived for a while, and with it dies every download it was passing on; and in Firefox one that was sent on was seen never to finish. */
const SENT_ON = /^\/(pieces|rooms|skins)\//
const WORLD_IMAGE = /^\/world\/[\w.-]+\.webp$/
const NEVER_API = ['/api/admin', '/api/auth', '/api/me', '/api/live', '/api/errors', '/api/analytics']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((c) => Promise.allSettled(['/gallery', '/guide', '/manifest.webmanifest', '/favicon.svg'].map((u) => c.add(new Request(u, { credentials: 'same-origin' })))))
      .catch(() => undefined),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(names.filter((n) => n.startsWith('metal-') && !KEEP.includes(n)).map((n) => caches.delete(n)))
      await trim(STATIC, MAX_STATIC).catch(() => undefined)
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING' || (event.data && event.data.type === 'SKIP_WAITING')) self.skipWaiting()
})

function cacheable(res) {
  if (!res || res.status !== 200 || res.type === 'opaque' || res.type === 'error') return false
  const cc = (res.headers.get('cache-control') || '').toLowerCase()
  return !cc.includes('no-store') && !cc.includes('private')
}

async function trim(cacheName, max) {
  const c = await caches.open(cacheName)
  const keys = await c.keys()
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i])
}

async function cacheFirst(req, cacheName, max) {
  const c = await caches.open(cacheName)
  const hit = await c.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (cacheable(res)) {
    c.put(req, res.clone()).then(() => (max ? trim(cacheName, max) : undefined)).catch(() => undefined)
  }
  return res
}

async function staleWhileRevalidate(event, req, cacheName, max) {
  const c = await caches.open(cacheName)
  const hit = await c.match(req)
  const refresh = () =>
    fetch(req).then((res) => {
      if (cacheable(res)) event.waitUntil(c.put(req, res.clone()).then(() => (max ? trim(cacheName, max) : undefined)).catch(() => undefined))
      return res
    })
  if (!hit) return refresh()
  const date = Date.parse(hit.headers.get('date') || '')
  if (!Number.isFinite(date) || Date.now() - date > REVALIDATE_MS) event.waitUntil(refresh().catch(() => undefined))
  return hit
}

async function networkFirst(req, cacheName, max, fallbackUrl) {
  const c = await caches.open(cacheName)
  try {
    const res = await fetch(req)
    if (cacheable(res)) c.put(req, res.clone()).then(() => (max ? trim(cacheName, max) : undefined)).catch(() => undefined)
    return res
  } catch (err) {
    const hit = (await c.match(req, { ignoreSearch: req.mode === 'navigate' })) || (fallbackUrl ? await c.match(fallbackUrl) : undefined)
    if (hit) return hit
    throw err
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || req.headers.has('range')) return
  // a download that was lost once, asked for again (src/metal/engine/again.ts)
  if (req.cache === 'reload' && req.mode !== 'navigate') return
  const url = new URL(req.url)
  const sameOrigin = url.origin === self.location.origin
  const isFont = req.destination === 'font' || /^https:\/\/fonts\.(gstatic|googleapis)\.com$/.test(url.origin)

  if (sameOrigin && SENT_ON.test(url.pathname)) return
  // Sutradhar is another program under this address: neither kept nor answered from here
  if (sameOrigin && (url.pathname === '/sutradhar' || url.pathname.startsWith('/sutradhar/'))) return
  if (sameOrigin && url.pathname.startsWith('/api/')) {
    if (NEVER_API.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) return
    event.respondWith(networkFirst(req, API, MAX_API))
    return
  }
  if (sameOrigin && url.pathname.startsWith('/deepzoom/')) {
    event.respondWith(cacheFirst(req, TILES, MAX_TILES))
    return
  }
  if ((sameOrigin && IMMUTABLE_PREFIXES.some((p) => url.pathname.startsWith(p))) || isFont) {
    event.respondWith(cacheFirst(req, STATIC, MAX_STATIC))
    return
  }
  if (sameOrigin && (WORLD_IMAGE.test(url.pathname) || SWR_PREFIXES.some((p) => url.pathname.startsWith(p)))) {
    event.respondWith(staleWhileRevalidate(event, req, STATIC, MAX_STATIC))
    return
  }
  if (sameOrigin && req.mode === 'navigate' && !url.pathname.startsWith('/admin')) {
    event.respondWith(networkFirst(req, PAGES, 40, '/gallery'))
  }
})
