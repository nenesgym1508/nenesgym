"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { DoorOpen } from "lucide-react"
import { LoadingButton } from "@/components/ui/loading-button"
import { abrirTorniqueteAdminAction } from "@/actions/torniquete.actions"

/** Abre el torniquete una vez desde el panel (visitante, día de prueba, ayuda). */
export function AbrirTorniqueteButton({ ancho = false }: { ancho?: boolean }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null)

  async function abrir() {
    setPending(true)
    setAviso(null)
    const res = await abrirTorniqueteAdminAction()
    setPending(false)
    setAviso("error" in res ? { ok: false, texto: res.error } : { ok: true, texto: "Torniquete abierto." })
    router.refresh()
    setTimeout(() => setAviso(null), 4000)
  }

  return (
    <div className={ancho ? "w-full space-y-1.5" : "flex items-center gap-3"}>
      <LoadingButton
        pending={pending}
        pendingText="Abriendo…"
        onClick={abrir}
        className={
          ancho
            ? "flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-zinc-900/90 hover:bg-zinc-800/90 px-4 md:px-10 py-4 text-sm font-semibold text-zinc-100 transition-colors shadow-sm"
            : "inline-flex h-10 items-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 px-4 text-sm font-bold text-white"
        }
      >
        <DoorOpen className={ancho ? "size-5 text-red-500" : "size-4"} /> Abrir torniquete
      </LoadingButton>
      {aviso && (
        <p className={`text-xs ${ancho ? "text-center" : ""} ${aviso.ok ? "text-green-400" : "text-red-400"}`}>{aviso.texto}</p>
      )}
    </div>
  )
}
