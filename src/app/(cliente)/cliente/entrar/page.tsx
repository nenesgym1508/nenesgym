import { EscanearEntrada } from "@/components/torniquete/escanear-entrada"

export const dynamic = "force-dynamic"

/**
 * El socio escanea el QR de la tablet de la entrada. Llega aquí de dos formas:
 * desde Entrada → "Escanear para entrar" (lector dentro de la app), o con la
 * cámara normal del celular, que abre esta página con el código en `?t=`.
 */
export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams
  return <EscanearEntrada tokenInicial={typeof t === "string" ? t : null} />
}
