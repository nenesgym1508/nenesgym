import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { isKioskAuthorized } from "@/lib/torniquete/kiosk-auth"
import { procesarIngreso, type IngresoRespuesta } from "@/lib/torniquete/ingreso"
import { getEntryMode } from "@/services/gym.service"
import { GYM_ID } from "@/constants/plans"

export const dynamic = "force-dynamic"

/** Errores de PIN seguidos en la tablet antes de bloquear el teclado. */
const MAX_FALLIDOS = 5
const BLOQUEO_SEGUNDOS = 60

function responder(body: IngresoRespuesta, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

/**
 * Entrada sin celular: el socio escribe su PIN en la tablet. El PIN dice quién
 * es; de ahí en adelante es igual que el QR (plan, asistencia, torniquete).
 */
export async function POST(request: Request) {
  if (!(await isKioskAuthorized())) {
    return responder({ ok: false, codigo: "KIOSK", titulo: "Tablet no autorizada", mensaje: "Vuelve a activar esta tablet." }, 401)
  }
  if ((await getEntryMode()) !== "qr") {
    return responder({ ok: false, codigo: "MANUAL_MODE", titulo: "Ingreso con PIN desactivado", mensaje: "Por ahora registra tu ingreso con el botón de la app." })
  }

  const admin = createAdminClient()

  // Muchos PIN equivocados seguidos: se bloquea el teclado un minuto.
  const desde = new Date(Date.now() - BLOQUEO_SEGUNDOS * 1000).toISOString()
  const { count } = await admin
    .from("turnstile_events")
    .select("id", { count: "exact", head: true })
    .eq("gym_id", GYM_ID)
    .eq("result", "BAD_PIN")
    .gte("created_at", desde)
  if ((count ?? 0) >= MAX_FALLIDOS) {
    return responder({ ok: false, codigo: "PIN_LOCKED", titulo: "Demasiados intentos", mensaje: "Espera un minuto e intenta de nuevo, o habla con el encargado." })
  }

  let pin = ""
  try {
    const body = (await request.json()) as { pin?: unknown }
    pin = typeof body.pin === "string" ? body.pin.trim() : ""
  } catch {
    // cuerpo inválido
  }

  const { data: cliente } = /^\d{6}$/.test(pin)
    ? await admin.from("clients").select("id").eq("gym_id", GYM_ID).eq("entry_pin", pin).maybeSingle()
    : { data: null }

  if (!cliente) {
    const { data: ev } = await admin
      .from("turnstile_events")
      .insert({ gym_id: GYM_ID, client_id: null, source: "pin", result: "BAD_PIN", opened: false })
      .select("id")
      .single()
    return responder({
      ok: false,
      codigo: "BAD_PIN",
      titulo: "PIN incorrecto",
      mensaje: "Puedes verlo en la app Nenes Gym de tu celular o hablar con el encargado.",
      eventoId: ev?.id,
    })
  }

  return responder(await procesarIngreso(cliente.id, "pin"))
}
