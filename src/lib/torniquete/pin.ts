/**
 * Reglas del PIN de entrada (migración 048). Se usa en el servidor y en el
 * formulario del socio, por eso no importa nada exclusivo del servidor.
 */
export const PIN_LENGTH = 6

const SECUENCIAS = new Set([
  "012345", "123456", "234567", "345678", "456789",
  "987654", "876543", "765432", "654321", "543210",
])

/** null si el PIN sirve; si no, el motivo para mostrárselo al socio. */
export function problemaConPin(pin: string): string | null {
  if (!/^\d{6}$/.test(pin)) return "El PIN debe tener exactamente 6 números."
  if (/^(\d)\1{5}$/.test(pin)) return "No uses el mismo número repetido."
  if (SECUENCIAS.has(pin)) return "No uses números seguidos como 123456."
  return null
}
