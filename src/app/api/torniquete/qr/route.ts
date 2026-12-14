import { NextResponse } from "next/server"
import { isKioskAuthorized } from "@/lib/torniquete/kiosk-auth"
import { torniqueteConfig } from "@/lib/torniquete/config"
import { createKioskToken } from "@/lib/torniquete/qr-token"
import { getEntryMode } from "@/services/gym.service"
import { createAdminClient } from "@/lib/supabase/admin"
import { GYM_ID } from "@/constants/plans"

export const dynamic = "force-dynamic"

/**
 * QR que muestra la tablet. Lleva una URL de la app, así funciona tanto con el
 * lector de la app como con la cámara normal del celular.
 */
export async function GET(request: Request) {
  if (!(await isKioskAuthorized())) {
    return NextResponse.json({ error: "KIOSK" }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }
  if ((await getEntryMode()) !== "qr") {
    return NextResponse.json({ error: "MANUAL_MODE" }, { status: 409, headers: { "Cache-Control": "no-store" } })
  }
  const { qrSecret } = torniqueteConfig()
  if (!qrSecret) {
    return NextResponse.json({ error: "CONFIG" }, { status: 503, headers: { "Cache-Control": "no-store" } })
  }
  const { token, expiresAt } = createKioskToken(qrSecret)
  const url = `${new URL(request.url).origin}/cliente/entrar?t=${encodeURIComponent(token)}`
  // El horario viaja con el QR: la tablet lo pide cada minuto, así un cambio
  // del admin aparece solo.
  const { data: gym } = await createAdminClient().from("gyms").select("horario").eq("id", GYM_ID).maybeSingle()
  return NextResponse.json({ url, expiresAt, horario: gym?.horario ?? null }, { headers: { "Cache-Control": "no-store" } })
}
