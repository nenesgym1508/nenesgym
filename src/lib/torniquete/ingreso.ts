import "server-only"
import { createAdminClient } from "@/lib/supabase/admin"
import { DUPLICATE_SCAN_SECONDS, REENTRY_MIN_MINUTES } from "./config"
import { abrirTorniquete } from "./shelly"

/** Lo que ve el socio en su celular (y, resumido, la tablet). */
export type IngresoRespuesta = {
  ok: boolean
  codigo: string
  titulo: string
  mensaje: string
  nombre?: string
  /** Registro en turnstile_events (la tablet lo usa para no mostrarlo dos veces). */
  eventoId?: string
}

interface CheckInRpc {
  ok: boolean
  code?: string
  message?: string
  remaining_days?: number
}

const RE_INGRESO = new Set(["ALREADY_THIS_SESSION", "MAX_DAILY_EXCEEDED"])

/** Sin plan vigente: se le dice qué hacer, no solo que no puede entrar. */
const SIN_PLAN: Record<string, string> = {
  NO_MEMBERSHIP: "No tienes un plan activo.",
  EXPIRED: "Tu plan está vencido.",
  NO_DAYS: "Ya usaste todos los días de tu plan.",
  CANCELLED: "Tu plan fue cancelado.",
}
const QUE_HACER = "Activa uno desde la app en tu celular o habla con el encargado."

export function primerNombre(nombre: string | null | undefined) {
  return (nombre ?? "").trim().split(/\s+/)[0] || "Miembro"
}

/**
 * Decide si el socio entra: revisa su plan con la misma lógica del botón de
 * ingreso (check_in_client), registra la asistencia y le pide al Shelly que
 * abra. Deja todo en turnstile_events, que es lo que la tablet muestra.
 */
export async function procesarIngreso(clientId: string, fuente: "qr" | "pin" = "qr"): Promise<IngresoRespuesta> {
  const admin = createAdminClient()

  const { data: cliente, error: errCliente } = await admin
    .from("clients")
    .select("id, gym_id, profile:profiles(full_name)")
    .eq("id", clientId)
    .maybeSingle()

  if (errCliente) {
    console.error("[torniquete] clients:", errCliente)
    return { ok: false, codigo: "SERVER", titulo: "Error", mensaje: "No se pudo verificar tu plan. Intenta de nuevo." }
  }
  if (!cliente) {
    return { ok: false, codigo: "NOT_A_MEMBER", titulo: "No encontrado", mensaje: "Tu cuenta no está vinculada a un miembro del gimnasio." }
  }

  const perfil = cliente.profile as { full_name?: string | null } | null
  const nombre = primerNombre(perfil?.full_name)

  const registrar = async (result: string, opened: boolean) => {
    const { data } = await admin
      .from("turnstile_events")
      .insert({ gym_id: cliente.gym_id, client_id: cliente.id, source: fuente, result, opened })
      .select("id")
      .single()
    return data?.id
  }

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

  // Escaneó dos veces seguidas: no se repite la orden.
  if (segundosDesdeUltimo < DUPLICATE_SCAN_SECONDS) {
    return { ok: true, codigo: "DUPLICATE", titulo: `¡Adelante, ${nombre}!`, mensaje: "Ya puedes pasar.", nombre }
  }

  const { data, error } = await admin.rpc("check_in_client", { p_client_id: cliente.id, p_source: "qr" })
  if (error) {
    console.error("[torniquete] check_in_client:", error)
    return { ok: false, codigo: "SERVER", titulo: "Error", mensaje: "No se pudo verificar tu plan. Intenta de nuevo." }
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
    // Ya registró su ingreso hoy. Puede volver a entrar sin gastar otro, pero no
    // enseguida: evita que alguien escanee por otro que está detrás.
    const faltan = Math.ceil(REENTRY_MIN_MINUTES - segundosDesdeUltimo / 60)
    if (faltan > 0) {
      const eventoId = await registrar("REENTRY_TOO_SOON", false)
      return {
        eventoId,
        ok: false,
        codigo: "REENTRY_TOO_SOON",
        titulo: "Ya entraste hace un momento",
        mensaje: `Podrás volver a entrar en ${faltan} min. Si necesitas ayuda, habla con el encargado.`,
        nombre,
      }
    }
    codigo = "REENTRY"
    titulo = `¡Hola de nuevo, ${nombre}!`
    mensaje = "Tu ingreso de hoy ya estaba registrado."
  } else {
    const eventoId = await registrar(rpc.code ?? "REJECTED", false)
    return {
      eventoId,
      ok: false,
      codigo: rpc.code ?? "REJECTED",
      titulo: `${nombre}, no puedes entrar`,
      mensaje: rpc.code && SIN_PLAN[rpc.code]
        ? `${SIN_PLAN[rpc.code]} ${QUE_HACER}`
        : (rpc.message ?? "Habla con el encargado."),
      nombre,
    }
  }

  const abrir = await abrirTorniquete()
  if (!abrir.ok) {
    console.error("[torniquete] Shelly:", abrir.error)
    const eventoId = await registrar("DEVICE_ERROR", false)
    return {
      eventoId,
      ok: false,
      codigo: "DEVICE_ERROR",
      titulo: "El torniquete no respondió",
      mensaje: rpc.ok ? "Tu ingreso quedó registrado. Pide al encargado que te abra." : "Pide al encargado que te abra.",
      nombre,
    }
  }

  const eventoId = await registrar(codigo, true)
  return { ok: true, codigo, titulo, mensaje, nombre, eventoId }
}
