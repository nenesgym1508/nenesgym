"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import QRCode from "qrcode"
import { CheckCircle2, XCircle, Maximize, WifiOff } from "lucide-react"

/**
 * Pantalla de la tablet de la entrada: muestra un QR que cambia cada pocos
 * segundos. El socio lo escanea con su celular; el servidor revisa SU plan y
 * abre el torniquete. La tablet consulta qué pasó y lo muestra en grande.
 */

const QR_CADA_MS = 10_000
const EVENTOS_CADA_MS = 1_500
const RESULTADO_MS = 4_000

type Evento = { id: string; result: string; opened: boolean; created_at: string; nombre: string | null }

const RECHAZOS: Record<string, string> = {
  EXPIRED: "Tu plan está vencido",
  NO_DAYS: "No te quedan días en tu plan",
  NO_MEMBERSHIP: "No tienes un plan activo",
  CANCELLED: "Tu plan fue cancelado",
  REENTRY_TOO_SOON: "Ya entraste hace un momento",
  DEVICE_ERROR: "El torniquete no respondió. Avisa en recepción",
  NOT_A_MEMBER: "No estás registrado como socio",
}

function textoEvento(e: Evento) {
  if (e.opened) {
    if (!e.nombre) return { ok: true, titulo: "¡Adelante!", mensaje: "Abierto desde recepción" }
    if (e.result === "REENTRY") return { ok: true, titulo: `¡Hola de nuevo, ${e.nombre}!`, mensaje: "Puedes pasar" }
    return { ok: true, titulo: `¡Bienvenido, ${e.nombre}!`, mensaje: "Puedes pasar 💪" }
  }
  return {
    ok: false,
    titulo: e.nombre ? `${e.nombre}, no puedes entrar` : "No se pudo abrir",
    mensaje: RECHAZOS[e.result] ?? "Acércate a recepción",
  }
}

export function KioscoTorniquete() {
  const [svg, setSvg] = useState<string | null>(null)
  const [sinConexion, setSinConexion] = useState(false)
  const [modoManual, setModoManual] = useState(false)
  const [hora, setHora] = useState("")
  const [resultado, setResultado] = useState<{ ok: boolean; titulo: string; mensaje: string } | null>(null)
  // El reloj de la tablet puede no coincidir con el del servidor: el servidor
  // decide la ventana (últimos segundos) y aquí solo se evitan repetidos.
  const primeraVezRef = useRef(true)
  const vistosRef = useRef(new Set<string>())
  const audioRef = useRef<AudioContext | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const pitar = useCallback((ok: boolean) => {
    const ctx = audioRef.current
    if (!ctx) return
    ;(ok ? [880, 1320] : [300, 220]).forEach((f, i) => {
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

  const cargarQr = useCallback(async () => {
    try {
      const res = await fetch("/api/torniquete/qr", { cache: "no-store", signal: AbortSignal.timeout(8000) })
      if (res.status === 401) {
        window.location.reload()
        return
      }
      if (res.status === 409) {
        setModoManual(true)
        setSinConexion(false)
        return
      }
      if (!res.ok) throw new Error(String(res.status))
      setModoManual(false)
      const { url } = (await res.json()) as { url: string }
      setSvg(await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 2 }))
      setSinConexion(false)
    } catch {
      setSinConexion(true)
    }
  }, [])

  const revisarEventos = useCallback(async () => {
    try {
      const res = await fetch("/api/torniquete/eventos", {
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
      })
      if (!res.ok) return
      const { eventos } = (await res.json()) as { eventos: Evento[] }
      const nuevos = eventos.filter((e) => !vistosRef.current.has(e.id))
      nuevos.forEach((e) => vistosRef.current.add(e.id))
      // Lo que ya había al abrir la pantalla no se anuncia.
      if (primeraVezRef.current) {
        primeraVezRef.current = false
        return
      }
      if (nuevos.length === 0) return
      const ultimo = textoEvento(nuevos[nuevos.length - 1])
      pitar(ultimo.ok)
      setResultado(ultimo)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setResultado(null), RESULTADO_MS)
      // Un QR nuevo después de cada uso: el que se vio ya no sirve para otro.
      cargarQr()
    } catch {
      // sin red: se reintenta en el siguiente ciclo
    }
  }, [pitar, cargarQr])

  useEffect(() => {
    const primero = setTimeout(cargarQr, 0)
    const qr = setInterval(cargarQr, QR_CADA_MS)
    const ev = setInterval(revisarEventos, EVENTOS_CADA_MS)
    const tick = () =>
      setHora(new Date().toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" }))
    const primeraHora = setTimeout(tick, 0)
    const reloj = setInterval(tick, 15_000)
    return () => {
      clearTimeout(primero)
      clearTimeout(primeraHora)
      clearInterval(qr)
      clearInterval(ev)
      clearInterval(reloj)
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [cargarQr, revisarEventos])

  // Pantalla siempre encendida.
  useEffect(() => {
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
  }, [])

  // El navegador solo deja sonar y poner pantalla completa tras un toque.
  function activarSonidoYPantalla() {
    if (!audioRef.current) {
      try { audioRef.current = new AudioContext() } catch { audioRef.current = null }
    }
    document.documentElement.requestFullscreen?.().catch(() => {})
  }

  return (
    <main
      onClick={activarSonidoYPantalla}
      className="fixed inset-0 bg-zinc-950 text-white select-none overflow-hidden flex flex-col"
    >
      <div className="flex items-center justify-between px-6 py-4">
        <p className="font-bebas text-3xl tracking-wide">NENE&apos;S GYM</p>
        <div className="flex items-center gap-4">
          {sinConexion && <WifiOff className="size-6 text-red-500" aria-label="Sin conexión" />}
          <p className="text-xl tabular-nums text-zinc-300">{hora}</p>
          <button aria-label="Pantalla completa" className="p-2 rounded-full bg-white/10">
            <Maximize className="size-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-6 px-6 pb-8">
        <p className="font-bebas text-5xl md:text-6xl tracking-wide uppercase text-center leading-none">
          Escanea para entrar
        </p>
        {modoManual ? (
          <div className="w-full max-w-[min(70vw,58vh)] aspect-square rounded-3xl border-2 border-dashed border-zinc-700 flex items-center justify-center p-8 text-center">
            <p className="text-xl text-zinc-400">
              El ingreso con QR está desactivado. Actívalo en el panel del admin → Ingresos → Modo de ingreso.
            </p>
          </div>
        ) : (
        <div className="w-full max-w-[min(70vw,58vh)] aspect-square rounded-3xl bg-white p-4 shadow-2xl">
          {svg ? (
            <div className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
          ) : (
            <div className="size-full animate-pulse rounded-2xl bg-zinc-200" />
          )}
        </div>
        )}
        <p className="text-lg md:text-xl text-zinc-300 text-center">
          Abre la app Nenes Gym → <b>Entrada</b> → <b>Escanear</b>
          <span className="block text-sm text-zinc-500 mt-1">o apunta la cámara de tu celular al código</span>
        </p>
      </div>

      {resultado && (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-6 px-8 text-center ${
            resultado.ok ? "bg-green-600" : "bg-red-700"
          }`}
        >
          {resultado.ok ? <CheckCircle2 className="size-40" /> : <XCircle className="size-40" />}
          <p className="font-bebas text-6xl md:text-7xl tracking-wide uppercase leading-none">{resultado.titulo}</p>
          <p className="text-2xl md:text-3xl max-w-2xl">{resultado.mensaje}</p>
        </div>
      )}
    </main>
  )
}
