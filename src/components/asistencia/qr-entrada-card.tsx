"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import QRCode from "qrcode"
import { QrCode, RefreshCw } from "lucide-react"
import { Card } from "@/components/ui/card"
import { getQrEntradaAction } from "@/actions/torniquete.actions"

/** Se pide uno nuevo bastante antes de que venza (vencen a los 45 s). */
const RENOVAR_MS = 20_000

/**
 * Código QR para pasar por el torniquete. Cambia solo cada 20 s, así que una
 * captura de pantalla deja de servir enseguida.
 */
export function QrEntradaCard() {
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [restante, setRestante] = useState(0)
  const venceRef = useRef(0)

  const cargar = useCallback(async () => {
    const res = await getQrEntradaAction().catch(() => ({ error: "Sin conexión. Revisa tu internet." }))
    if ("error" in res) {
      setError(res.error)
      return
    }
    setError(null)
    venceRef.current = res.expiresAt
    const s = await QRCode.toString(res.token, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 2,
      color: { dark: "#000000", light: "#ffffff" },
    })
    setSvg(s)
  }, [])

  useEffect(() => {
    const primero = setTimeout(cargar, 0)
    const renovar = setInterval(cargar, RENOVAR_MS)
    const reloj = setInterval(() => {
      setRestante(Math.max(0, Math.ceil((venceRef.current - Date.now()) / 1000)))
    }, 1000)
    // Al volver a la app (estaba en segundo plano), pedir uno fresco de una vez.
    const alVolver = () => { if (document.visibilityState === "visible") cargar() }
    document.addEventListener("visibilitychange", alVolver)
    return () => {
      clearTimeout(primero)
      clearInterval(renovar)
      clearInterval(reloj)
      document.removeEventListener("visibilitychange", alVolver)
    }
  }, [cargar])

  return (
    <Card className="p-5 border-zinc-700 bg-gradient-to-b from-zinc-700/40 via-zinc-900/50 to-zinc-950/90">
      <div className="flex items-center gap-2 mb-4">
        <QrCode className="size-5 text-red-500" />
        <h3 className="font-bebas text-xl tracking-wide uppercase text-white">Tu código de entrada</h3>
      </div>

      {error ? (
        <div className="text-center space-y-3 py-6">
          <p className="text-sm text-zinc-400">{error}</p>
          <button onClick={cargar} className="inline-flex items-center gap-2 text-sm font-semibold text-red-400">
            <RefreshCw className="size-4" /> Reintentar
          </button>
        </div>
      ) : (
        <>
          <div className="mx-auto w-full max-w-[280px] aspect-square rounded-2xl bg-white p-3">
            {svg ? (
              <div className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
            ) : (
              <div className="size-full animate-pulse rounded-xl bg-zinc-200" />
            )}
          </div>
          <p className="mt-4 text-center text-sm text-zinc-300">
            Acércalo a la cámara de la tablet del torniquete.
          </p>
          <p className="mt-1 text-center text-xs text-zinc-500">
            Sube el brillo de tu pantalla · Se renueva solo{restante > 0 ? ` (${restante}s)` : ""}
          </p>
        </>
      )}
    </Card>
  )
}
