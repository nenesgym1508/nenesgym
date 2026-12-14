"use client"

import { useState } from "react"
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react"
import { cambiarPinAction } from "@/actions/pin.actions"
import { problemaConPin } from "@/lib/torniquete/pin"

/**
 * PIN de entrada del socio (migración 048): para entrar por la tablet sin
 * celular. Va oculto por defecto para que nadie lo vea por encima del hombro.
 */
export function PinEntradaCard({ pinInicial }: { pinInicial: string | null }) {
  const [pin, setPin] = useState(pinInicial)
  const [visible, setVisible] = useState(false)
  const [editando, setEditando] = useState(false)
  const [nuevo, setNuevo] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  async function guardar() {
    const problema = problemaConPin(nuevo)
    if (problema) {
      setError(problema)
      return
    }
    setGuardando(true)
    setError(null)
    const res = await cambiarPinAction(nuevo)
    setGuardando(false)
    if ("error" in res) {
      setError(res.error)
      return
    }
    setPin(res.pin)
    setVisible(true)
    setEditando(false)
    setNuevo("")
    setAviso("¡Listo! Tu PIN cambió.")
    setTimeout(() => setAviso(null), 4000)
  }

  if (!pin) return null

  return (
    <div className="rounded-2xl border border-zinc-700 bg-gradient-to-b from-zinc-800/60 to-zinc-950/90 px-4 py-3.5">
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-600/15">
          <KeyRound className="size-5 text-red-500" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] uppercase tracking-widest text-zinc-500">Tu PIN de entrada</p>
          <p className="font-mono text-2xl font-bold tracking-[0.3em] text-white">
            {visible ? pin : "••••••"}
          </p>
        </div>
        <button
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Ocultar PIN" : "Ver PIN"}
          className="p-2 rounded-lg text-zinc-400 hover:text-white"
        >
          {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
        {!editando && (
          <button
            onClick={() => { setEditando(true); setError(null) }}
            className="rounded-lg border border-zinc-600 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            Cambiar
          </button>
        )}
      </div>

      {editando && (
        <div className="mt-3 space-y-2">
          <div className="flex gap-2">
            <input
              value={nuevo}
              onChange={(e) => setNuevo(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="off"
              placeholder="Nuevo PIN (6 números)"
              className="flex-1 min-w-0 h-11 rounded-xl border border-zinc-700 bg-zinc-900 px-3 font-mono text-lg tracking-widest text-white placeholder:text-sm placeholder:tracking-normal placeholder:font-sans placeholder:text-zinc-600 focus:outline-none focus:border-red-600"
            />
            <button
              onClick={guardar}
              disabled={guardando || nuevo.length !== 6}
              aria-busy={guardando}
              className="h-11 rounded-xl bg-red-600 px-4 text-sm font-bold text-white disabled:opacity-50 inline-flex items-center gap-1"
            >
              {guardando && <Loader2 className="size-4 animate-spin" />} Guardar
            </button>
          </div>
          <button
            onClick={() => { setEditando(false); setNuevo(""); setError(null) }}
            className="text-xs text-zinc-500"
          >
            Cancelar
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      {aviso && <p className="mt-2 text-xs text-green-400">{aviso}</p>}
      {!editando && (
        <p className="mt-2 text-[11px] text-zinc-500">
          ¿Sin celular? Escríbelo en la tablet de la entrada para entrar.
        </p>
      )}
    </div>
  )
}
