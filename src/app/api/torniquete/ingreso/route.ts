import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { isKioskAuthorized } from "@/lib/torniquete/kiosk-auth"
import { torniqueteConfig, DUPLICATE_SCAN_SECONDS, REENTRY_MIN_MINUTES } from "@/lib/torniquete/config"
import { verifyQrToken } from "@/lib/torniquete/qr-token"
import { abrirTorniquete } from "@/lib/torniquete/shelly"

export const dynamic = "force-dynamic"

/** Lo que la tablet muestra en pantalla. */
export type IngresoRespuesta = {
  ok: boolean
  codigo: string
  titulo: string
  mensaje: string
  nombre?: string
}

interface CheckInRpc {
  ok: boolean
  code?: string
  message?: string
  remaining_days?: number
}

const RE_INGRESO = new Set(["ALREADY_THIS_SESSION", "MAX_DAILY_EXCEEDED"])

function responder(body: IngresoRespuesta, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

function primerNombre(nombre: string | null | undefined) {
  return (nombre ?? "").trim().split(/\s+/)[0] || "Socio"
}

/**
 * La tablet de la entrada manda aquí el QR que leyó. El servidor valida la
 * firma, revisa el plan con la misma lógica del botón de ingreso
 * (check_in_client) y, si todo está bien, le pide al Shelly que abra.
 */
export async function POST(request: Request) {
  if (!(await isKioskAuthorized())) {
    return responder({ ok: false, codigo: "KIOSK", titulo: "Tablet no autorizada", mensaje: "Vuelve a activar esta tablet." }, 401)
  }

  const { qrSecret } = torniqueteConfig()
  if (!qrSecret) {
    return responder({ ok: false, codigo: "CONFIG", titulo: "Falta configuración", mensaje: "Avísale al administrador." }, 503)
  }

  let token = ""
  try {
    const body = (await request.json()) as { token?: unknown }
    token = typeof body.token === "string" ? body.token.slice(0, 300) : ""
  } catch {
    // cuerpo inválido: se trata como QR ilegible
  }

  const qr = verifyQrToken(qrSecret, token)
  if (!qr.ok) {
    return responder({
      ok: false,
      codigo: qr.reason === "EXPIRED" ? "QR_EXPIRED" : "BAD_QR",
      titulo: qr.reason === "EXPIRED" ? "Código vencido" : "Código no válido",
      mensaje: qr.reason === "EXPIRED"
        ? "Abre de nuevo tu código en la app y vuelve a intentar."
        : "Muestra el código de entrada de la app Nenes Gym.",
    })
  }

  const admin = createAdminClient()

  const { data: cliente, error: errCliente } = await admin
    .from("clients")
    .select("id, gym_id, profile:profiles(full_name)")
    .eq("id", qr.clientId)
    .maybeSingle()

  if (errCliente) {
    console.error("[torniquete] clients:", errCliente)
    return responder({ ok: false, codigo: "SERVER", titulo: "Error", mensaje: "No se pudo verificar tu plan. Intenta de nuevo." }, 500)
  }
  if (!cliente) {
    return responder({ ok: false, codigo: "NOT_A_MEMBER", titulo: "No encontrado", mensaje: "Este código no pertenece a ningún socio." })
  }

  const perfil = cliente.profile as { full_name?: string | null } | null
  const nombre = primerNombre(perfil?.full_name)

  const registrar = (result: string, opened: boolean) =>
    admin.from("turnstile_events").insert({
      gym_id: cliente.gym_id,
      client_id: cliente.id,
      source: "qr",
      result,
      opened,
    })

  // Último momento en que el torniquete le abrió a este socio.
  const { data: ultimo } = await admin
    .from("turnstile_events")
    .select("created_at")
    .eq("client_id", cliente.id)
    .eq("opened", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()
  const segundosDesdeUltimo = ultimo ? (Date.now() - new Date(ultimo.created_at).getTime()) / 1000 : Infinity

  // La cámara leyó el mismo QR otra vez justo después de abrir: no repetir.
  if (segundosDesdeUltimo < DUPLICATE_SCAN_SECONDS) {
    return responder({ ok: true, codigo: "DUPLICATE", titulo: `¡Adelante, ${nombre}!`, mensaje: "Ya puedes pasar.", nombre })
  }

  const { data, error } = await admin.rpc("check_in_client", { p_client_id: cliente.id, p_source: "qr" })
  if (error) {
    console.error("[torniquete] check_in_client:", error)
    return responder({ ok: false, codigo: "SERVER", titulo: "Error", mensaje: "No se pudo verificar tu plan. Intenta de nuevo." }, 500)
  }
  const rpc = data as unknown as CheckInRpc

  let codigo: string
  let titulo: string
  let mensaje: string

  if (rpc.ok) {
    codigo = "OK"
    titulo = `¡Bienvenido, ${nombre}!`
    mensaje = typeof rpc.remaining_days === "number"
      ? `Te quedan ${rpc.remaining_days} ${rpc.remaining_days === 1 ? "día" : "días"} en tu plan.`
      : "Buen entrenamiento 💪"
  } else if (rpc.code && RE_INGRESO.has(rpc.code)) {
    // Ya registró su ingreso hoy (por el torniquete o desde la app). Puede volver
    // a entrar sin gastar otro, pero no enseguida (anti "pásame el celular").
    const faltan = Math.ceil(REENTRY_MIN_MINUTES - segundosDesdeUltimo / 60)
    if (faltan > 0) {
      await registrar("REENTRY_TOO_SOON", false)
      return responder({
        ok: false,
        codigo: "REENTRY_TOO_SOON",
        titulo: "Ya entraste hace un momento",
        mensaje: `Podrás volver a entrar en ${faltan} min. Si necesitas ayuda, avisa en recepción.`,
        nombre,
      })
    }
    codigo = "REENTRY"
    titulo = `¡Hola de nuevo, ${nombre}!`
    mensaje = "Tu ingreso de hoy ya estaba registrado."
  } else {
    await registrar(rpc.code ?? "REJECTED", false)
    return responder({
      ok: false,
      codigo: rpc.code ?? "REJECTED",
      titulo: `${nombre}, no puedes entrar`,
      mensaje: rpc.message ?? "Acércate a recepción.",
      nombre,
    })
  }

  const abrir = await abrirTorniquete()
  if (!abrir.ok) {
    console.error("[torniquete] Shelly:", abrir.error)
    await registrar("DEVICE_ERROR", false)
    return responder({
      ok: false,
      codigo: "DEVICE_ERROR",
      titulo: "El torniquete no respondió",
      mensaje: rpc.ok
        ? "Tu ingreso quedó registrado. Pide en recepción que te abran."
        : "Pide en recepción que te abran.",
      nombre,
    })
  }

  await registrar(codigo, true)
  return responder({ ok: true, codigo, titulo, mensaje, nombre })
}
