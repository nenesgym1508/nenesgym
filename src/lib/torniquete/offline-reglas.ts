/**
 * Reglas de entrada SIN internet, para la tablet.
 *
 * Es un espejo de check_in_client (SQL) + procesarIngreso (servidor), pero
 * sobre la última copia de los miembros que guardó la tablet. Cuando vuelve la
 * señal, el servidor vuelve a aplicar la regla real con la hora de cada
 * entrada (check_in_client_at): la copia solo decide si abre en el momento.
 *
 * Sin "server-only": lo usa el navegador.
 */

export const OFFLINE_VERSION = 1

export type MiembroOffline = {
  /** sha256(sal + ":" + pin) en hex. */
  h: string
  id: string
  /** Primer nombre. */
  n: string
  /** Último plan no cancelado (null: no tiene). */
  m: { total: number; usados: number; fin: string; gracia: number } | null
  /** Turnos ya registrados el día `hoy` de la copia. */
  a: ("am" | "pm")[]
  /** Última vez que el torniquete le abrió (ms) en las últimas 24 h. */
  u: number | null
}

export type CopiaOffline = {
  v: number
  generadoEn: string
  /** Fecha del gym (YYYY-MM-DD) en que se hizo la copia. */
  hoy: string
  tz: string
  sal: string
  /** sha256(sal + ":encargado:" + código de la tablet). */
  encargado: string
  shellyIp: string | null
  /** Segundos que queda libre el torniquete. */
  apertura?: number
  horario: string | null
  miembros: MiembroOffline[]
}

/** Entrada que pasó sin internet y falta mandar al servidor. */
export type EntradaPendiente = {
  id: string
  clientId: string | null
  /** ISO, hora de la tablet. */
  at: string
  codigo: string
  abrio: boolean
  /** Solo para las reglas locales mientras no se sincroniza. */
  fecha?: string
  sesion?: "am" | "pm"
  registra?: boolean
  descuenta?: boolean
}

export type DecisionOffline = {
  abrir: boolean
  ok: boolean
  codigo: string
  titulo: string
  mensaje: string
  /** null: no se guarda (escaneo repetido). */
  entrada: EntradaPendiente | null
}

const DUPLICADO_MS = 15_000
const REINGRESO_MIN = 10
const QUE_HACER = "Activa uno desde la app en tu celular o habla con el encargado."

export function fechaYSesion(ahora: Date, tz: string): { fecha: string; sesion: "am" | "pm" } {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(ahora)
  const p = (t: string) => partes.find((x) => x.type === t)?.value ?? ""
  return { fecha: `${p("year")}-${p("month")}-${p("day")}`, sesion: Number(p("hour")) < 14 ? "am" : "pm" }
}

function sumarDias(fecha: string, dias: number) {
  const d = new Date(`${fecha}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

export function nuevoId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

/** Decide si abre a este miembro con la copia y lo que ya pasó sin internet. */
export function decidirOffline(
  copia: CopiaOffline,
  miembro: MiembroOffline,
  pendientes: EntradaPendiente[],
  ahora = new Date()
): DecisionOffline {
  const { fecha, sesion } = fechaYSesion(ahora, copia.tz)
  const mias = pendientes.filter((e) => e.clientId === miembro.id)

  const turnos = new Set<string>(copia.hoy === fecha ? miembro.a : [])
  for (const e of mias) if (e.registra && e.fecha === fecha && e.sesion) turnos.add(e.sesion)
  const descontados = mias.filter((e) => e.descuenta).length

  let ultimaApertura = miembro.u ?? 0
  for (const e of mias) if (e.abrio) ultimaApertura = Math.max(ultimaApertura, Date.parse(e.at))
  const msDesdeUltima = ultimaApertura ? ahora.getTime() - ultimaApertura : Infinity

  const nombre = miembro.n || "Miembro"
  const base = { id: nuevoId(), clientId: miembro.id, at: ahora.toISOString(), fecha, sesion }

  if (msDesdeUltima < DUPLICADO_MS) {
    return { abrir: false, ok: true, codigo: "DUPLICATE", titulo: `¡Adelante, ${nombre}!`, mensaje: "Ya puedes pasar.", entrada: null }
  }

  const rechazo = (codigo: string, texto: string): DecisionOffline => ({
    abrir: false,
    ok: false,
    codigo,
    titulo: `${nombre}, no puedes entrar`,
    mensaje: `${texto} ${QUE_HACER}`,
    entrada: { ...base, codigo, abrio: false },
  })

  const reingreso = (): DecisionOffline => {
    const faltan = Math.ceil(REINGRESO_MIN - msDesdeUltima / 60_000)
    if (faltan > 0) {
      return {
        abrir: false,
        ok: false,
        codigo: "REENTRY_TOO_SOON",
        titulo: "Ya entraste hace un momento",
        mensaje: `Podrás volver a entrar en ${faltan} min. Si necesitas ayuda, habla con el encargado.`,
        entrada: { ...base, codigo: "REENTRY_TOO_SOON", abrio: false },
      }
    }
    return {
      abrir: true,
      ok: true,
      codigo: "REENTRY",
      titulo: `¡Hola de nuevo, ${nombre}!`,
      mensaje: "Tu ingreso de hoy ya estaba registrado.",
      entrada: { ...base, codigo: "REENTRY", abrio: true },
    }
  }

  if (turnos.size >= 2) return reingreso()

  const plan = miembro.m
  if (!plan) return rechazo("NO_MEMBERSHIP", "No tienes un plan activo.")

  const usados = plan.usados + descontados
  const estado =
    usados >= plan.total ? "exhausted"
    : fecha <= plan.fin ? "active"
    : fecha <= sumarDias(plan.fin, plan.gracia) ? "grace"
    : "expired"

  if (estado === "exhausted" && turnos.size === 0) return rechazo("NO_DAYS", "Ya usaste todos los días de tu plan.")
  if (estado === "expired") return rechazo("EXPIRED", "Tu plan está vencido.")
  if (turnos.has(sesion)) return reingreso()

  const descuenta = turnos.size === 0
  const quedan = Math.max(0, plan.total - usados - (descuenta ? 1 : 0))
  return {
    abrir: true,
    ok: true,
    codigo: "OK",
    titulo: `¡Bienvenido, ${nombre}!`,
    mensaje: `Te quedan ${quedan} ${quedan === 1 ? "día" : "días"} en tu plan.`,
    entrada: { ...base, codigo: "OK", abrio: true, registra: true, descuenta },
  }
}

export async function sha256Hex(texto: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("")
}
