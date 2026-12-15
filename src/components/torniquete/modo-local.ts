"use client"

import {
  decidirOffline,
  nuevoId,
  OFFLINE_VERSION,
  sha256Hex,
  type CopiaOffline,
  type DecisionOffline,
  type EntradaPendiente,
} from "@/lib/torniquete/offline-reglas"

/**
 * Modo sin internet de la tablet: guarda la última copia de los miembros, deja
 * entrar con PIN con esa copia, le abre al Shelly por el Wi-Fi del local y
 * guarda cada entrada para mandarla cuando vuelva la señal.
 */

const K_COPIA = "ng_torniquete_copia"
const K_PENDIENTES = "ng_torniquete_pendientes"
const MAX_PENDIENTES = 2000

function leer<T>(clave: string): T | null {
  try {
    const v = localStorage.getItem(clave)
    return v ? (JSON.parse(v) as T) : null
  } catch {
    return null
  }
}

function escribir(clave: string, valor: unknown) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor))
  } catch {
    // almacenamiento lleno o bloqueado: se sigue con lo que hay en memoria
  }
}

export function leerCopia(): CopiaOffline | null {
  const c = leer<CopiaOffline>(K_COPIA)
  return c && c.v === OFFLINE_VERSION && Array.isArray(c.miembros) ? c : null
}

export function leerPendientes(): EntradaPendiente[] {
  return leer<EntradaPendiente[]>(K_PENDIENTES) ?? []
}

function agregarPendiente(e: EntradaPendiente) {
  escribir(K_PENDIENTES, [...leerPendientes(), e].slice(-MAX_PENDIENTES))
}

/** Pide una copia nueva al servidor. false si no hay red o falló. */
export async function actualizarCopia(): Promise<boolean> {
  try {
    const res = await fetch("/api/torniquete/offline", { cache: "no-store", signal: AbortSignal.timeout(15_000) })
    if (!res.ok) return false
    const copia = (await res.json()) as CopiaOffline
    if (copia.v !== OFFLINE_VERSION) return false
    // Si la nube no supo la IP esta vez, se conserva la última conocida.
    if (!copia.shellyIp) copia.shellyIp = leerCopia()?.shellyIp ?? null
    escribir(K_COPIA, copia)
    return true
  } catch {
    return false
  }
}

/**
 * Manda al servidor lo que pasó sin internet. Devuelve cuántas quedan
 * pendientes (0 = todo al día).
 */
export async function sincronizar(): Promise<number> {
  const pendientes = leerPendientes()
  if (pendientes.length === 0) return 0
  try {
    const res = await fetch("/api/torniquete/sincronizar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entradas: pendientes.map(({ id, clientId, at, codigo, abrio }) => ({ id, clientId, at, codigo, abrio })),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    })
    if (!res.ok) return pendientes.length
    const { sincronizadas } = (await res.json()) as { sincronizadas?: string[] }
    const hechas = new Set(sincronizadas ?? [])
    // Lo que llegó mientras se sincronizaba también se conserva.
    const quedan = leerPendientes().filter((e) => !hechas.has(e.id))
    escribir(K_PENDIENTES, quedan)
    if (hechas.size > 0) await actualizarCopia()
    return quedan.length
  } catch {
    return pendientes.length
  }
}

/**
 * Orden directa al Shelly por la red del local (API local de Shelly Gen3).
 * La página es https y el Shelly http: Chrome lo permite con el permiso de
 * "dispositivos de la red local" (targetAddressSpace); Fully Kiosk Browser,
 * con "contenido mixto" activado. La respuesta no se puede leer (no-cors):
 * que la petición llegue es suficiente.
 */
export async function abrirPorRedLocal(ip: string | null | undefined, segundos = 3): Promise<boolean> {
  if (!ip) return false
  const s = Math.min(15, Math.max(1, Math.round(segundos)))
  const url = `http://${ip}/rpc/Switch.Set?id=0&on=true&toggle_after=${s}`
  for (const espacio of ["local", "private", null]) {
    try {
      const init: RequestInit & { targetAddressSpace?: string } = {
        mode: "no-cors",
        cache: "no-store",
        signal: AbortSignal.timeout(3000),
      }
      if (espacio) init.targetAddressSpace = espacio
      await fetch(url, init)
      return true
    } catch {
      // siguiente forma
    }
  }
  return false
}

export type ResultadoLocal = { ok: boolean; titulo: string; mensaje: string }

/** Entrada con PIN sin internet. */
export async function ingresoLocalConPin(pin: string): Promise<ResultadoLocal> {
  const copia = leerCopia()
  if (!copia) {
    return { ok: false, titulo: "Sin internet", mensaje: "Esta tablet aún no tiene la lista de miembros. Habla con el encargado." }
  }
  const haceUnMinuto = Date.now() - 60_000
  const fallidos = leerPendientes().filter((e) => e.codigo === "BAD_PIN" && Date.parse(e.at) > haceUnMinuto).length
  if (fallidos >= 5) {
    return { ok: false, titulo: "Demasiados intentos", mensaje: "Espera un minuto e intenta de nuevo, o habla con el encargado." }
  }
  const h = await sha256Hex(`${copia.sal}:${pin}`)
  const miembro = copia.miembros.find((m) => m.h === h)
  if (!miembro) {
    agregarPendiente({ id: nuevoId(), clientId: null, at: new Date().toISOString(), codigo: "BAD_PIN", abrio: false })
    return { ok: false, titulo: "PIN incorrecto", mensaje: "Puedes verlo en la app Nenes Gym de tu celular o hablar con el encargado." }
  }

  const d: DecisionOffline = decidirOffline(copia, miembro, leerPendientes())
  if (!d.abrir) {
    if (d.entrada) agregarPendiente(d.entrada)
    return { ok: d.ok, titulo: d.titulo, mensaje: d.mensaje }
  }

  if (!(await abrirPorRedLocal(copia.shellyIp, copia.apertura))) {
    if (d.entrada) {
      agregarPendiente({ ...d.entrada, codigo: "DEVICE_ERROR", abrio: false, registra: false, descuenta: false })
    }
    return { ok: false, titulo: "El torniquete no respondió", mensaje: "Pide al encargado que te abra." }
  }
  if (d.entrada) agregarPendiente(d.entrada)
  return { ok: true, titulo: d.titulo, mensaje: d.mensaje }
}

/** ¿Es el código del encargado? (contra la copia; sirve sin internet) */
export async function esCodigoEncargado(codigo: string): Promise<boolean | null> {
  const copia = leerCopia()
  if (!copia) return null
  return (await sha256Hex(`${copia.sal}:encargado:${codigo}`)) === copia.encargado
}

/** El encargado abre por la red del local. Queda registrado para sincronizar. */
export async function encargadoAbrePorRedLocal(): Promise<boolean> {
  const copia = leerCopia()
  const ok = await abrirPorRedLocal(copia?.shellyIp, copia?.apertura)
  if (ok) agregarPendiente({ id: nuevoId(), clientId: null, at: new Date().toISOString(), codigo: "ENCARGADO", abrio: true })
  return ok
}
