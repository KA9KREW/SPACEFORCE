/// <reference lib="webworker" />
import { CacheableResponsePlugin } from 'workbox-cacheable-response'
import { clientsClaim } from 'workbox-core'
import { ExpirationPlugin } from 'workbox-expiration'
import { cleanupOutdatedCaches, precacheAndRoute, type PrecacheEntry } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'
import { CacheFirst, NetworkFirst } from 'workbox-strategies'

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<PrecacheEntry | string>
}

const NAV_CACHE = 'spaceforce-navigations'

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()

const manifest = self.__WB_MANIFEST.filter((entry) => {
  const url = typeof entry === 'string' ? entry : entry.url
  return !url.endsWith('index.html') && !url.endsWith('sw.js')
})
precacheAndRoute(manifest)

function navigationCacheKey(request: Request): string {
  const url = new URL(request.url)
  url.search = ''
  url.hash = ''
  if (url.pathname.endsWith('/')) url.pathname += 'index.html'
  return url.href
}

function scopedIndexUrl(): string {
  return new URL('index.html', self.registration.scope).href
}

async function seedNavigationCache() {
  const cache = await caches.open(NAV_CACHE)
  try {
    const fresh = await fetch(scopedIndexUrl(), { cache: 'reload' })
    if (fresh.ok) await cache.put(scopedIndexUrl(), fresh.clone())
  } catch {
    const precached = await caches.match(scopedIndexUrl())
    if (precached) await cache.put(scopedIndexUrl(), precached)
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(seedNavigationCache())
})

const navigationStrategy = new NetworkFirst({
  cacheName: NAV_CACHE,
  networkTimeoutSeconds: 3,
  plugins: [
    new CacheableResponsePlugin({ statuses: [0, 200] }),
    {
      cacheKeyWillBeUsed: async ({ request }) => navigationCacheKey(request),
    },
  ],
})

registerRoute(({ request }) => request.mode === 'navigate', async (params) => {
  try {
    return await navigationStrategy.handle(params)
  } catch {
    const cached = (await caches.match(scopedIndexUrl())) ?? (await caches.match(navigationCacheKey(params.request)))
    if (cached) return cached
    throw new Error('Offline navigation is unavailable')
  }
})

registerRoute(
  /^https:\/\/fonts\.googleapis\.com\/.*/i,
  new CacheFirst({
    cacheName: 'google-fonts-stylesheets',
    plugins: [
      new ExpirationPlugin({ maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 365 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
)

registerRoute(
  /^https:\/\/fonts\.gstatic\.com\/.*/i,
  new CacheFirst({
    cacheName: 'google-fonts-webfonts',
    plugins: [
      new ExpirationPlugin({ maxEntries: 16, maxAgeSeconds: 60 * 60 * 24 * 365 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
)
