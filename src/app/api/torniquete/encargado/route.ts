import { NextResponse } from "next/server"
import { timingSafeEqual } from "node:crypto"
import { createAdminClient } from "@/lib/supabase/admin"
import { isKioskAuthorized } from "@/lib/torniquete/kiosk-auth"
import { torniqueteConfig } from "@/lib/torniquete/config"
import { abrirTorniquete } from "@/lib/torniquete/shelly"
import { GYM_ID } from "@/constants/plans"

export const dynamic = "force-dynamic"

const MAX_FALLIDOS = 5
const BLOQUEO_SEGUNDOS = 60

function iguales(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** El encargado abre desde la tablet con el código de la tablet. */
export async function POST(request: Request) {
  if (!(await isKioskAuthorized())) {
    return NextResponse.json({ ok: false, error: "KIOSK" }, { status: 401 })
  }
  const admin = createAdminClient()
  const desde = new Date(Date.now() - BLOQUEO_SEGUNDOS * 1000).toISOString()
  const { count } = await admin
    .from("turnstile_events")
    .select("id", { count: "exact", head: true })
    .eq("gym_id", GYM_ID)
    .eq("result", "BAD_CODE")
    .gte("created_at", desde)
  if ((count ?? 0) >= MAX_FALLIDOS) {
    return NextResponse.json({ ok: false, error: "LOCKED" })
  }

  let codigo = ""
  try {
    const body = (await request.json()) as { codigo?: unknown }
    codigo = typeof body.codigo === "string" ? body.codigo.trim() : ""
  } catch {
    // cuerpo inválido
  }
  const { kioskCode } = torniqueteConfig()
  if (!kioskCode || !iguales(codigo, kioskCode)) {
    await admin.from("turnstile_events").insert({ gym_id: GYM_ID, source: "admin", result: "BAD_CODE", opened: false })
    return NextResponse.json({ ok: false, error: "BAD_CODE" })
  }

  const abrir = await abrirTorniquete()
  const { data: ev } = await admin
    .from("turnstile_events")
    .insert({ gym_id: GYM_ID, source: "admin", result: abrir.ok ? "ENCARGADO" : "DEVICE_ERROR", opened: abrir.ok })
    .select("id")
    .single()
  return NextResponse.json({ ok: abrir.ok, error: abrir.ok ? undefined : "DEVICE_ERROR", eventoId: ev?.id })
}
