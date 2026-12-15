"use client"

import { useState } from "react"
import { Loader2, CheckCircle, Building2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { updateGymSettingsAction } from "@/actions/admin.actions"

interface GymSettingsFormProps {
  initialName: string
  initialGraceDays: number
  initialHorario?: string | null
  initialShellyIp?: string | null
  initialApertura?: number | null
}

export function GymSettingsForm({
  initialName,
  initialGraceDays,
  initialHorario,
  initialShellyIp,
  initialApertura,
}: GymSettingsFormProps) {
  const [name, setName] = useState(initialName)
  const [graceDays, setGraceDays] = useState(String(initialGraceDays))
  const [horario, setHorario] = useState(initialHorario ?? "")
  const [shellyIp, setShellyIp] = useState(initialShellyIp ?? "")
  const [apertura, setApertura] = useState(String(initialApertura ?? 3))
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null)

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMsg(null)
    const result = await updateGymSettingsAction({
      name: name.trim(),
      graceDays: Number(graceDays),
      horario,
      shellyLocalIp: shellyIp,
      aperturaSegundos: Number(apertura),
    })
    setLoading(false)
    if (result?.error) setMsg({ type: "err", text: result.error })
    else setMsg({ type: "ok", text: "Configuración guardada" })
  }

  return (
    <div className="space-y-4">
      {/* Datos del gimnasio */}
      <Card className="p-4 space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="size-4 text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-200">Datos del gimnasio</h3>
        </div>
        <form onSubmit={handleSave} className="space-y-3">
          <Input
            id="gym_name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            label="Nombre del gimnasio"
            placeholder="NENE'S GYM"
          />
          <Input
            id="grace_days"
            type="number"
            min={0}
            max={60}
            value={graceDays}
            onChange={(e) => setGraceDays(e.target.value)}
            label="Días de gracia"
            placeholder="5"
          />
          <p className="text-xs text-zinc-600">
            Días extra que un cliente puede seguir entrando después de que vence su membresía.
          </p>

          <div className="space-y-1.5">
            <label htmlFor="gym_horario" className="text-sm font-medium text-zinc-300">Horario</label>
            <textarea
              id="gym_horario"
              value={horario}
              onChange={(e) => setHorario(e.target.value)}
              rows={3}
              maxLength={300}
              placeholder={"Mañana: 5:00 a. m. – 10:00 a. m.\nTarde: 5:00 p. m. – 9:00 p. m."}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-600"
            />
            <p className="text-xs text-zinc-600">
              Una línea por franja. Se muestra en la tablet de la entrada.
            </p>
          </div>

          <Input
            id="apertura_segundos"
            type="number"
            min={1}
            max={15}
            value={apertura}
            onChange={(e) => setApertura(e.target.value)}
            label="Tiempo de apertura del torniquete (segundos)"
            placeholder="3"
          />
          <p className="text-xs text-zinc-600">
            Cuánto tiempo queda libre el brazo para pasar. Si se vuelve a trabar antes de pasar, súbelo.
          </p>

          <Input
            id="shelly_ip"
            value={shellyIp}
            onChange={(e) => setShellyIp(e.target.value)}
            label="IP fija del torniquete (opcional)"
            placeholder="Automática"
            inputMode="decimal"
          />
          <p className="text-xs text-zinc-600">
            Para abrir sin internet. Si la dejas vacía, la tablet usa la que informa el Shelly.
          </p>

          {msg && (
            <p
              className={`text-sm px-3 py-2 rounded-lg flex items-start gap-2 ${
                msg.type === "ok"
                  ? "bg-green-500/10 border border-green-500/20 text-green-400"
                  : "bg-red-500/10 border border-red-500/20 text-red-400"
              }`}
            >
              {msg.type === "ok" && <CheckCircle className="size-4 mt-0.5 shrink-0" />}
              {msg.text}
            </p>
          )}
          <Button
            type="submit"
            disabled={loading || !name.trim()}
            className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold h-10"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : "Guardar"}
          </Button>
        </form>
      </Card>
    </div>
  )
}
