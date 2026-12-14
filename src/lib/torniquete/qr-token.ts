import "server-only"
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { QR_TTL_SECONDS } from "./config"

/**
 * QR que muestra la tablet de la entrada: "NGK1.<expira (unix s)>.<nonce>.<firma>".
 * La firma es HMAC-SHA256 con TORNIQUETE_QR_SECRET: nadie puede fabricar uno, y
 * vence en segundos, así que una foto del QR no sirve después desde la casa.
 *
 * El socio lo escanea con su celular (sesión iniciada en la app) y su propio
 * plan es el que se revisa: el QR solo prueba que está frente al torniquete.
 */
const PREFIX = "NGK1"

function sign(secret: string, payload: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url")
}

export function createKioskToken(secret: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + QR_TTL_SECONDS
  const nonce = randomBytes(6).toString("base64url")
  const payload = `${PREFIX}.${exp}.${nonce}`
  return { token: `${payload}.${sign(secret, payload)}`, expiresAt: exp * 1000 }
}

export type QrCheck = { ok: true } | { ok: false; reason: "MALFORMED" | "BAD_SIGNATURE" | "EXPIRED" }

/** Acepta el token solo o la URL completa que lo lleva en `?t=`. */
export function extraerToken(valor: string): string {
  const v = valor.trim()
  if (v.startsWith(`${PREFIX}.`)) return v
  try {
    return new URL(v).searchParams.get("t")?.trim() ?? ""
  } catch {
    return ""
  }
}

export function verifyKioskToken(secret: string, token: string, now = Date.now()): QrCheck {
  const parts = token.split(".")
  if (parts.length !== 4 || parts[0] !== PREFIX) return { ok: false, reason: "MALFORMED" }
  const [, expStr, nonce, sig] = parts
  if (!/^\d{1,12}$/.test(expStr) || !/^[A-Za-z0-9_-]{4,32}$/.test(nonce)) return { ok: false, reason: "MALFORMED" }

  const expected = Buffer.from(sign(secret, `${PREFIX}.${expStr}.${nonce}`))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return { ok: false, reason: "BAD_SIGNATURE" }
  }
  if (Number(expStr) * 1000 < now) return { ok: false, reason: "EXPIRED" }
  return { ok: true }
}
