import { redirect } from "next/navigation"
import Link from "next/link"
import { Clock, QrCode } from "lucide-react"
import { getAuthenticatedSession } from "@/lib/auth/session"
import { getGymSettings, getEntryMode } from "@/services/gym.service"
import { ModoIngresoSwitch } from "@/components/admin/modo-ingreso-switch"
import { getTodayAttendance } from "@/services/attendance.service"
import { getAllClients } from "@/services/clients.service"
import { PageHeader } from "@/components/layout/page-header"
import { Card } from "@/components/ui/card"
import dynamicImport from "next/dynamic"
const ManualCheckInModal = dynamicImport(() => import("@/components/admin/manual-checkin-modal").then(m => m.ManualCheckInModal))
import { formatDatetime } from "@/lib/dates"
import { AbrirTorniqueteButton } from "@/components/admin/abrir-torniquete-button"
import { getTodayTurnstileEvents, describirEventoTorniquete } from "@/services/turnstile.service"
import { GYM_ID } from "@/constants/plans"
import { ROUTES } from "@/constants/routes"

export const dynamic = "force-dynamic"

export default async function AdminAsistenciasPage() {
  const session = await getAuthenticatedSession()
  if (!session) redirect(ROUTES.LOGIN)

  if (session.profile?.role !== "admin") redirect(ROUTES.CLIENTE_DASHBOARD)

  const [attendance, clients, gym, eventos, modoIngreso] = await Promise.all([
    getTodayAttendance(GYM_ID),
    getAllClients(),
    getGymSettings(),
    getTodayTurnstileEvents(GYM_ID),
    getEntryMode(),
  ])

  const clientOptions = clients.map((c) => {
    const ct = c as typeof c & { profile?: { full_name?: string | null } | null }
    return { id: c.id, name: ct.profile?.full_name ?? "Sin nombre" }
  })

  const today = new Date().toLocaleDateString("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Bogota",
  })

  return (
    <div>
      {/* Header unificado estilo cliente */}
      <header className="flex items-start justify-between mb-6 px-6 pt-12">
        <div>
          <h1 className="text-3xl font-bebas font-bold mb-1 tracking-wide uppercase text-white">Ingresos</h1>
          <p className="text-zinc-500 text-sm capitalize">{today}</p>
        </div>
      </header>

      <div className="px-6 pb-24 space-y-4">
        <div>
          <p className="text-2xl font-bebas font-bold text-zinc-100 uppercase tracking-wide">
            {attendance.length} <span className="text-lg font-normal text-zinc-400 lowercase">ingresos hoy</span>
          </p>
        </div>

        <ModoIngresoSwitch modoInicial={modoIngreso} />

        {/* Acciones */}
        <div className="flex flex-wrap gap-2">
          <ManualCheckInModal clients={clientOptions} />
          <AbrirTorniqueteButton />
          <Link
            href="/torniquete"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-zinc-700 px-4 text-sm font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            <QrCode className="size-4" /> Pantalla del torniquete
          </Link>
        </div>

        {eventos.length > 0 && (
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-500">Torniquete hoy</h3>
            <Card className="p-0 overflow-hidden bg-zinc-950/40 border-white/5">
              {eventos.map((e, i) => (
                <div key={e.id} className={`flex items-center justify-between gap-3 px-4 py-2.5 ${i < eventos.length - 1 ? "border-b border-white/5" : ""}`}>
                  <div className="min-w-0">
                    <p className="text-sm text-zinc-200 truncate">{e.nombre}</p>
                    <p className="text-xs text-zinc-500">{formatDatetime(e.created_at)}</p>
                  </div>
                  <span className={`shrink-0 text-xs font-semibold ${e.opened ? "text-green-400" : "text-red-400"}`}>
                    {describirEventoTorniquete(e.result)}
                  </span>
                </div>
              ))}
            </Card>
          </div>
        )}

        {attendance.length === 0 ? (
          <Card className="text-center py-12 bg-zinc-950/40 border-white/5">
            <Clock className="size-8 text-zinc-600 mx-auto mb-3" />
            <p className="text-zinc-500 text-sm">Nadie ha ingresado hoy</p>
          </Card>
        ) : (
          <Card className="p-0 overflow-hidden bg-zinc-950/40 border-white/5">
            {attendance.map((a, i) => {
              const att = a as typeof a & { client?: { profile?: { full_name?: string | null } } }
              return (
                <div key={a.id} className={`flex items-center gap-3 px-4 py-3.5 ${i < attendance.length - 1 ? "border-b border-white/5" : ""}`}>
                  <div className="size-9 rounded-full bg-green-500/10 flex items-center justify-center">
                    <Clock className="size-4 text-green-400" />
                  </div>
                  <div>
                    <p className="font-bebas text-lg tracking-wide uppercase text-white">{att.client?.profile?.full_name ?? "Cliente"}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">{formatDatetime(a.checked_in_at)} · {a.session === "am" ? "Mañana" : "Tarde"} · {a.source === "client_self" ? "Autoregistro" : a.source === "admin_manual" ? "Manual" : a.source === "qr" ? "QR" : "Manual"}</p>
                  </div>
                </div>
              )
            })}
          </Card>
        )}
      </div>
    </div>
  )
}
