/* Offline shell and reminders. */
const CACHE = 'pani-v1'
const KEEP = 80

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
)

async function store(request, response) {
  const cache = await caches.open(CACHE)
  await cache.put(request, response)
  const keys = await cache.keys()
  await Promise.all(keys.slice(0, Math.max(0, keys.length - KEEP)).map((k) => cache.delete(k)))
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  // Pages: newest version when online, last saved one when not.
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res.ok) e.waitUntil(store('/', res.clone()))
          return res
        })
        .catch(async () => (await caches.match('/')) ?? Response.error()),
    )
    return
  }
  // Built files carry a hash in their name, so a saved copy is always right.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname === '/favicon.svg') {
    e.respondWith(
      caches.match(e.request).then(
        (hit) =>
          hit ??
          fetch(e.request).then((res) => {
            if (res.ok) e.waitUntil(store(e.request, res.clone()))
            return res
          }),
      ),
    )
  }
})

self.addEventListener('push', (e) => {
  let msg = {}
  try {
    msg = e.data?.json() ?? {}
  } catch {
    /* fall back to the default text */
  }
  e.waitUntil(
    self.registration.showNotification(msg.title || 'পানি', {
      body: msg.body || '',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge.png',
      tag: 'pani-reminder',
      renotify: true,
    }),
  )
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((tabs) => (tabs[0] ? tabs[0].focus() : self.clients.openWindow('/#today'))),
  )
})
