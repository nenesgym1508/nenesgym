import "server-only"
import { unstable_cache } from "next/cache"
import { createAdminClient } from "@/lib/supabase/admin"
import { GYM_ID } from "@/constants/plans"
import { torniqueteConfig } from "./config"

export const KIOSK_CODE_TAG = "kiosk-code"

const leerDeLaBase = unstable_cache(
  async (): Promise<string | null> => {
    const { data, error } = await createAdminClient()
      .from("gym_kiosk")
      .select("code")
      .eq("gym_id", GYM_ID)
      .maybeSingle()
    if (error) {
      console.error("[torniquete] gym_kiosk:", error)
      return null
    }
    return data?.code ?? null
  },
  ["torniquete-kiosk-code"],
  { tags: [KIOSK_CODE_TAG], revalidate: 300 }
)

/**
 * Código de la tablet: el que puso el admin en Más (tabla gym_kiosk) o, si
 * nunca lo cambió, TORNIQUETE_KIOSK_CODE de Vercel.
 */
export async function getKioskCode(): Promise<string | undefined> {
  return (await leerDeLaBase()) ?? torniqueteConfig().kioskCode
}
