"use server"

import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { requireAdmin } from "@/lib/auth/require-admin"
import { authorizeKiosk, authorizeKioskAsAdmin } from "@/lib/torniquete/kiosk-auth"
import { torniqueteConfig } from "@/lib/torniquete/config"
import { createQrToken } from "@/lib/torniquete/qr-token"
import { abrirTorniquete } from "@/lib/torniquete/shelly"

/** El socio pide su QR de entrada (se renueva solo cada pocos segundos). */
export async function getQrEntradaAction(): Promise<
  { token: string; expiresAt: number } | { error: string }
> {
  const { qrSecret } = torniqueteConfig()
  if (!qrSecret) return { error: "El torniquete todavía no está configurado." }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Inicia sesión de nuevo." }

  const { data: cliente } = await supabase
    .from("clients")
    .select("id")
    .eq("profile_id", user.id)
    .maybeSingle()
  if (!cliente) return { error: "Tu cuenta no está vinculada a un socio del gimnasio." }

  return createQrToken(qrSecret, cliente.id)
}

/** Autoriza esta tablet como lector de la entrada (una sola vez). */
export async function activarKioscoAction(
  _prev: { error?: string; ok?: boolean } | null,
  formData: FormData
): Promise<{ error?: string; ok?: boolean }> {
  const code = String(formData.get("code") ?? "")
  if (!torniqueteConfig().kioskCode) {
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
