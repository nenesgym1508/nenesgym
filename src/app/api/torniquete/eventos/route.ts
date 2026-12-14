import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { isKioskAuthorized } from "@/lib/torniquete/kiosk-auth"
import { primerNombre } from "@/lib/torniquete/ingreso"
import { GYM_ID } from "@/constants/plans"

export const dynamic = "force-dynamic"

/** La tablet pregunta cada 1,5 s; con 15 s de ventana no se pierde nada. */
const VENTANA_MS = 15_000

/**
 * Lo que pasó en el torniquete en los últimos segundos, para que la tablet
 * muestre "¡Bienvenido, Juan!" o el motivo del rechazo. Solo primer nombre.
 * La ventana la pone el servidor (su reloj); la tablet descarta repetidos.
 */
export async function GET() {
  if (!(await isKioskAuthorized())) {
    return NextResponse.json({ error: "KIOSK" }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }

  const desde = new Date(Date.now() - VENTANA_MS)

  const { data, error } = await createAdminClient()
    .from("turnstile_events")
    .select("id, result, opened, created_at, source, client:clients(profile:profiles(full_name))")
    .eq("gym_id", GYM_ID)
    // Lo sincronizado de un corte de internet y los códigos de encargado
    // equivocados no se anuncian en la pantalla.
    .eq("offline", false)
    .neq("result", "BAD_CODE")
    .gt("created_at", desde.toISOString())
    .order("created_at", { ascending: true })
    .limit(20)

  if (error) {
    console.error("[torniquete] eventos:", error)
    return NextResponse.json({ eventos: [] }, { headers: { "Cache-Control": "no-store" } })
  }

  const eventos = (data ?? []).map((e) => {
    const c = e.client as { profile?: { full_name?: string | null } | null } | null
    return {
      id: e.id,
      result: e.result,
      opened: e.opened,
      created_at: e.created_at,
      nombre: e.source === "admin" ? null : primerNombre(c?.profile?.full_name),
    }
  })
  return NextResponse.json({ eventos }, { headers: { "Cache-Control": "no-store" } })
}
