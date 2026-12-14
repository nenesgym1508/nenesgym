import "server-only"
import { createHash, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { torniqueteConfig } from "./config"

/**
 * La tablet de la entrada no inicia sesión con ninguna cuenta: si quedara con
 * la sesión del admin, cualquiera en la recepción tendría el panel en la mano.
 * Se autoriza una sola vez escribiendo TORNIQUETE_KIOSK_CODE y queda una cookie
 * httpOnly de un año. Cambiar el código en Vercel desautoriza todas las tablets.
 */
export const KIOSK_COOKIE = "ng_kiosk"
const ONE_YEAR = 60 * 60 * 24 * 365

function huella(code: string) {
  return createHash("sha256").update(`nenesgym-kiosk:${code}`).digest("base64url")
}

function iguales(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export async function isKioskAuthorized(): Promise<boolean> {
  const { kioskCode } = torniqueteConfig()
  if (!kioskCode) return false
  const value = (await cookies()).get(KIOSK_COOKIE)?.value
  return !!value && iguales(value, huella(kioskCode))
}

/** Solo en Server Actions o Route Handlers (escribe cookie). */
export async function authorizeKiosk(code: string): Promise<boolean> {
  const { kioskCode } = torniqueteConfig()
  if (!kioskCode || !iguales(code.trim(), kioskCode)) return false
  await ponerCookie(kioskCode)
  return true
}

/**
 * Para quien ya demostró ser admin con su sesión: no hace falta el código.
 * Quien llama DEBE haber verificado el rol antes.
 */
export async function authorizeKioskAsAdmin(): Promise<boolean> {
  const { kioskCode } = torniqueteConfig()
  if (!kioskCode) return false
  await ponerCookie(kioskCode)
  return true
}

async function ponerCookie(kioskCode: string) {
  ;(await cookies()).set(KIOSK_COOKIE, huella(kioskCode), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ONE_YEAR,
  })
}
