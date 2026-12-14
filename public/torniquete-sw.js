/*
 * Service worker SOLO de la tablet del torniquete (scope /torniquete).
 * Guarda la pantalla y sus archivos para que abra aunque se caiga el internet.
 * - La página: primero la red; si no hay, la última copia.
 * - /_next/static y el logo: de la copia (no cambian dentro de un despliegue).
 * - /api: nunca se guarda.
 */
const CACHE = "ng-torniquete-v1"
const PAGINA = "/torniquete"

async function guardarPaginaYArchivos() {
  const cache = await caches.open(CACHE)
  const res = await fetch(PAGINA, { cache: "no-store", credentials: "same-origin" })
  if (!res.ok || res.redirected) return
  const html = await res.clone().text()
  await cache.put(PAGINA, res)
  const urls = new Set(["/logo-v3.webp"])
  for (const m of html.matchAll(/["'(](\/_next\/static\/[^"'()\s\\]+)/g)) urls.add(m[1].replace(/&amp;/g, "&"))
  // Archivos de despliegues anteriores (?dpl=otro): ya no se usan.
  const dpl = [...urls].map((u) => new URL(u, self.location.origin).searchParams.get("dpl")).find(Boolean)
  if (dpl) {
    for (const req of await cache.keys()) {
      const otro = new URL(req.url).searchParams.get("dpl")
      if (otro && otro !== dpl) await cache.delete(req)
    }
  }
  await Promise.all(
    [...urls].map(async (u) => {
      if (await cache.match(u)) return
      try {
        const r = await fetch(u)
        if (r.ok) await cache.put(u, r)
      } catch {}
    })
  )
}

self.addEventListener("install", (event) => {
  event.waitUntil(guardarPaginaYArchivos().catch(() => {}).then(() => self.skipWaiting()))
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("ng-torniquete") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener("message", (event) => {
  if (event.data === "actualizar") event.waitUntil(guardarPaginaYArchivos().catch(() => {}))
})

self.addEventListener("fetch", (event) => {
  const req = event.request
  if (req.method !== "GET") return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (req.mode === "navigate" && (url.pathname === PAGINA || url.pathname === PAGINA + "/")) {
    event.respondWith(
      (async () => {
        try {
          const res = await fetch(req, { signal: AbortSignal.timeout(6000) })
          if (res.ok && !res.redirected) {
            const copia = res.clone()
            caches.open(CACHE).then((c) => c.put(PAGINA, copia))
          }
          return res
        } catch {
          const guardada = await caches.match(PAGINA)
          return guardada || Response.error()
        }
      })()
    )
    return
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname === "/logo-v3.webp") {
    event.respondWith(
      (async () => {
        const guardada = await caches.match(req)
        if (guardada) return guardada
        const res = await fetch(req)
        if (res.ok) {
          const copia = res.clone()
          caches.open(CACHE).then((c) => c.put(req, copia))
        }
        return res
      })()
    )
  }
})
