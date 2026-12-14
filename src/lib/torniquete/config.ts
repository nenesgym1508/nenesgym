import "server-only"

/**
 * Configuración del torniquete. Todo sale de variables de entorno del servidor
 * (Vercel → Settings → Environment Variables); nada de esto llega al navegador.
 *
 * - TORNIQUETE_QR_SECRET: secreto largo y aleatorio para firmar el QR de la tablet.
 * - TORNIQUETE_KIOSK_CODE: código que se escribe UNA vez en la tablet para
 *   autorizarla como lector de la entrada.
 * - SHELLY_CLOUD_SERVER: "Dirección del servidor" de la app Shelly
 *   (p. ej. https://shelly-123-eu.shelly.cloud).
 * - SHELLY_AUTH_KEY: "Clave de autorización de la nube" de la app Shelly.
 * - SHELLY_DEVICE_ID: ID del Shelly (app → dispositivo → Información).
 */
function read(name: string): string | undefined {
  const v = process.env[name]?.replace(/^﻿/, "").trim()
  return v ? v : undefined
}

export function torniqueteConfig() {
  return {
    qrSecret: read("TORNIQUETE_QR_SECRET"),
    kioskCode: read("TORNIQUETE_KIOSK_CODE"),
    shellyServer: read("SHELLY_CLOUD_SERVER")?.replace(/\/+$/, ""),
    shellyAuthKey: read("SHELLY_AUTH_KEY"),
    shellyDeviceId: read("SHELLY_DEVICE_ID"),
  }
}

/**
 * Cuánto vive el QR de la tablet. Corto, para que una foto deje de servir
 * pronto, pero con margen para quien lo escanea con la cámara del celular y
 * antes tiene que iniciar sesión.
 * La tablet pide uno nuevo cada QR_REFRESH_SECONDS, así que siempre queda
 * margen para que el socio lo escanee y el celular lo mande.
 */
export const QR_TTL_SECONDS = 180
export const QR_REFRESH_SECONDS = 60

/**
 * Re-ingreso en el mismo turno (salió al carro y vuelve): se abre sin gastar
 * otro ingreso, pero solo si pasó este tiempo desde que el torniquete le abrió.
 * Evita que alguien pase y le devuelva el celular a otro por encima del brazo.
 */
export const REENTRY_MIN_MINUTES = 10

/**
 * La cámara de la tablet ve el mismo QR varias veces seguidas. Si al socio ya
 * se le abrió hace menos de esto, no se manda otra orden ni se registra nada.
 */
export const DUPLICATE_SCAN_SECONDS = 15
