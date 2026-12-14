-- ============================================================================
-- 048 — PIN de entrada para la tablet del torniquete.
--
-- Cada socio tiene un PIN de 6 dígitos, único en el gimnasio, para entrar sin
-- celular. Se genera al azar al crear el socio (y para los que ya existían).
-- El socio lo ve en su Inicio y puede cambiarlo; el cambio pasa siempre por el
-- servidor (service_role), que valida que no sea fácil ni esté en uso y limita
-- los intentos. Un socio no puede cambiarlo directo aunque `clients_own_update`
-- le deje editar su fila: lo impide el trigger de abajo.
-- ============================================================================

ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS entry_pin text;

ALTER TABLE public.clients DROP CONSTRAINT IF EXISTS clients_entry_pin_format;
ALTER TABLE public.clients ADD CONSTRAINT clients_entry_pin_format
  CHECK (entry_pin IS NULL OR entry_pin ~ '^[0-9]{6}$');

CREATE UNIQUE INDEX IF NOT EXISTS clients_gym_entry_pin_uq
  ON public.clients (gym_id, entry_pin)
  WHERE entry_pin IS NOT NULL;

-- PIN al azar que no tenga nadie del gimnasio y no sea fácil (000000, 123456…).
CREATE OR REPLACE FUNCTION public.generate_entry_pin(p_gym_id uuid)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  v_pin text;
BEGIN
  LOOP
    v_pin := lpad((floor(random() * 1000000))::int::text, 6, '0');
    CONTINUE WHEN v_pin ~ '^(\d)\1{5}$'
               OR v_pin IN ('012345','123456','234567','345678','456789',
                            '987654','876543','765432','654321','543210');
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.clients WHERE gym_id = p_gym_id AND entry_pin = v_pin
    );
  END LOOP;
  RETURN v_pin;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_entry_pin(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.clients_entry_pin_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.entry_pin IS NULL OR coalesce(auth.role(), '') <> 'service_role' THEN
      NEW.entry_pin := public.generate_entry_pin(NEW.gym_id);
    END IF;
  ELSIF NEW.entry_pin IS DISTINCT FROM OLD.entry_pin
        AND coalesce(auth.role(), '') NOT IN ('service_role', '') THEN
    -- '' = conexión directa (SQL Editor / migraciones), no una petición de la app.
    RAISE EXCEPTION 'El PIN de entrada solo se cambia desde la app.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS clients_entry_pin_guard ON public.clients;
CREATE TRIGGER clients_entry_pin_guard
  BEFORE INSERT OR UPDATE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.clients_entry_pin_guard();

-- Los socios que ya existían.
UPDATE public.clients
SET entry_pin = public.generate_entry_pin(gym_id)
WHERE entry_pin IS NULL;

-- Intentos de cambiar el PIN (para limitar cuántos se prueban por hora).
CREATE TABLE IF NOT EXISTS public.entry_pin_changes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id  uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  ok         boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS entry_pin_changes_client_created_idx
  ON public.entry_pin_changes (client_id, created_at DESC);
ALTER TABLE public.entry_pin_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.entry_pin_changes FROM PUBLIC, anon, authenticated;

-- La bitácora del torniquete distingue entradas con PIN.
ALTER TABLE public.turnstile_events DROP CONSTRAINT IF EXISTS turnstile_events_source_check;
ALTER TABLE public.turnstile_events ADD CONSTRAINT turnstile_events_source_check
  CHECK (source IN ('qr', 'admin', 'pin'));
