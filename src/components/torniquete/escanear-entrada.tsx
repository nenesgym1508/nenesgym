"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import jsQR from "jsqr"
import { CheckCircle2, XCircle, Loader2, ScanLine, ArrowLeft } from "lucide-react"
import type { IngresoRespuesta } from "@/lib/torniquete/ingreso"
import { ROUTES } from "@/constants/routes"

/**
 * Lector del socio: apunta la cámara trasera al QR de la tablet de la entrada
 * y manda el código al servidor, que revisa SU plan y abre el torniquete.
 * Si llegó con `?t=` (cámara normal del celular) se envía sin escanear.
 */

type Estado =
  | { tipo: "escaneando" }
  | { tipo: "enviando" }
  | { tipo: "resultado"; r: IngresoRespuesta }
  | { tipo: "sin-camara" }

interface DetectedBarcode { rawValue: string }
interface BarcodeDetectorLike { detect(source: CanvasImageSource): Promise<DetectedBarcode[]> }
type BarcodeDetectorCtor = new (opts: { formats: string[] }) => BarcodeDetectorLike

const ESCANEO_MS = 250

export function EscanearEntrada({ tokenInicial }: { tokenInicial: string | null }) {
  const router = useRouter()
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const detectorRef = useRef<BarcodeDetectorLike | null>(null)
  const enviadoRef = useRef(false)
  const [estado, setEstado] = useState<Estado>(tokenInicial ? { tipo: "enviando" } : { tipo: "escaneando" })

  const apagarCamara = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }, [])

  const enviar = useCallback(async (valor: string) => {
    if (enviadoRef.current) return
    enviadoRef.current = true
    apagarCamara()
    setEstado({ tipo: "enviando" })
    if (navigator.vibrate) navigator.vibrate(60)

    let r: IngresoRespuesta
    try {
      const res = await fetch("/api/torniquete/ingreso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: valor }),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      })
      r = (await res.json()) as IngresoRespuesta
    } catch {
      r = { ok: false, codigo: "NETWORK", titulo: "Sin conexión", mensaje: "Revisa tu internet y vuelve a intentar." }
    }
    setEstado({ tipo: "resultado", r })
    if (navigator.vibrate) navigator.vibrate(r.ok ? [80, 60, 80] : [300])
    router.refresh()
  }, [apagarCamara, router])

  // Llegó desde la cámara normal con el código en la URL.
  useEffect(() => {
    if (!tokenInicial) return
    const t = setTimeout(() => enviar(tokenInicial), 0)
    // Que el código no quede en el historial ni se reenvíe al recargar.
    window.history.replaceState(null, "", window.location.pathname)
    return () => clearTimeout(t)
  }, [tokenInicial, enviar])

  // Cámara + lectura
  useEffect(() => {
    if (estado.tipo !== "escaneando") return
    let vivo = true

    const iniciar = async () => {
      const Ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
      if (Ctor && !detectorRef.current) {
        try { detectorRef.current = new Ctor({ formats: ["qr_code"] }) } catch { detectorRef.current = null }
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        if (!vivo) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
      } catch {
        if (vivo) setEstado({ tipo: "sin-camara" })
        return
      }

      const leer = async () => {
        if (!vivo || enviadoRef.current) return
        const video = videoRef.current
        if (video && video.readyState >= 2 && video.videoWidth > 0) {
          try {
            let valor: string | null = null
            if (detectorRef.current) {
              valor = (await detectorRef.current.detect(video))[0]?.rawValue ?? null
            } else if (canvasRef.current) {
              const canvas = canvasRef.current
              const w = Math.min(640, video.videoWidth)
              const h = Math.round((video.videoHeight / video.videoWidth) * w)
              canvas.width = w
              canvas.height = h
              const ctx = canvas.getContext("2d", { willReadFrequently: true })
              if (ctx) {
                ctx.drawImage(video, 0, 0, w, h)
                valor = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" })?.data ?? null
              }
            }
            if (valor) {
              void enviar(valor)
              return
            }
          } catch {
            // cuadro ilegible: se sigue
          }
        }
        if (vivo) setTimeout(leer, ESCANEO_MS)
      }
      leer()
    }

    iniciar()
    return () => {
      vivo = false
      apagarCamara()
    }
  }, [estado.tipo, enviar, apagarCamara])

  function reintentar() {
    enviadoRef.current = false
    setEstado({ tipo: "escaneando" })
  }

  if (estado.tipo === "resultado") {
    const r = estado.r
    return (
      <div
        className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 px-8 text-center text-white ${
          r.ok ? "bg-green-600" : "bg-red-700"
        }`}
      >
        {r.ok ? <CheckCircle2 className="size-28" /> : <XCircle className="size-28" />}
        <p className="font-bebas text-5xl tracking-wide uppercase leading-none">{r.titulo}</p>
        <p className="text-xl max-w-md">{r.mensaje}</p>
        <div className="mt-4 flex flex-col gap-3 w-full max-w-xs">
          {!r.ok && (
            <button onClick={reintentar} className="h-12 rounded-xl bg-white/20 font-bold">
              Escanear de nuevo
            </button>
          )}
          <Link href={ROUTES.CLIENTE_DASHBOARD} className="h-12 rounded-xl bg-white text-zinc-900 font-bold flex items-center justify-center">
            Ir al inicio
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 bg-black text-white flex flex-col">
      <video ref={videoRef} playsInline muted className="absolute inset-0 size-full object-cover" />
      <canvas ref={canvasRef} className="hidden" />

      <div className="relative flex items-center gap-3 px-4 py-4 bg-gradient-to-b from-black/80 to-transparent">
        <Link href={ROUTES.CLIENTE_ASISTENCIA} aria-label="Volver" className="p-2 rounded-full bg-white/10">
          <ArrowLeft className="size-5" />
        </Link>
        <p className="font-bebas text-2xl tracking-wide uppercase">Escanea para entrar</p>
      </div>

      {estado.tipo === "escaneando" && (
        <div className="relative flex-1 flex flex-col items-center justify-center gap-6 pointer-events-none">
          <div className="relative size-64 rounded-3xl border-4 border-white/80">
            <ScanLine className="absolute inset-0 m-auto size-16 text-red-500/80 animate-pulse" />
          </div>
          <p className="px-8 text-center text-lg bg-black/40 rounded-xl py-2">
            Apunta al código de la tablet de la entrada
          </p>
        </div>
      )}

      {estado.tipo === "enviando" && (
        <div className="relative flex-1 flex flex-col items-center justify-center gap-4 bg-black/70">
          <Loader2 className="size-14 animate-spin text-red-500" />
          <p className="font-bebas text-3xl tracking-wide uppercase">Verificando tu plan…</p>
        </div>
      )}

      {estado.tipo === "sin-camara" && (
        <div className="relative flex-1 flex flex-col items-center justify-center gap-4 px-8 text-center bg-zinc-950">
          <XCircle className="size-16 text-red-500" />
          <p className="text-lg">
            No se pudo abrir la cámara. Dale permiso de cámara a la app, o escanea el código con la cámara normal de tu celular.
          </p>
          <button onClick={reintentar} className="h-12 px-6 rounded-xl bg-red-600 font-bold">Reintentar</button>
        </div>
      )}
    </div>
  )
}
