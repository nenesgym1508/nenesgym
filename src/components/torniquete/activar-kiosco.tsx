"use client"

import { useActionState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { KeyRound } from "lucide-react"
import { activarKioscoAction } from "@/actions/torniquete.actions"

export function ActivarKiosco() {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(activarKioscoAction, null)

  // La cookie ya quedó puesta: se vuelve a pedir la página y aparece el lector.
  useEffect(() => {
    if (state?.ok) router.refresh()
  }, [state, router])

  return (
    <main className="min-h-full flex items-center justify-center p-6 bg-zinc-950">
      <form action={formAction} className="w-full max-w-sm space-y-5 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-red-600/15 border border-red-600/30">
          <KeyRound className="size-7 text-red-500" />
        </div>
        <div>
          <h1 className="font-bebas text-4xl tracking-wide uppercase text-white">Activar torniquete</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Escribe el código del kiosco para usar esta tablet como lector de la entrada. Solo se hace una vez.
          </p>
        </div>
        <input
          name="code"
          type="password"
          inputMode="text"
          autoComplete="off"
          required
          placeholder="Código del kiosco"
          className="w-full h-12 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-center text-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-600"
        />
        {state?.error && <p className="text-sm text-red-400">{state.error}</p>}
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="w-full h-12 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 font-bold text-white"
        >
          {pending ? "Activando…" : "Activar"}
        </button>
      </form>
    </main>
  )
}
