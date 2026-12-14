import Link from "next/link"
import { ScanLine } from "lucide-react"

/** Botón grande para ir al lector y escanear el QR de la tablet de la entrada. */
export function BotonEscanearEntrada() {
  return (
    <Link
      href="/cliente/entrar"
      className="flex w-full items-center justify-center gap-3 rounded-2xl bg-red-600 hover:bg-red-700 px-4 py-5 text-white shadow-lg shadow-red-600/20 transition-colors"
    >
      <ScanLine className="size-7" />
      <span className="text-left">
        <span className="block font-bebas text-2xl tracking-wide uppercase leading-none">Escanear para entrar</span>
        <span className="block text-xs text-red-100 mt-1">Apunta al código de la tablet del torniquete</span>
      </span>
    </Link>
  )
}
