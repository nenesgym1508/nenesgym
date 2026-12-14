"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import QRCode from "qrcode"
import { CheckCircle2, XCircle, Maximize, WifiOff, KeyRound, Delete, X, Loader2, Clock, CreditCard, Repeat, DoorOpen } from "lucide-react"
import {
  actualizarCopia,
  encargadoAbrePorRedLocal,
  esCodigoEncargado,
  ingresoLocalConPin,
  leerCopia,
  leerPendientes,
  sincronizar,
} from "./modo-local"

/**
 * Pantalla de la tablet de la entrada: muestra un QR que cambia cada pocos
 * segundos. El socio lo escanea con su celular; el servidor revisa SU plan y
 * abre el torniquete. La tablet consulta qué pasó y lo muestra en grande.
 */

const QR_CADA_MS = 60_000
const EVENTOS_CADA_MS = 1_500
const RESULTADO_MS = 4_000
/** Copia de los miembros para el modo sin internet. */
const COPIA_CADA_MS = 5 * 60_000
/** Sin internet: cada cuánto se revisa si volvió. */
const REINTENTO_MS = 15_000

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
  const [hora, setHora] = useState("")
  const [resultado, setResultado] = useState<{ ok: boolean; titulo: string; mensaje: string } | null>(null)
  const [pinAbierto, setPinAbierto] = useState(false)
  /** El teclado sirve para el PIN del miembro o el código del encargado. */
  const [teclado, setTeclado] = useState<"pin" | "encargado">("pin")
  const [pendientes, setPendientes] = useState(0)
  const sinConexionRef = useRef(false)
  const [olvidoPin, setOlvidoPin] = useState(false)
  const [horario, setHorario] = useState<string[]>([])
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
      const { url, horario: h } = (await res.json()) as { url: string; horario?: string | null }
      setHorario(h?.trim() ? h.split("\n").map((l) => l.trim()).filter(Boolean) : [])
      setSvg(await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 2 }))
      setSinConexion(false)
      // Volvió el internet: se manda lo que pasó mientras tanto.
      if (sinConexionRef.current) {
        sinConexionRef.current = false
        setPendientes(await sincronizar())
      }
    } catch {
      sinConexionRef.current = true
      setSinConexion(true)
      // Sin internet el horario sale de la última copia.
      const h = leerCopia()?.horario
      if (h?.trim()) setHorario(h.split("\n").map((l) => l.trim()).filter(Boolean))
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
    if (sinConexionRef.current) {
      r = await ingresoLocalConPin(valor)
      setPendientes(leerPendientes().length)
    } else try {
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
      // Se cayó el internet en este momento: decide la copia de la tablet.
      sinConexionRef.current = true
      setSinConexion(true)
      r = await ingresoLocalConPin(valor)
      setPendientes(leerPendientes().length)
    }
    if (r.eventoId) vistosRef.current.add(r.eventoId)
    setEnviandoPin(false)
    setPin("")
    setPinAbierto(false)
    if (pinTimerRef.current) clearTimeout(pinTimerRef.current)
    mostrar({ ok: r.ok, titulo: r.titulo, mensaje: r.mensaje })
  }, [mostrar])

  /**
   * El encargado abre con el código de la tablet. Primero por la red del local
   * (así se prueba que funcionará sin internet); si no, por la nube.
   */
  const abrirEncargado = useCallback(async (codigo: string) => {
    setEnviandoPin(true)
    let r: { ok: boolean; titulo: string; mensaje: string }
    const valido = await esCodigoEncargado(codigo)
    if (valido === false) {
      r = { ok: false, titulo: "Código incorrecto", mensaje: "Es el código de activación de la tablet." }
    } else if (valido && (await encargadoAbrePorRedLocal())) {
      r = { ok: true, titulo: "¡Adelante!", mensaje: "Abierto por el encargado (red local)" }
      setPendientes(leerPendientes().length)
      if (!sinConexionRef.current) void sincronizar().then(setPendientes)
    } else if (sinConexionRef.current) {
      r = { ok: false, titulo: "El torniquete no respondió", mensaje: "No se encontró el Shelly en la red del local." }
    } else {
      try {
        const res = await fetch("/api/torniquete/encargado", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ codigo }),
          cache: "no-store",
          signal: AbortSignal.timeout(15_000),
        })
        const j = (await res.json()) as { ok: boolean; error?: string; eventoId?: string }
        if (j.eventoId) vistosRef.current.add(j.eventoId)
        r = j.ok
          ? { ok: true, titulo: "¡Adelante!", mensaje: "Abierto por el encargado (internet)" }
          : j.error === "BAD_CODE"
            ? { ok: false, titulo: "Código incorrecto", mensaje: "Es el código de activación de la tablet." }
            : j.error === "LOCKED"
              ? { ok: false, titulo: "Demasiados intentos", mensaje: "Espera un minuto." }
              : { ok: false, titulo: "El torniquete no respondió", mensaje: "Revisa que el Shelly tenga luz y Wi-Fi." }
      } catch {
        r = { ok: false, titulo: "Sin conexión", mensaje: "No se pudo abrir ni por la red local ni por internet." }
      }
    }
    setEnviandoPin(false)
    setPin("")
    setPinAbierto(false)
    if (pinTimerRef.current) clearTimeout(pinTimerRef.current)
    mostrar(r)
  }, [mostrar])

  function teclear(d: string) {
    tocarTeclado()
    if (enviandoPin) return
    const nuevo = (pin + d).slice(0, 6)
    setPin(nuevo)
    if (nuevo.length === 6) void (teclado === "encargado" ? abrirEncargado(nuevo) : enviarPin(nuevo))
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

  // Modo sin internet: copia de miembros, reintentos y entradas pendientes.
  useEffect(() => {
    const iniciar = setTimeout(async () => {
      setPendientes(leerPendientes().length)
      if (await actualizarCopia()) setPendientes(await sincronizar())
    }, 0)
    const copia = setInterval(() => {
      if (!sinConexionRef.current) void actualizarCopia()
    }, COPIA_CADA_MS)
    const reintento = setInterval(() => {
      if (sinConexionRef.current) void cargarQr()
    }, REINTENTO_MS)

    // La pantalla queda guardada en la tablet para abrir sin internet.
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/torniquete-sw.js", { scope: "/torniquete" })
        .then((reg) => reg.active?.postMessage("actualizar"))
        .catch(() => {})
    }
    return () => {
      clearTimeout(iniciar)
      clearInterval(copia)
      clearInterval(reintento)
    }
  }, [cargarQr])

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
          {sinConexion && (
            <span className="flex items-center gap-2 rounded-full bg-amber-500/15 px-3 py-1 text-sm font-semibold text-amber-300">
              <WifiOff className="size-4" /> Sin internet · modo local
            </span>
          )}
          {pendientes > 0 && (
            <span className="text-sm text-zinc-500" title="Entradas por enviar">{pendientes} por enviar</span>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation()
              activarSonidoYPantalla()
              setPin("")
              setOlvidoPin(false)
              setTeclado("encargado")
              setPinAbierto(true)
              tocarTeclado()
            }}
            aria-label="Abrir (encargado)"
            className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-sm text-zinc-300"
          >
            <DoorOpen className="size-5" /> Encargado
          </button>
          <p className="text-2xl tabular-nums text-zinc-300">{hora}</p>
          <button aria-label="Pantalla completa" className="p-2 rounded-full bg-white/10">
            <Maximize className="size-5" />
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex p-5">
        {/* Entrada: QR a un lado, instrucciones y PIN al otro (en vertical, apilado) */}
        <section className="flex-1 min-h-0 overflow-y-auto flex flex-col landscape:flex-row items-center justify-center gap-5 landscape:gap-12 rounded-3xl border-2 border-red-600/60 bg-zinc-900/60 px-6 py-6 landscape:px-12 shadow-[0_0_40px_rgba(220,38,38,0.15)]">
          {/* Título (solo vertical: en horizontal va en la columna derecha) */}
          <div className="text-center landscape:hidden">
            <p className="font-bebas text-5xl md:text-6xl tracking-wide uppercase leading-none">
              {sinConexion ? "Entra con tu PIN" : "Escanea para entrar"}
            </p>
            {!sinConexion && (
              <>
                <p className="font-bebas text-3xl md:text-4xl tracking-wide uppercase leading-none text-red-500 mt-1">o para registrarte</p>
                <p className="mt-2 text-base text-zinc-400">
                  Con la cámara de tu celular o desde la app Nenes Gym → <b className="text-zinc-200">Entrada</b>
                </p>
              </>
            )}
          </div>

          {/* QR */}
          <div className="shrink-0 w-full max-w-[min(72vw,38vh)] landscape:w-[min(42vw,70vh)] landscape:max-w-none aspect-square">
            {modoManual ? (
              <div className="size-full rounded-3xl border-2 border-dashed border-zinc-700 flex items-center justify-center p-8 text-center">
                <p className="text-xl text-zinc-400">
                  El ingreso con QR está desactivado. Actívalo en el panel del admin → Ingresos → Modo de ingreso.
                </p>
              </div>
            ) : sinConexion ? (
              <div className="size-full rounded-3xl border-2 border-dashed border-amber-500/50 bg-amber-500/5 flex flex-col items-center justify-center gap-4 p-8 text-center">
                <WifiOff className="size-20 text-amber-400" />
                <p className="font-bebas text-5xl tracking-wide uppercase leading-none">Sin internet</p>
                <p className="text-xl text-zinc-300">Por ahora entra con tu <b className="text-white">PIN</b>. El QR vuelve solo cuando regrese la señal.</p>
              </div>
            ) : (
              <div className="size-full rounded-3xl bg-white p-4 shadow-2xl">
                {svg ? (
                  <div className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
                ) : (
                  <div className="size-full animate-pulse rounded-2xl bg-zinc-200" />
                )}
              </div>
            )}
          </div>

          {/* Columna de información */}
          <div className="w-full max-w-xl flex flex-col gap-5 landscape:gap-6">
            <div className="hidden landscape:block">
              {sinConexion ? (
                <>
                  <p className="font-bebas text-6xl tracking-wide uppercase leading-none">Entra con tu PIN</p>
                  <p className="font-bebas text-4xl tracking-wide uppercase leading-none text-amber-400 mt-1">Sin internet por ahora</p>
                </>
              ) : (
                <>
                  <p className="font-bebas text-6xl tracking-wide uppercase leading-none">Escanea para entrar</p>
                  <p className="font-bebas text-4xl tracking-wide uppercase leading-none text-red-500 mt-1">o para registrarte</p>
                </>
              )}
            </div>

            <ol className={`hidden flex-col gap-3 ${sinConexion ? "" : "landscape:flex"}`}>
              {[
                ["Abre la cámara de tu celular", "o la app Nenes Gym → Entrada"],
                ["Apunta a este código", "y toca el enlace que aparece"],
                ["¡Listo!", "Se registra tu ingreso y se abre el torniquete"],
              ].map(([titulo, detalle], i) => (
                <li key={titulo} className="flex items-center gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-600 font-bebas text-2xl">
                    {i + 1}
                  </span>
                  <span className="text-lg leading-tight">
                    <b className="block text-white">{titulo}</b>
                    <span className="text-zinc-400">{detalle}</span>
                  </span>
                </li>
              ))}
            </ol>

            {!modoManual && (
              <div className="flex flex-col items-start gap-2 landscape:border-t border-white/10 landscape:pt-5 portrait:items-center">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    activarSonidoYPantalla()
                    setPin("")
                    setOlvidoPin(false)
                    setTeclado("pin")
                    setPinAbierto(true)
                    tocarTeclado()
                  }}
                  className="flex w-full items-center justify-center gap-3 rounded-2xl bg-red-600 hover:bg-red-700 px-8 py-4 text-xl font-bold shadow-lg shadow-red-600/30"
                >
                  <KeyRound className="size-6" /> {sinConexion ? "Escribir mi PIN" : "¿Sin celular? Entra con tu PIN"}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    activarSonidoYPantalla()
                    setPin("")
                    setOlvidoPin(true)
                    setTeclado("pin")
                    setPinAbierto(true)
                    tocarTeclado()
                  }}
                  className="self-center text-base font-semibold text-zinc-400 underline underline-offset-4 hover:text-white"
                >
                  ¿Olvidaste tu PIN?
                </button>
              </div>
            )}

            <div className="flex flex-col gap-2 rounded-2xl bg-white/5 px-5 py-4 text-base text-zinc-300">
              {horario.length > 0 && (
                <div className="flex items-start gap-3">
                  <Clock className="size-5 shrink-0 text-red-500 mt-0.5" />
                  <div>
                    <b className="text-white">Horario</b>
                    {horario.map((l) => <p key={l}>{l}</p>)}
                  </div>
                </div>
              )}
              <p className="flex items-start gap-3">
                <Repeat className="size-5 shrink-0 text-red-500 mt-0.5" />
                <span>Puedes entrar <b className="text-white">2 veces al día</b>: una en la mañana y otra en la tarde. Solo la primera descuenta un día de tu plan.</span>
              </p>
              <p className="flex items-start gap-3">
                <CreditCard className="size-5 shrink-0 text-red-500 mt-0.5" />
                <span>¿Sin plan activo? Actívalo desde la app o <b className="text-white">habla con el encargado</b>.</span>
              </p>
            </div>
          </div>
        </section>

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
          <p className="font-bebas text-5xl tracking-wide uppercase">
            {teclado === "encargado" ? "Código del encargado" : "Escribe tu PIN"}
          </p>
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
          {teclado === "encargado" ? null : olvidoPin ? (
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
