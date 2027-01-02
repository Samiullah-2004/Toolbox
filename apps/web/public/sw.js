// Toolbox service worker. It makes the site installable as an app and lets pages that were opened
// before work again without internet (the on-device tools then still work offline).
//
// Rules, chosen so nobody is ever stuck on an old version:
// - Pages: always ask the network first; use the saved copy only when offline.
// - /_next/static files have the version in their name and never change: saved copy first.
// - Engine files (/ffmpeg, /ort, /codecs, /wasm), icons and the hero stills (/stage): saved copy first,
//   refreshed in the background.
// - Never touched: other websites (the Toolbox server, Hugging Face), share links (/s/...),
//   anything that is not a plain GET, and partial (Range) requests for audio and video.

const VERSION = "toolbox-v3"
const PAGES = `${VERSION}-pages`
const STATIC = `${VERSION}-static`

self.addEventListener("install", (event) => {
  // the home page, so the app always has something to open offline
  event.waitUntil(
    caches
      .open(PAGES)
      .then((cache) => cache.add(new Request("/", { cache: "reload" })))
      .catch(() => {})
      .then(() => self.skipWaiting())
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      // only our own old copies: the speech and cut-out models people downloaded are kept in other caches
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("toolbox-") && !key.startsWith(VERSION)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  )
})

const isEngineFile = (path) =>
  path.startsWith("/ffmpeg/") ||
  path.startsWith("/ort/") ||
  path.startsWith("/codecs/") ||
  path.startsWith("/wasm/") ||
  path.startsWith("/icons/") ||
  path.startsWith("/stage/")

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET" || request.headers.has("range")) return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith("/s/") || url.pathname === "/sw.js") return

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request))
    return
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request))
    return
  }
  if (isEngineFile(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request, event))
  }
  // everything else (data for page changes, the manifest, ...) goes to the network as normal
})

async function networkFirstPage(request) {
  const cache = await caches.open(PAGES)
  try {
    const response = await fetch(request)
    if (response.ok && response.type === "basic") cache.put(request, response.clone()).catch(() => {})
    return response
  } catch (error) {
    const saved = (await cache.match(request, { ignoreSearch: true })) || (await cache.match("/"))
    if (saved) return saved
    throw error
  }
}

// Every Web Worker starts from the same small script and learns which worker it is from the part of its
// address after "#". A saved response remembers the address it was first fetched with, "#" part included,
// and the browser gives that address to the worker: "Merge PDF" would then start the PDF viewer's worker
// and wait forever. A response built here has no address, so the worker keeps the one it was asked for.
function forWorker(request, response) {
  if (request.destination !== "worker" || !response.ok) return response
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: response.headers })
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC)
  const saved = await cache.match(request)
  if (saved) return forWorker(request, saved)
  const response = await fetch(request)
  if (response.ok && response.type === "basic") cache.put(request, response.clone()).catch(() => {})
  return forWorker(request, response)
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(STATIC)
  const saved = await cache.match(request)
  const fresh = fetch(request).then((response) => {
    if (response.ok && response.type === "basic") cache.put(request, response.clone()).catch(() => {})
    return response
  })
  if (saved) {
    event.waitUntil(fresh.catch(() => {}))
    return saved
  }
  return fresh
}
