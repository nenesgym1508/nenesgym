import { NextResponse } from "next/server"
import { createHash, randomBytes } from "node:crypto"
import { createAdminClient } from "@/lib/supabase/admin"
import { isKioskAuthorized } from "@/lib/torniquete/kiosk-auth"
import { getKioskCode } from "@/lib/torniquete/kiosk-code"
import { ipLocalDelShelly } from "@/lib/torniquete/shelly"
import { primerNombre } from "@/lib/torniquete/ingreso"
import { fechaYSesion, OFFLINE_VERSION, type CopiaOffline, type MiembroOffline } from "@/lib/torniquete/offline-reglas"
import { getEntryMode } from "@/services/gym.service"
import { GYM_ID } from "@/constants/plans"

export const dynamic = "force-dynamic"

const sinCache = { "Cache-Control": "no-store" }

function sha256(texto: string) {
  return createHash("sha256").update(texto).digest("hex")
}

/**
 * Copia de los miembros para que la tablet siga dejando entrar con PIN si se
 * cae el internet. Los PIN van con hash y sal nueva en cada copia.
 */
export async function GET() {
  if (!(await isKioskAuthorized())) {
    return NextResponse.json({ error: "KIOSK" }, { status: 401, headers: sinCache })
  }
  if ((await getEntryMode()) !== "qr") {
    return NextResponse.json({ error: "MANUAL_MODE" }, { status: 409, headers: sinCache })
  }
  const kioskCode = await getKioskCode()
  if (!kioskCode) return NextResponse.json({ error: "CONFIG" }, { status: 503, headers: sinCache })

  const admin = createAdminClient()
  const { data: gym } = await admin.from("gyms").select("timezone, horario, shelly_local_ip, apertura_segundos").eq("id", GYM_ID).single()
  const tz = gym?.timezone || "America/Bogota"
  const { fecha: hoy } = fechaYSesion(new Date(), tz)
  const hace60 = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10)
  const hace24h = new Date(Date.now() - 86_400_000).toISOString()

  const [clientes, planes, asistencias, aperturas, ipNube] = await Promise.all([
    admin.from("clients").select("id, entry_pin, profile:profiles(full_name)").eq("gym_id", GYM_ID).not("entry_pin", "is", null).limit(5000),
    admin
      .from("memberships")
      .select("client_id, total_days, used_days, end_date, grace_days")
      .eq("gym_id", GYM_ID)
      .neq("status", "cancelled")
      .gte("end_date", hace60)
      .order("end_date", { ascending: false })
      .limit(5000),
    admin.from("attendance").select("client_id, session").eq("gym_id", GYM_ID).eq("check_in_date", hoy).limit(5000),
    admin.from("turnstile_events").select("client_id, created_at").eq("gym_id", GYM_ID).eq("opened", true).gte("created_at", hace24h).not("client_id", "is", null).limit(5000),
    gym?.shelly_local_ip ? Promise.resolve(null) : ipLocalDelShelly(),
  ])

  if (clientes.error || planes.error || asistencias.error || aperturas.error) {
    console.error("[torniquete] copia offline:", clientes.error ?? planes.error ?? asistencias.error ?? aperturas.error)
    return NextResponse.json({ error: "SERVER" }, { status: 500, headers: sinCache })
  }

  const plan = new Map<string, MiembroOffline["m"]>()
  for (const p of planes.data ?? []) {
    if (plan.has(p.client_id)) continue // viene ordenado: el primero es el más reciente
    plan.set(p.client_id, { total: p.total_days, usados: p.used_days, fin: p.end_date, gracia: p.grace_days ?? 0 })
  }
  const turnos = new Map<string, ("am" | "pm")[]>()
  for (const a of asistencias.data ?? []) {
    if (a.session !== "am" && a.session !== "pm") continue
    turnos.set(a.client_id, [...(turnos.get(a.client_id) ?? []), a.session])
  }
  const ultima = new Map<string, number>()
  for (const e of aperturas.data ?? []) {
    if (!e.client_id) continue
    ultima.set(e.client_id, Math.max(ultima.get(e.client_id) ?? 0, Date.parse(e.created_at)))
  }

  const sal = randomBytes(16).toString("hex")
  const miembros: MiembroOffline[] = (clientes.data ?? []).map((c) => {
    const perfil = c.profile as { full_name?: string | null } | null
    return {
      h: sha256(`${sal}:${c.entry_pin}`),
      id: c.id,
      n: primerNombre(perfil?.full_name),
      m: plan.get(c.id) ?? null,
      a: turnos.get(c.id) ?? [],
      u: ultima.get(c.id) ?? null,
    }
  })

  const copia: CopiaOffline = {
    v: OFFLINE_VERSION,
    generadoEn: new Date().toISOString(),
    hoy,
    tz,
    sal,
    encargado: sha256(`${sal}:encargado:${kioskCode}`),
    shellyIp: gym?.shelly_local_ip ?? ipNube,
    horario: gym?.horario ?? null,
    apertura: gym?.apertura_segundos ?? 3,
    miembros,
  }
  return NextResponse.json(copia, { headers: sinCache })
}
