import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { torniqueteConfig } from "@/lib/torniquete/config"
import { extraerToken, verifyKioskToken } from "@/lib/torniquete/qr-token"
import { procesarIngreso, type IngresoRespuesta } from "@/lib/torniquete/ingreso"
import { getEntryMode } from "@/services/gym.service"

export const dynamic = "force-dynamic"

function responder(body: IngresoRespuesta, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

/**
 * El socio escaneó con su celular el QR de la tablet. El QR solo prueba que
 * está frente al torniquete; el plan que se revisa es el de SU sesión.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return responder({ ok: false, codigo: "UNAUTHENTICATED", titulo: "Inicia sesión", mensaje: "Entra a la app Nenes Gym y vuelve a escanear." }, 401)
  }

  if ((await getEntryMode()) !== "qr") {
    return responder({ ok: false, codigo: "MANUAL_MODE", titulo: "Ingreso por QR desactivado", mensaje: "Por ahora registra tu ingreso con el botón de la app." })
  }

  const { qrSecret } = torniqueteConfig()
  if (!qrSecret) {
    return responder({ ok: false, codigo: "CONFIG", titulo: "Falta configuración", mensaje: "Avísale al administrador." }, 503)
  }

  let token = ""
  try {
    const body = (await request.json()) as { token?: unknown }
    token = typeof body.token === "string" ? extraerToken(body.token.slice(0, 600)) : ""
  } catch {
    // cuerpo inválido: se trata como QR ilegible
  }

  const qr = verifyKioskToken(qrSecret, token)
  if (!qr.ok) {
    return responder({
      ok: false,
      codigo: qr.reason === "EXPIRED" ? "QR_EXPIRED" : "BAD_QR",
      titulo: qr.reason === "EXPIRED" ? "Código vencido" : "Código no válido",
      mensaje: qr.reason === "EXPIRED"
        ? "Escanea otra vez el código que está en la tablet de la entrada."
        : "Escanea el código que aparece en la tablet de la entrada.",
    })
  }

  const { data: cliente } = await supabase
    .from("clients")
    .select("id")
    .eq("profile_id", user.id)
    .maybeSingle()
  if (!cliente) {
    return responder({ ok: false, codigo: "NOT_A_MEMBER", titulo: "Sin cuenta de miembro", mensaje: "Tu usuario no está vinculado a un miembro del gimnasio. Habla con el encargado." })
  }

  return responder(await procesarIngreso(cliente.id))
}
