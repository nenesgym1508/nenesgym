-- ============================================================================
-- 046 — Torniquete de la entrada (AccessPRO AP1000HD + Shelly 1 Mini Gen3).
--
-- El socio muestra un QR que cambia cada pocos segundos en su app; la tablet de
-- la entrada lo lee y el servidor decide: si el plan está vigente registra la
-- asistencia y le manda al Shelly la orden de abrir. El Shelly "toca" la entrada
-- SW de la placa del torniquete durante 1 s, igual que un lector de tarjetas.
--
-- 1) check_in_client(p_client_id, p_source): la MISMA lógica de
--    process_client_check_in (043), pero para un socio dado. La llama el
--    servidor con la service_role (nunca un usuario). process_client_check_in()
--    pasa a ser un envoltorio, para que las dos puertas de entrada no se
--    separen con el tiempo.
-- 2) turnstile_events: bitácora de cada intento en el torniquete (abrió o no y
--    por qué). El admin la lee; nadie la escribe salvo el servidor.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.check_in_client(p_client_id uuid, p_source text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gym         public.gyms%rowtype;
  v_client      public.clients%rowtype;
  v_mem         public.memberships%rowtype;
  v_today       date;
  v_session     text;
  v_status      public.membership_status;
  v_remaining   int;
  v_today_count int;
  v_used_after  int;
BEGIN
  IF p_source NOT IN ('client_self', 'qr') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'BAD_SOURCE',
      'message', 'Origen de ingreso no válido.');
  END IF;

  SELECT c.* INTO v_client FROM public.clients c WHERE c.id = p_client_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NOT_A_MEMBER',
      'message', 'No perteneces a ningún gimnasio.');
  END IF;

  SELECT * INTO v_gym FROM public.gyms WHERE id = v_client.gym_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NO_GYM',
      'message', 'Gimnasio no encontrado.');
  END IF;

  v_today   := (now() at time zone v_gym.timezone)::date;
  v_session := CASE WHEN extract(hour from (now() at time zone v_gym.timezone)) < 14
                    THEN 'am' ELSE 'pm' END;

  SELECT count(*) INTO v_today_count
  FROM public.attendance
  WHERE client_id = v_client.id
    AND check_in_date = v_today;

  IF v_today_count >= 2 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'MAX_DAILY_EXCEEDED',
      'message', 'Ya completaste tus 2 ingresos permitidos por día (Turno Mañana y Turno Tarde).');
  END IF;

  SELECT * INTO v_mem
  FROM public.memberships m
  WHERE m.client_id = v_client.id
    AND m.gym_id    = v_gym.id
    AND m.status   <> 'cancelled'
  ORDER BY m.end_date DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NO_MEMBERSHIP',
      'message', 'No tienes una membresía activa.');
  END IF;

  v_status := public.membership_effective_status(v_mem, v_today);

  -- El segundo turno del día no gasta día (043): no se bloquea por "sin días".
  IF v_status = 'exhausted' AND v_today_count = 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NO_DAYS',
      'message', 'No tienes días disponibles.');
  END IF;

  IF v_status = 'expired' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'EXPIRED',
      'message', 'Tu membresía está vencida.');
  END IF;

  IF v_status = 'cancelled' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'CANCELLED',
      'message', 'Tu membresía fue cancelada.');
  END IF;

  BEGIN
    INSERT INTO public.attendance (gym_id, client_id, membership_id, check_in_date, source, session)
    VALUES (v_gym.id, v_client.id, v_mem.id, v_today, p_source, v_session);
  EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('ok', false, 'code', 'ALREADY_THIS_SESSION',
      'message', 'Ya registraste tu ingreso del turno de la '
        || CASE WHEN v_session = 'am' THEN 'mañana. Podrás registrar tu segundo ingreso en el turno de la tarde.' ELSE 'tarde. Ya no dispones de más turnos por hoy.' END);
  END;

  v_used_after := v_mem.used_days;
  IF v_today_count = 0 THEN
    UPDATE public.memberships
    SET used_days = used_days + 1, updated_at = now()
    WHERE id = v_mem.id;
    v_used_after := v_used_after + 1;
  END IF;

  v_remaining := greatest(0, v_mem.total_days - v_used_after);

  RETURN jsonb_build_object('ok', true, 'remaining_days', v_remaining);
END;
$$;

-- Solo el servidor (service_role). Un socio no puede registrar a otro.
REVOKE ALL ON FUNCTION public.check_in_client(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_in_client(uuid, text) TO service_role;

-- El botón "Registrar ingreso" de la app sigue igual, ahora por la misma lógica.
CREATE OR REPLACE FUNCTION public.process_client_check_in()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user      uuid := auth.uid();
  v_client_id uuid;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'UNAUTHENTICATED',
      'message', 'Debes iniciar sesión.');
  END IF;

  SELECT c.id INTO v_client_id FROM public.clients c WHERE c.profile_id = v_user;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NOT_A_MEMBER',
      'message', 'No perteneces a ningún gimnasio.');
  END IF;

  RETURN public.check_in_client(v_client_id, 'client_self');
END;
$$;

-- ---------------------------------------------------------------------------
-- Bitácora del torniquete
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.turnstile_events (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id     uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  -- NULL cuando abre el admin a mano o el QR no se pudo leer.
  client_id  uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  -- 'qr' (socio en la tablet) | 'admin' (botón "Abrir torniquete")
  source     text NOT NULL CHECK (source IN ('qr', 'admin')),
  -- Código del resultado: OK, REENTRY, EXPIRED, NO_DAYS, BAD_QR, DEVICE_ERROR…
  result     text NOT NULL,
  opened     boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS turnstile_events_gym_created_idx
  ON public.turnstile_events (gym_id, created_at DESC);
CREATE INDEX IF NOT EXISTS turnstile_events_client_created_idx
  ON public.turnstile_events (client_id, created_at DESC);

ALTER TABLE public.turnstile_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_select_turnstile_events" ON public.turnstile_events;
CREATE POLICY "admin_select_turnstile_events" ON public.turnstile_events
  FOR SELECT
  USING (gym_id = (SELECT public.current_gym_id()) AND (SELECT public.is_admin()));

-- Lección de la 038: hay que nombrar a `anon`. Escribe solo la service_role.
REVOKE ALL ON public.turnstile_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.turnstile_events TO authenticated;
