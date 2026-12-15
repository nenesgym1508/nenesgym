import "server-only"
import { torniqueteConfig } from "./config"
import { createAdminClient } from "@/lib/supabase/admin"
import { GYM_ID } from "@/constants/plans"

/** Segundos que queda libre el torniquete (Admin → Más). 3 si no se puede leer. */
export async function segundosDeApertura(): Promise<number> {
  const { data } = await createAdminClient().from("gyms").select("apertura_segundos").eq("id", GYM_ID).maybeSingle()
  const s = Number(data?.apertura_segundos)
  return Number.isFinite(s) && s >= 1 && s <= 15 ? s : 3
}

/**
 * Le pide a la nube de Shelly que encienda el relé del torniquete.
 *
 * El Shelly tiene "Apagado automático" en 1 s (configurado en su app), y además
 * se manda `toggle_after` con los segundos del admin: el relé se suelta solo y
 * igual se suelta solo y el torniquete no se queda abierto.
 *
 * Se usa la API v2 de Cloud Control; si responde con error se intenta la
 * API clásica (/device/relay/control), que aceptan todas las generaciones.
 */
export async function abrirTorniquete(): Promise<{ ok: true } | { ok: false; error: string }> {
  const { shellyServer, shellyAuthKey, shellyDeviceId } = torniqueteConfig()
  if (!shellyServer || !shellyAuthKey || !shellyDeviceId) {
    return { ok: false, error: "Falta configurar el Shelly (SHELLY_CLOUD_SERVER, SHELLY_AUTH_KEY, SHELLY_DEVICE_ID)." }
  }

  const segundos = await segundosDeApertura()

  const v2 = await intentar(
    `${shellyServer}/v2/devices/api/set/switch?auth_key=${encodeURIComponent(shellyAuthKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: shellyDeviceId, channel: 0, on: true, toggle_after: segundos }),
    }
  )
  if (v2.ok) return { ok: true }

  const form = new URLSearchParams({
    id: shellyDeviceId,
    auth_key: shellyAuthKey,
    channel: "0",
    turn: "on",
    timer: String(segundos),
  })
  const v1 = await intentar(`${shellyServer}/device/relay/control`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  })
  if (v1.ok) return { ok: true }

  return { ok: false, error: `Shelly no respondió bien (v2: ${v2.detalle}; v1: ${v1.detalle}).` }
}

async function intentar(url: string, init: RequestInit): Promise<{ ok: boolean; detalle: string }> {
  try {
    const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(6000) })
    const text = await res.text()
    if (!res.ok) return { ok: false, detalle: `HTTP ${res.status}` }
    // La API clásica responde 200 con {"isok": false} cuando falla.
    try {
      const json = JSON.parse(text) as { isok?: boolean }
      if (json && json.isok === false) return { ok: false, detalle: "isok=false" }
    } catch {
      // v2 puede responder sin cuerpo JSON: con 2xx basta.
    }
    return { ok: true, detalle: `HTTP ${res.status}` }
  } catch (e) {
    return { ok: false, detalle: e instanceof Error ? e.name : "error de red" }
  }
}

/**
 * IP del Shelly dentro de la red del gym, según su nube. La tablet la guarda
 * para abrirle directo por el Wi-Fi del local si se cae el internet.
 * Devuelve null si la nube no responde o no la informa.
 */
export async function ipLocalDelShelly(): Promise<string | null> {
  const { shellyServer, shellyAuthKey, shellyDeviceId } = torniqueteConfig()
  if (!shellyServer || !shellyAuthKey || !shellyDeviceId) return null

  const v2 = await leerJson(
    `${shellyServer}/v2/devices/api/get?auth_key=${encodeURIComponent(shellyAuthKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [shellyDeviceId], select: ["status"] }),
    }
  )
  const ip2 = buscarIp(v2)
  if (ip2) return ip2

  const v1 = await leerJson(`${shellyServer}/device/status`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ id: shellyDeviceId, auth_key: shellyAuthKey }).toString(),
  })
  return buscarIp(v1)
}

async function leerJson(url: string, init: RequestInit): Promise<unknown> {
  try {
    const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(4000) })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

const IP_PRIVADA = /^(10\.\d{1,3}|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d{1,3}\.\d{1,3}$/

/** Busca "sta_ip" (Gen2/Gen3) o wifi_sta.ip (Gen1) en cualquier nivel. */
function buscarIp(nodo: unknown, profundidad = 0): string | null {
  if (!nodo || typeof nodo !== "object" || profundidad > 8) return null
  const obj = nodo as Record<string, unknown>
  for (const clave of ["sta_ip", "ip"]) {
    const v = obj[clave]
    if (typeof v === "string" && IP_PRIVADA.test(v)) return v
  }
  for (const v of Object.values(obj)) {
    const ip = buscarIp(v, profundidad + 1)
    if (ip) return ip
  }
  return null
}

/** IP privada válida para guardar a mano (IP fija). */
export function esIpLocal(ip: string) {
  return IP_PRIVADA.test(ip.trim())
}
