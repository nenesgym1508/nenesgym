import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { isKioskAuthorized } from "@/lib/torniquete/kiosk-auth"
import { GYM_ID } from "@/constants/plans"

export const dynamic = "force-dynamic"

const MAX_ENTRADAS = 500
const CODIGO = /^[A-Z_]{2,30}$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Entrada = { id: string; clientId: string | null; at: string; codigo: string; abrio: boolean }

function valida(e: unknown): e is Entrada {
  if (!e || typeof e !== "object") return false
  const x = e as Record<string, unknown>
  return (
    typeof x.id === "string" && x.id.length >= 8 && x.id.length <= 64 &&
    (x.clientId === null || (typeof x.clientId === "string" && UUID.test(x.clientId))) &&
    typeof x.at === "string" && !Number.isNaN(Date.parse(x.at)) &&
    typeof x.codigo === "string" && CODIGO.test(x.codigo) &&
    typeof x.abrio === "boolean"
  )
}

/**
 * La tablet manda lo que pasó mientras no había internet. Cada entrada se
 * guarda una sola vez (offline_id) y, si abrió, se registra la asistencia con
 * la hora real (check_in_client_at): el servidor aplica la regla de verdad.
 */
export async function POST(request: Request) {
  if (!(await isKioskAuthorized())) {
    return NextResponse.json({ error: "KIOSK" }, { status: 401 })
  }
  let entradas: unknown[] = []
  try {
    const body = (await request.json()) as { entradas?: unknown }
    if (Array.isArray(body.entradas)) entradas = body.entradas.slice(0, MAX_ENTRADAS)
  } catch {
    return NextResponse.json({ error: "BODY" }, { status: 400 })
  }

  const admin = createAdminClient()
  const listas = entradas.filter(valida).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  const hechos: string[] = []

  for (const e of listas) {
    const at = new Date(Math.min(Date.parse(e.at), Date.now())).toISOString()
    const encargado = e.codigo === "ENCARGADO"
    const { data: ev, error } = await admin
      .from("turnstile_events")
      .insert({
        gym_id: GYM_ID,
        client_id: encargado ? null : e.clientId,
        source: encargado ? "admin" : "pin",
        result: e.codigo,
        opened: e.abrio,
        created_at: at,
        offline: true,
        offline_id: e.id,
      })
      .select("id")
      .single()

    if (error) {
      // 23505: ya se había sincronizado (reintento). 23503: el miembro ya no existe.
      if (error.code === "23505" || error.code === "23503") hechos.push(e.id)
      else console.error("[torniquete] sincronizar:", error)
      continue
    }
    hechos.push(e.id)

    if (e.abrio && e.clientId && !encargado) {
      const { data, error: errRpc } = await admin.rpc("check_in_client_at", {
        p_client_id: e.clientId,
        p_source: "qr",
        p_at: at,
      })
      const rpc = data as { ok?: boolean; code?: string } | null
      const sync = errRpc ? "ERROR" : rpc?.ok ? "OK" : (rpc?.code ?? "REJECTED")
      if (errRpc) console.error("[torniquete] check_in_client_at:", errRpc)
      await admin.from("turnstile_events").update({ sync_result: sync }).eq("id", ev.id)
    }
  }

  return NextResponse.json({ ok: true, sincronizadas: hechos }, { headers: { "Cache-Control": "no-store" } })
}
