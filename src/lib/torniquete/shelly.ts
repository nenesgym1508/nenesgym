import "server-only"
import { torniqueteConfig } from "./config"

/**
 * Le pide a la nube de Shelly que encienda el relé del torniquete.
 *
 * El Shelly tiene "Apagado automático" en 1 s (configurado en su app), y además
 * se manda `toggle_after: 1`: si alguien quitara el apagado automático, el relé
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

  const v2 = await intentar(
    `${shellyServer}/v2/devices/api/set/switch?auth_key=${encodeURIComponent(shellyAuthKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: shellyDeviceId, channel: 0, on: true, toggle_after: 1 }),
    }
  )
  if (v2.ok) return { ok: true }

  const form = new URLSearchParams({
    id: shellyDeviceId,
    auth_key: shellyAuthKey,
    channel: "0",
    turn: "on",
    timer: "1",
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
