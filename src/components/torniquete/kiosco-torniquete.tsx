"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import jsQR from "jsqr"
import { CheckCircle2, XCircle, QrCode, SwitchCamera, Maximize } from "lucide-react"
import type { IngresoRespuesta } from "@/app/api/torniquete/ingreso/route"

/**
 * Lector de la entrada para la tablet. Mira con la cámara frontal, lee el QR
 * del socio y se lo manda al servidor, que decide si abre el torniquete.
 *
 * - BarcodeDetector (Chrome en Android) cuando existe; si no, jsQR sobre un canvas.
 * - Pide al sistema que no apague la pantalla (Wake Lock) mientras está abierta.
 * - Arranca con un toque: el navegador solo deja usar cámara, sonido y pantalla
 *   completa después de que alguien toque la pantalla.
 */

type Estado =
  | { tipo: "inicio" }
  | { tipo: "escaneando" }
  | { tipo: "procesando" }
  | { tipo: "resultado"; r: IngresoRespuesta }
  | { tipo: "sin-camara"; mensaje: string }

interface DetectedBarcode { rawValue: string }
interface BarcodeDetectorLike { detect(source: CanvasImageSource): Promise<DetectedBarcode[]> }
declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike
  }
}

const ESCANEO_MS = 250
const RESULTADO_OK_MS = 3500
const RESULTADO_FALLA_MS = 5000
/** No volver a mandar el mismo código mientras siga frente a la cámara. */
const MISMO_CODIGO_MS = 8000

export function KioscoTorniquete() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const detectorRef = useRef<BarcodeDetectorLike | null>(null)
  const audioRef = useRef<AudioContext | null>(null)
  const ocupadoRef = useRef(false)
  const ultimoRef = useRef<{ token: string; at: number } | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [estado, setEstado] = useState<Estado>({ tipo: "inicio" })
  const [frontal, setFrontal] = useState(true)
  const [hora, setHora] = useState("")

  useEffect(() => {
    const tick = () =>
      setHora(new Date().toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" }))
    tick()
    const id = setInterval(tick, 15000)
    return () => clearInterval(id)
  }, [])

  const pitar = useCallback((ok: boolean) => {
    const ctx = audioRef.current
    if (!ctx) return
    const notas = ok ? [880, 1320] : [300, 220]
    notas.forEach((f, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = f
      osc.type = ok ? "sine" : "square"
      gain.gain.value = 0.15
      osc.connect(gain).connect(ctx.destination)
      const t = ctx.currentTime + i * 0.15
      osc.start(t)
      osc.stop(t + 0.13)
    })
  }, [])

  const enviar = useCallback(async (token: string) => {
    const ahora = Date.now()
    const ult = ultimoRef.current
    if (ult && ult.token === token && ahora - ult.at < MISMO_CODIGO_MS) return
    ultimoRef.current = { token, at: ahora }
    ocupadoRef.current = true
    setEstado({ tipo: "procesando" })

    let r: IngresoRespuesta
    try {
      const res = await fetch("/api/torniquete/ingreso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        cache: "no-store",
        // Si el internet se cae, que la pantalla no se quede en "Verificando…".
        signal: AbortSignal.timeout(12_000),
      })
      r = (await res.json()) as IngresoRespuesta
      if (res.status === 401) {
        window.location.reload()
        return
      }
    } catch {
      r = { ok: false, codigo: "NETWORK", titulo: "Sin conexión", mensaje: "Revisa el Wi-Fi de la tablet." }
    }

    pitar(r.ok)
    setEstado({ tipo: "resultado", r })
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      ocupadoRef.current = false
      setEstado({ tipo: "escaneando" })
    }, r.ok ? RESULTADO_OK_MS : RESULTADO_FALLA_MS)
  }, [pitar])

  // Bucle de lectura
  useEffect(() => {
    if (estado.tipo === "inicio" || estado.tipo === "sin-camara") return
    let vivo = true
    const leer = async () => {
      if (!vivo) return
      const video = videoRef.current
      if (!ocupadoRef.current && video && video.readyState >= 2 && video.videoWidth > 0) {
        try {
          let valor: string | null = null
          if (detectorRef.current) {
            const codes = await detectorRef.current.detect(video)
            valor = codes[0]?.rawValue ?? null
          } else {
            const canvas = canvasRef.current
            if (canvas) {
              const w = Math.min(640, video.videoWidth)
              const h = Math.round((video.videoHeight / video.videoWidth) * w)
              canvas.width = w
              canvas.height = h
              const ctx = canvas.getContext("2d", { willReadFrequently: true })
              if (ctx) {
                ctx.drawImage(video, 0, 0, w, h)
                const img = ctx.getImageData(0, 0, w, h)
                valor = jsQR(img.data, w, h, { inversionAttempts: "dontInvert" })?.data ?? null
              }
            }
          }
          if (valor && !ocupadoRef.current) void enviar(valor)
        } catch {
          // un cuadro que no se pudo leer: se sigue con el siguiente
        }
      }
      if (vivo) setTimeout(leer, ESCANEO_MS)
    }
    leer()
    return () => { vivo = false }
  }, [estado.tipo, enviar])

  const abrirCamara = useCallback(async (usarFrontal: boolean) => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: usarFrontal ? "user" : "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
      return true
    } catch {
      setEstado({
        tipo: "sin-camara",
        mensaje: "No se pudo usar la cámara. Revisa que el navegador tenga permiso de cámara para esta página.",
      })
      return false
    }
  }, [])

  async function iniciar() {
    try {
      audioRef.current = new AudioContext()
    } catch {
      audioRef.current = null
    }
    if (window.BarcodeDetector) {
      try {
        detectorRef.current = new window.BarcodeDetector({ formats: ["qr_code"] })
      } catch {
        detectorRef.current = null
      }
    }
    document.documentElement.requestFullscreen?.().catch(() => {})
    if (await abrirCamara(frontal)) setEstado({ tipo: "escaneando" })
  }

  async function cambiarCamara() {
    const nueva = !frontal
    setFrontal(nueva)
    await abrirCamara(nueva)
  }

  // Pantalla siempre encendida mientras el lector está activo.
  useEffect(() => {
    if (estado.tipo === "inicio") return
    let lock: { release: () => Promise<void> } | null = null
    const pedir = async () => {
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }
        lock = (await nav.wakeLock?.request("screen")) ?? null
      } catch {
        lock = null
      }
    }
    pedir()
    const alVolver = () => { if (document.visibilityState === "visible") pedir() }
    document.addEventListener("visibilitychange", alVolver)
    return () => {
      document.removeEventListener("visibilitychange", alVolver)
      lock?.release().catch(() => {})
    }
  }, [estado.tipo])

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  const res = estado.tipo === "resultado" ? estado.r : null

  return (
    <main className="fixed inset-0 bg-black text-white select-none overflow-hidden">
      <video
        ref={videoRef}
        playsInline
        muted
        className={`absolute inset-0 size-full object-cover opacity-40 ${frontal ? "-scale-x-100" : ""}`}
      />
      <canvas ref={canvasRef} className="hidden" />

      {/* Barra superior */}
      <div className="absolute top-0 inset-x-0 flex items-center justify-between px-6 py-4 bg-gradient-to-b from-black/80 to-transparent">
        <p className="font-bebas text-3xl tracking-wide">NENE&apos;S GYM</p>
        <div className="flex items-center gap-4">
          <p className="text-xl tabular-nums text-zinc-300">{hora}</p>
          {estado.tipo !== "inicio" && (
            <>
              <button onClick={cambiarCamara} aria-label="Cambiar cámara" className="p-2 rounded-full bg-white/10">
                <SwitchCamera className="size-5" />
              </button>
              <button
                onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
                aria-label="Pantalla completa"
                className="p-2 rounded-full bg-white/10"
              >
                <Maximize className="size-5" />
              </button>
            </>
          )}
        </div>
      </div>

      {estado.tipo === "inicio" && (
        <button onClick={iniciar} className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-zinc-950">
          <QrCode className="size-24 text-red-500" />
          <span className="font-bebas text-5xl tracking-wide uppercase">Toca para iniciar</span>
          <span className="text-zinc-400">Se activará la cámara para leer los códigos de entrada.</span>
        </button>
      )}

      {(estado.tipo === "escaneando" || estado.tipo === "procesando") && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-8 pointer-events-none">
          <div className="relative size-72 rounded-3xl border-4 border-white/70">
            <div className="absolute inset-x-6 top-1/2 h-1 -translate-y-1/2 rounded bg-red-500/80 animate-pulse" />
          </div>
          <div className="text-center px-6">
            <p className="font-bebas text-5xl tracking-wide uppercase">
              {estado.tipo === "procesando" ? "Verificando…" : "Muestra tu código de entrada"}
            </p>
            <p className="mt-2 text-lg text-zinc-300">
              App Nenes Gym → <b>Entrada</b> → acerca el código a la cámara
            </p>
          </div>
        </div>
      )}

      {res && (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-6 px-8 text-center ${
            res.ok ? "bg-green-600" : "bg-red-700"
          }`}
        >
          {res.ok ? <CheckCircle2 className="size-40" /> : <XCircle className="size-40" />}
          <p className="font-bebas text-6xl md:text-7xl tracking-wide uppercase leading-none">{res.titulo}</p>
          <p className="text-2xl md:text-3xl max-w-2xl">{res.mensaje}</p>
        </div>
      )}

      {estado.tipo === "sin-camara" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center bg-zinc-950">
          <XCircle className="size-20 text-red-500" />
          <p className="text-xl">{estado.mensaje}</p>
          <button onClick={iniciar} className="mt-2 h-12 px-6 rounded-xl bg-red-600 font-bold">Reintentar</button>
        </div>
      )}
    </main>
  )
}
