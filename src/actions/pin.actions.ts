"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { problemaConPin } from "@/lib/torniquete/pin"
import { ROUTES } from "@/constants/routes"

/** Intentos fallidos permitidos por hora (evita probar PIN de otros). */
const MAX_FALLIDOS_HORA = 5

/**
 * El socio cambia su PIN de entrada. Pasa por aquí (service_role) porque el
 * trigger de la migración 048 no deja cambiarlo desde la app directamente.
 */
export async function cambiarPinAction(pinNuevo: string): Promise<{ ok: true; pin: string } | { error: string }> {
  const pin = String(pinNuevo ?? "").trim()
  const problema = problemaConPin(pin)
  if (problema) return { error: problema }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Inicia sesión de nuevo." }

  const { data: cliente } = await supabase.from("clients").select("id, gym_id").eq("profile_id", user.id).maybeSingle()
  if (!cliente) return { error: "Tu cuenta no está vinculada a un miembro del gimnasio." }

  const admin = createAdminClient()
  const haceUnaHora = new Date(Date.now() - 3600_000).toISOString()
  const { count } = await admin
    .from("entry_pin_changes")
    .select("id", { count: "exact", head: true })
    .eq("client_id", cliente.id)
    .eq("ok", false)
    .gte("created_at", haceUnaHora)
  if ((count ?? 0) >= MAX_FALLIDOS_HORA) {
    return { error: "Hiciste muchos intentos. Espera una hora o habla con el encargado." }
  }

  const { error } = await admin.from("clients").update({ entry_pin: pin }).eq("id", cliente.id)
  if (error) {
    await admin.from("entry_pin_changes").insert({ client_id: cliente.id, ok: false })
    if (error.code === "23505") return { error: "Ese PIN no está disponible. Prueba con otro." }
    console.error("[pin] cambiar:", error)
    return { error: "No se pudo cambiar el PIN. Intenta de nuevo." }
  }

  await admin.from("entry_pin_changes").insert({ client_id: cliente.id, ok: true })
  revalidatePath(ROUTES.CLIENTE_DASHBOARD)
  return { ok: true, pin }
}
