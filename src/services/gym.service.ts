import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { GYM_ID } from "@/constants/plans"
import { unstable_cache } from "next/cache"


export function getGymSettings() {
  return unstable_cache(
    async () => {
      const supabase = createAdminClient()
      const { data } = await supabase
        .from("gyms")
        .select("id, name, grace_days, currency, timezone, checkin_token, nequi_number, nequi_titular, daviplata_number, daviplata_titular, entry_mode, horario, shelly_local_ip, apertura_segundos")
        .eq("id", GYM_ID)
        .single()
      return data as (typeof data & {
        nequi_number: string | null
        nequi_titular: string | null
        daviplata_number: string | null
        daviplata_titular: string | null
      }) | null
    },
    ["gym-settings"],
    { revalidate: 3600, tags: ["gym"] }
  )()
}

export type EntryMode = "manual" | "qr"

/**
 * Cómo entran los socios (migración 047): 'manual' = botón «Registrar ingreso»
 * de la app; 'qr' = torniquete. Sin caché: es lo que decide si se abre o no,
 * y el admin espera ver el cambio de inmediato.
 */
export async function getEntryMode(): Promise<EntryMode> {
  const { data } = await createAdminClient().from("gyms").select("entry_mode").eq("id", GYM_ID).maybeSingle()
  return data?.entry_mode === "qr" ? "qr" : "manual"
}

export async function getAdminPlans() {
  const supabase = await createClient()
  const { data } = await supabase
    .from("plans")
    .select("*")
    .eq("gym_id", GYM_ID)
    .order("price_cents", { ascending: true })
  return data ?? []
}

