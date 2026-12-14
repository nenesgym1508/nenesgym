"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Hand, QrCode, Loader2 } from "lucide-react"
import { cambiarModoIngresoAction } from "@/actions/torniquete.actions"

type Modo = "manual" | "qr"

const OPCIONES: { modo: Modo; titulo: string; detalle: string; Icon: typeof Hand }[] = [
  { modo: "manual", titulo: "Manual", detalle: "El miembro registra su ingreso con el botón de la app", Icon: Hand },
  { modo: "qr", titulo: "QR (torniquete)", detalle: "El miembro escanea el código de la tablet y se abre el torniquete", Icon: QrCode },
]

/** Interruptor del admin: cómo entran los socios. */
export function ModoIngresoSwitch({ modoInicial }: { modoInicial: Modo }) {
  const router = useRouter()
  const [modo, setModo] = useState<Modo>(modoInicial)
  const [pendiente, setPendiente] = useState<Modo | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function cambiar(nuevo: Modo) {
    if (nuevo === modo || pendiente) return
    setPendiente(nuevo)
    setError(null)
    const res = await cambiarModoIngresoAction(nuevo)
    setPendiente(null)
    if ("error" in res) {
      setError(res.error)
      return
    }
    setModo(nuevo)
    router.refresh()
  }

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Modo de ingreso de los miembros</h3>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Modo de ingreso">
        {OPCIONES.map(({ modo: m, titulo, detalle, Icon }) => {
          const activo = modo === m
          return (
            <button
              key={m}
              role="radio"
              aria-checked={activo}
              disabled={!!pendiente}
              onClick={() => cambiar(m)}
              className={`flex flex-col items-start gap-1 rounded-xl border px-3 py-3 text-left transition-colors ${
                activo ? "border-red-600 bg-red-600/10" : "border-white/10 bg-zinc-900/60 hover:bg-zinc-800/60"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-bold text-white">
                {pendiente === m ? <Loader2 className="size-4 animate-spin" /> : <Icon className={`size-4 ${activo ? "text-red-500" : "text-zinc-400"}`} />}
                {titulo}
                {activo && <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase">Activo</span>}
              </span>
              <span className="text-xs text-zinc-400 leading-snug">{detalle}</span>
            </button>
          )
        })}
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  )
}
