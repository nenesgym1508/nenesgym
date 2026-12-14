import type { Metadata } from "next"
import { isKioskAuthorized } from "@/lib/torniquete/kiosk-auth"
import { getAuthenticatedSession } from "@/lib/auth/session"
import { ActivarKiosco } from "@/components/torniquete/activar-kiosco"
import { KioscoTorniquete } from "@/components/torniquete/kiosco-torniquete"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Torniquete · NENE'S GYM",
  robots: { index: false, follow: false },
}

/**
 * Pantalla de la tablet de la entrada. No usa sesión de usuario: la tablet se
 * autoriza una vez con el código del kiosco (ver lib/torniquete/kiosk-auth).
 */
export default async function TorniquetePage() {
  const autorizada = await isKioskAuthorized()
  if (autorizada) return <KioscoTorniquete />
  // Con la sesión del admin abierta no se pide el código: se activa sola.
  const session = await getAuthenticatedSession()
  return <ActivarKiosco esAdmin={session?.profile?.role === "admin"} />
}
