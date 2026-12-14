"use server"

import { revalidatePath, updateTag } from "next/cache"
import { GYM_ID } from "@/constants/plans"
import { ROUTES } from "@/constants/routes"

import { createAdminClient } from "@/lib/supabase/admin"
import { requireAdmin } from "@/lib/auth/require-admin"
import { authorizeKiosk, authorizeKioskAsAdmin } from "@/lib/torniquete/kiosk-auth"
import { getKioskCode, KIOSK_CODE_TAG } from "@/lib/torniquete/kiosk-code"
import { abrirTorniquete } from "@/lib/torniquete/shelly"

/** Autoriza esta tablet como lector de la entrada (una sola vez). */
export async function activarKioscoAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
): Promise<{ error?: string; ok?: boolean }> {
  const code = String(formData.get("code") ?? "")
  if (!(await getKioskCode())) {
    return { error: "Falta configurar TORNIQUETE_KIOSK_CODE en el servidor." }
  }
  const ok = await authorizeKiosk(code)
  return ok ? { ok: true } : { error: "Código incorrecto." }
}

/** Con la sesión del admin abierta, la tablet se activa sin escribir el código. */
export async function activarKioscoComoAdminAction(): Promise<{ error?: string; ok?: boolean }> {
  const guard = await requireAdmin()
  if ("error" in guard) return { error: guard.error ?? "Sin permisos" }
  const ok = await authorizeKioskAsAdmin()
  return ok ? { ok: true } : { error: "Falta configurar TORNIQUETE_KIOSK_CODE en el servidor." }
}

/** Botón del admin: abre el torniquete una vez (visitante, día de prueba…). */
export async function abrirTorniqueteAdminAction(): Promise<{ ok: true } | { error: string }> {
  const guard = await requireAdmin()
  if ("error" in guard) return { error: guard.error ?? "Sin permisos" }

  const res = await abrirTorniquete()
  await createAdminClient().from("turnstile_events").insert({
    gym_id: guard.gymId,
    client_id: null,
    source: "admin",
    result: res.ok ? "ADMIN_OPEN" : "DEVICE_ERROR",
    opened: res.ok,
  })

  if (!res.ok) {
    console.error("[torniquete] admin:", res.error)
    return { error: "El torniquete no respondió. Revisa que el Shelly tenga Wi-Fi." }
  }
  return { ok: true }
}

/** Cambia cómo entran los socios: con el botón de la app o por el torniquete. */
export async function cambiarModoIngresoAction(modo: "manual" | "qr"): Promise<{ ok: true } | { error: string }> {
  const guard = await requireAdmin()
  if ("error" in guard) return { error: guard.error ?? "Sin permisos" }
  if (modo !== "manual" && modo !== "qr") return { error: "Modo no válido." }

  const { error } = await createAdminClient().from("gyms").update({ entry_mode: modo }).eq("id", GYM_ID)
  if (error) {
    console.error("[torniquete] modo:", error)
    return { error: "No se pudo cambiar el modo de ingreso." }
  }
  updateTag("gym")
  revalidatePath(ROUTES.ADMIN_ASISTENCIAS)
  revalidatePath(ROUTES.ADMIN_MAS)
  revalidatePath(ROUTES.ADMIN_DASHBOARD)
  revalidatePath(ROUTES.CLIENTE_DASHBOARD)
  revalidatePath(ROUTES.CLIENTE_ASISTENCIA)
  return { ok: true }
}

/** Código de la tablet del torniquete (solo el admin lo ve y lo cambia). */
export async function cambiarCodigoTabletAction(codigo: string): Promise<{ ok: true } | { error: string }> {
  const guard = await requireAdmin()
  if ("error" in guard) return { error: guard.error ?? "Sin permisos" }
  const limpio = String(codigo ?? "").trim()
  if (!/^\d{6}$/.test(limpio)) return { error: "El código debe tener 6 números." }
  if (/^(\d)\1{5}$/.test(limpio) || "0123456789".includes(limpio) || "9876543210".includes(limpio)) {
    return { error: "Usa un código menos obvio (nada de 111111 o 123456)." }
  }

  const { error } = await createAdminClient()
    .from("gym_kiosk")
    .upsert({ gym_id: GYM_ID, code: limpio, updated_at: new Date().toISOString() })
  if (error) {
    console.error("[torniquete] código tablet:", error)
    return { error: "No se pudo cambiar el código." }
  }
  updateTag(KIOSK_CODE_TAG)
  revalidatePath(ROUTES.ADMIN_MAS)
  return { ok: true }
}
