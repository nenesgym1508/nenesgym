import { createClient } from "@/lib/supabase/server"

/** Lo que pasó hoy en el torniquete: quién entró y a quién no se le abrió. */
export async function getTodayTurnstileEvents(gymId: string) {
  const supabase = await createClient()
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Bogota" })
  const desde = new Date(`${today}T00:00:00-05:00`).toISOString()

  const { data, error } = await supabase
    .from("turnstile_events")
    .select("id, result, opened, created_at, source, client:clients(profile:profiles(full_name))")
    .eq("gym_id", gymId)
    .gte("created_at", desde)
    .order("created_at", { ascending: false })
    .limit(30)

  // Sin la migración 046 la tabla no existe: el panel sigue funcionando sin la sección.
  if (error || !data) return []

  return data.map((e) => {
    const c = e.client as { profile?: { full_name?: string | null } | null } | null
    return {
      id: e.id,
      result: e.result,
      opened: e.opened,
      created_at: e.created_at,
      nombre: e.source === "admin" ? "Abierto desde el panel" : (c?.profile?.full_name ?? "Código no válido"),
    }
  })
}

const TEXTOS: Record<string, string> = {
  OK: "Entró",
  REENTRY: "Re-ingreso",
  ADMIN_OPEN: "Abierto",
  EXPIRED: "Plan vencido",
  NO_DAYS: "Sin días",
  NO_MEMBERSHIP: "Sin plan",
  CANCELLED: "Plan cancelado",
  REENTRY_TOO_SOON: "Re-ingreso muy pronto",
  DEVICE_ERROR: "Torniquete sin respuesta",
  NOT_A_MEMBER: "No es miembro",
}

export function describirEventoTorniquete(result: string) {
  return TEXTOS[result] ?? result
}
