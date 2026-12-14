"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import QRCode from "qrcode"
import { CheckCircle2, XCircle, Maximize, WifiOff, KeyRound, Delete, X, Loader2 } from "lucide-react"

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
  EXPIRED: "Tu plan está vencido. Activa uno desde la app en tu celular o habla con el encargado.",
  NO_DAYS: "Ya usaste todos los días de tu plan. Activa uno desde la app en tu celular o habla con el encargado.",
  NO_MEMBERSHIP: "No tienes un plan activo. Activa uno desde la app en tu celular o habla con el encargado.",
  CANCELLED: "Tu plan fue cancelado. Activa uno desde la app en tu celular o habla con el encargado.",
  REENTRY_TOO_SOON: "Ya entraste hace un momento",
  DEVICE_ERROR: "El torniquete no respondió. Habla con el encargado",
  NOT_A_MEMBER: "No estás registrado como miembro del gimnasio",
  BAD_PIN: "PIN incorrecto",
}

function textoEvento(e: Evento) {
  if (e.opened) {
    if (!e.nombre) return { ok: true, titulo: "¡Adelante!", mensaje: "Abierto por el encargado" }
    if (e.result === "REENTRY") return { ok: true, titulo: `¡Hola de nuevo, ${e.nombre}!`, mensaje: "Puedes pasar" }
    return { ok: true, titulo: `¡Bienvenido, ${e.nombre}!`, mensaje: "Puedes pasar 💪" }
  }
  return {
    ok: false,
    titulo: e.nombre ? `${e.nombre}, no puedes entrar` : "No se pudo abrir",
    mensaje: RECHAZOS[e.result] ?? "Habla con el encargado",
  }
}

export function KioscoTorniquete() {
  const [svg, setSvg] = useState<string | null>(null)
  const [sinConexion, setSinConexion] = useState(false)
  const [modoManual, setModoManual] = useState(false)
  const [webSvg, setWebSvg] = useState<string | null>(null)
  const [webHost, setWebHost] = useState("nenesgym.com")
  const [hora, setHora] = useState("")
  const [resultado, setResultado] = useState<{ ok: boolean; titulo: string; mensaje: string } | null>(null)
  const [pinAbierto, setPinAbierto] = useState(false)
  const [olvidoPin, setOlvidoPin] = useState(false)
  const [pin, setPin] = useState("")
  const [enviandoPin, setEnviandoPin] = useState(false)
  const pinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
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

  const mostrar = useCallback((r: { ok: boolean; titulo: string; mensaje: string }) => {
    pitar(r.ok)
    setResultado(r)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setResultado(null), RESULTADO_MS)
    // Un QR nuevo después de cada uso: el que se vio ya no sirve para otro.
    cargarQr()
  }, [pitar, cargarQr])

  // Teclado del PIN: se cierra solo si nadie lo toca en 30 s.
  const tocarTeclado = useCallback(() => {
    if (pinTimerRef.current) clearTimeout(pinTimerRef.current)
    pinTimerRef.current = setTimeout(() => {
      setPinAbierto(false)
      setPin("")
    }, 30_000)
  }, [])

  const enviarPin = useCallback(async (valor: string) => {
    setEnviandoPin(true)
    let r: { ok: boolean; titulo: string; mensaje: string; eventoId?: string }
    try {
      const res = await fetch("/api/torniquete/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: valor }),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      })
      if (res.status === 401) {
        window.location.reload()
        return
      }
      r = await res.json()
    } catch {
      r = { ok: false, titulo: "Sin conexión", mensaje: "Revisa el Wi-Fi de la tablet." }
    }
    if (r.eventoId) vistosRef.current.add(r.eventoId)
    setEnviandoPin(false)
    setPin("")
    setPinAbierto(false)
    if (pinTimerRef.current) clearTimeout(pinTimerRef.current)
    mostrar({ ok: r.ok, titulo: r.titulo, mensaje: r.mensaje })
  }, [mostrar])

  function teclear(d: string) {
    tocarTeclado()
    if (enviandoPin) return
    const nuevo = (pin + d).slice(0, 6)
    setPin(nuevo)
    if (nuevo.length === 6) void enviarPin(nuevo)
  }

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
      mostrar(textoEvento(nuevos[nuevos.length - 1]))
    } catch {
      // sin red: se reintenta en el siguiente ciclo
    }
  }, [mostrar])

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
      if (pinTimerRef.current) clearTimeout(pinTimerRef.current)
    }
  }, [cargarQr, revisarEventos])

  // QR fijo de la página web (el mismo dominio donde está abierta la tablet).
  useEffect(() => {
    const origen = window.location.origin
    QRCode.toString(origen, { type: "svg", errorCorrectionLevel: "M", margin: 2 })
      .then((s) => {
        setWebSvg(s)
        setWebHost(window.location.host.replace(/^www\./, ""))
      })
      .catch(() => {})
  }, [])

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
      className="fixed inset-0 bg-zinc-950 text-white select-none overflow-hidden flex flex-col bg-[radial-gradient(ellipse_at_top,rgba(220,38,38,0.18),transparent_60%)]"
    >
      {/* Encabezado */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-v3.webp" alt="" className="h-10 w-auto" />
          <p className="font-bebas text-3xl tracking-wide">NENE&apos;S GYM</p>
        </div>
        <div className="flex items-center gap-4">
          {sinConexion && <WifiOff className="size-6 text-red-500" aria-label="Sin conexión" />}
          <p className="text-2xl tabular-nums text-zinc-300">{hora}</p>
          <button aria-label="Pantalla completa" className="p-2 rounded-full bg-white/10">
            <Maximize className="size-5" />
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex flex-col landscape:flex-row gap-5 p-5">
        {/* Entrada: QR + PIN */}
        <section className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-red-600/60 bg-zinc-900/60 px-6 py-5 shadow-[0_0_40px_rgba(220,38,38,0.15)]">
          <div className="text-center">
            <p className="font-bebas text-5xl md:text-6xl tracking-wide uppercase leading-none">Escanea para entrar</p>
            <p className="mt-1 text-base md:text-lg text-zinc-400">
              App Nenes Gym → <b className="text-zinc-200">Entrada</b> → <b className="text-zinc-200">Escanear</b>
            </p>
          </div>
          {modoManual ? (
            <div className="w-full max-w-[min(78vw,46vh)] landscape:max-w-[min(40vw,52vh)] aspect-square rounded-3xl border-2 border-dashed border-zinc-700 flex items-center justify-center p-8 text-center">
              <p className="text-xl text-zinc-400">
                El ingreso con QR está desactivado. Actívalo en el panel del admin → Ingresos → Modo de ingreso.
              </p>
            </div>
          ) : (
            <div className="w-full max-w-[min(78vw,46vh)] landscape:max-w-[min(40vw,52vh)] aspect-square rounded-3xl bg-white p-4 shadow-2xl">
              {svg ? (
                <div className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
              ) : (
                <div className="size-full animate-pulse rounded-2xl bg-zinc-200" />
              )}
            </div>
          )}
          {!modoManual && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                activarSonidoYPantalla()
                setPin("")
                setOlvidoPin(false)
                setPinAbierto(true)
                tocarTeclado()
              }}
              className="flex items-center gap-3 rounded-2xl bg-red-600 hover:bg-red-700 px-8 py-4 text-xl font-bold shadow-lg shadow-red-600/30"
            >
              <KeyRound className="size-6" /> ¿Sin celular? Entra con tu PIN
            </button>
          )}
        </section>

        {/* Web: para quien aún no tiene la app o quiere ver planes */}
        <aside className="shrink-0 landscape:w-[30%] flex landscape:flex-col items-center justify-center gap-5 rounded-3xl border border-white/10 bg-zinc-900/40 px-6 py-5 text-left landscape:text-center">
          <div className="shrink-0 w-32 landscape:w-full landscape:max-w-[min(22vw,30vh)] aspect-square rounded-2xl bg-white p-2.5">
            {webSvg ? (
              <div className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: webSvg }} />
            ) : (
              <div className="size-full animate-pulse rounded-xl bg-zinc-200" />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-bebas text-3xl md:text-4xl tracking-wide uppercase leading-none">¿Aún no eres miembro?</p>
            <p className="mt-2 text-base md:text-lg text-zinc-300">
              Escanea para ver los planes, registrarte y pagar desde tu celular.
            </p>
            <p className="mt-3 inline-block rounded-xl bg-red-600/15 border border-red-600/40 px-4 py-2 font-bold text-xl md:text-2xl text-red-400 tracking-wide">
              {webHost}
            </p>
          </div>
        </aside>
      </div>

      {pinAbierto && (
        <div className="absolute inset-0 bg-zinc-950 bg-[radial-gradient(ellipse_at_top,rgba(220,38,38,0.18),transparent_60%)] flex flex-col items-center justify-center gap-6 px-6" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => { setPinAbierto(false); setPin("") }}
            aria-label="Cerrar"
            className="absolute top-6 right-6 p-3 rounded-full bg-white/10"
          >
            <X className="size-6" />
          </button>
          <KeyRound className="size-12 text-red-500" />
          <p className="font-bebas text-5xl tracking-wide uppercase">Escribe tu PIN</p>
          <div className="flex gap-3" aria-live="polite">
            {Array.from({ length: 6 }).map((_, i) => (
              <span
                key={i}
                className={`size-6 rounded-full border-2 ${i < pin.length ? "bg-red-600 border-red-600" : "border-zinc-600"}`}
              />
            ))}
          </div>
          {enviandoPin ? (
            <Loader2 className="size-14 animate-spin text-red-500" />
          ) : (
            <div className="grid grid-cols-3 gap-4">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <button key={d} onClick={() => teclear(d)} className="size-24 rounded-full bg-zinc-900 border border-zinc-700 active:bg-red-600 active:border-red-600 text-4xl font-bold">
                  {d}
                </button>
              ))}
              <span />
              <button onClick={() => teclear("0")} className="size-24 rounded-full bg-zinc-900 border border-zinc-700 active:bg-red-600 active:border-red-600 text-4xl font-bold">0</button>
              <button
                onClick={() => { tocarTeclado(); setPin((p) => p.slice(0, -1)) }}
                aria-label="Borrar"
                className="size-24 rounded-full flex items-center justify-center active:bg-zinc-800"
              >
                <Delete className="size-9" />
              </button>
            </div>
          )}
          {olvidoPin ? (
            <div className="max-w-lg rounded-2xl border border-red-600/40 bg-red-600/10 px-6 py-4 text-center">
              <p className="text-xl font-bold">Tu PIN está en la app Nenes Gym</p>
              <p className="mt-1 text-lg text-zinc-300">
                Ábrela en tu celular: aparece arriba en el Inicio. Si no tienes el celular, habla con el encargado.
              </p>
            </div>
          ) : (
            <button
              onClick={() => { tocarTeclado(); setOlvidoPin(true) }}
              className="text-lg font-semibold text-red-400 underline underline-offset-4"
            >
              ¿Olvidaste tu PIN?
            </button>
          )}
        </div>
      )}

      {resultado && (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-6 px-8 text-center bg-gradient-to-b ${
            resultado.ok ? "from-green-600 via-green-800 to-zinc-950" : "from-red-600 via-red-900 to-zinc-950"
          }`}
        >
          <p className="absolute top-6 font-bebas text-3xl tracking-[0.2em] text-white/80">NENE&apos;S GYM</p>
          <div className="flex size-44 items-center justify-center rounded-full bg-white/15 ring-8 ring-white/10">
            {resultado.ok ? <CheckCircle2 className="size-32" /> : <XCircle className="size-32" />}
          </div>
          <p className="font-bebas text-6xl md:text-7xl tracking-wide uppercase leading-none drop-shadow">{resultado.titulo}</p>
          <p className="text-2xl md:text-3xl max-w-2xl text-white/90">{resultado.mensaje}</p>
        </div>
      )}
    </main>
  )
}
