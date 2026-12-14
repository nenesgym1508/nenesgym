"use client"

import { useState } from "react"
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react"
import { cambiarCodigoTabletAction } from "@/actions/torniquete.actions"

/**
 * Código de la tablet: activa la pantalla del torniquete y es el que usa el
 * encargado en el botón "Encargado". El admin lo ve y lo cambia aquí.
 */
export function CodigoTablet({ codigoInicial }: { codigoInicial: string | null }) {
  const [codigo, setCodigo] = useState(codigoInicial)
  const [visible, setVisible] = useState(false)
  const [editando, setEditando] = useState(false)
  const [nuevo, setNuevo] = useState("")
  const [guardando, setGuardando] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    setGuardando(true)
    setMsg(null)
    const res = await cambiarCodigoTabletAction(nuevo)
    setGuardando(false)
    if ("error" in res) {
      setMsg({ ok: false, texto: res.error })
      return
    }
    setCodigo(nuevo)
    setVisible(true)
    setEditando(false)
    setNuevo("")
    setMsg({ ok: true, texto: "Código cambiado. La tablet pedirá el código nuevo (o ábrela desde aquí con tu cuenta)." })
  }

  return (
    <div className="rounded-xl border border-white/8 bg-zinc-900/60 px-4 py-3 space-y-3">
      <div className="flex items-center gap-3">
        <KeyRound className="size-5 text-zinc-400 shrink-0" />
        <div className="flex flex-col flex-1 min-w-0">
          <span className="text-sm font-medium text-zinc-200">Código de la tablet</span>
          <span className="text-xs text-zinc-500">Para activar la pantalla y para el botón &quot;Encargado&quot;</span>
        </div>
        <span className="font-mono text-lg tracking-[0.3em] text-white tabular-nums">
          {codigo ? (visible ? codigo : "••••••") : "—"}
        </span>
        {codigo && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Ocultar código" : "Ver código"}
            className="p-2 rounded-lg text-zinc-400 hover:bg-zinc-800"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
        {!editando && (
          <button
            type="button"
            onClick={() => { setEditando(true); setMsg(null) }}
            className="text-sm font-semibold text-red-500 hover:text-red-400"
          >
            Cambiar
          </button>
        )}
      </div>

      {editando && (
        <form onSubmit={guardar} className="flex items-center gap-2">
          <input
            value={nuevo}
            onChange={(e) => setNuevo(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="6 números"
            className="flex-1 min-w-0 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono tracking-[0.3em] text-white placeholder:tracking-normal placeholder:text-zinc-600 focus:outline-none focus:border-red-600"
          />
          <button
            type="submit"
            disabled={guardando || nuevo.length !== 6}
            className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {guardando && <Loader2 className="size-4 animate-spin" />} Guardar
          </button>
          <button type="button" onClick={() => { setEditando(false); setNuevo("") }} className="px-2 py-2 text-sm text-zinc-400">
            Cancelar
          </button>
        </form>
      )}

      {editando && (
        <p className="text-xs text-amber-400/90">
          Al cambiarlo, la tablet de la entrada se desactiva hasta que escribas el código nuevo en ella.
        </p>
      )}
      {msg && <p className={`text-xs ${msg.ok ? "text-green-400" : "text-red-400"}`}>{msg.texto}</p>}
    </div>
  )
}
