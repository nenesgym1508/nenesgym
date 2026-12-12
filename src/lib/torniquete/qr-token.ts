import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import { QR_TTL_SECONDS } from "./config"

/**
 * QR de entrada: "NG1.<clientId>.<expira (unix s)>.<firma>".
 * La firma es HMAC-SHA256 con TORNIQUETE_QR_SECRET, así que no se puede
 * fabricar uno para otra persona ni alargarle la vida a uno viejo.
 */
const PREFIX = "NG1"
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function sign(secret: string, payload: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url")
}

export function createQrToken(secret: string, clientId: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + QR_TTL_SECONDS
  const payload = `${PREFIX}.${clientId}.${exp}`
  return { token: `${payload}.${sign(secret, payload)}`, expiresAt: exp * 1000 }
}

export type QrCheck =
  | { ok: true; clientId: string }
  | { ok: false; reason: "MALFORMED" | "BAD_SIGNATURE" | "EXPIRED" }

export function verifyQrToken(secret: string, token: string, now = Date.now()): QrCheck {
  const parts = token.trim().split(".")
  if (parts.length !== 4 || parts[0] !== PREFIX) return { ok: false, reason: "MALFORMED" }
  const [, clientId, expStr, sig] = parts
  if (!UUID_RE.test(clientId) || !/^\d{1,12}$/.test(expStr)) return { ok: false, reason: "MALFORMED" }

  const expected = Buffer.from(sign(secret, `${PREFIX}.${clientId}.${expStr}`))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return { ok: false, reason: "BAD_SIGNATURE" }
  }
  if (Number(expStr) * 1000 < now) return { ok: false, reason: "EXPIRED" }
  return { ok: true, clientId }
}
