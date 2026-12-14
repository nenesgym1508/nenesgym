-- ============================================================================
-- 050 — Torniquete sin internet.
--
-- Si se cae el internet del gym, la tablet sigue dejando entrar con PIN usando
-- su última copia de los miembros y le abre al Shelly por el Wi-Fi del local.
-- Cuando vuelve la señal, manda las entradas con la hora real en que pasaron.
--
-- 1) check_in_client_at(p_client_id, p_source, p_at): la lógica de
--    check_in_client (046) pero para un momento dado. check_in_client pasa a
--    ser un envoltorio con now(), para que las dos no se separen.
-- 2) turnstile_events: offline (vino de la tablet sin internet), offline_id
--    (id que inventa la tablet: si reenvía, no se duplica) y sync_result (lo
--    que dijo el servidor al sincronizar).
-- 3) gyms.shelly_local_ip: IP fija del Shelly en la red del gym (opcional; si
--    no está, se usa la que informa la nube de Shelly).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.check_in_client_at(p_client_id uuid, p_source text, p_at timestamptz)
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

  IF p_at IS NULL OR p_at > now() + interval '5 minutes' OR p_at < now() - interval '7 days' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'BAD_TIME',
      'message', 'Hora de ingreso no válida.');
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

  v_today   := (p_at at time zone v_gym.timezone)::date;
  v_session := CASE WHEN extract(hour from (p_at at time zone v_gym.timezone)) < 14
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

REVOKE ALL ON FUNCTION public.check_in_client_at(uuid, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_in_client_at(uuid, text, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.check_in_client(p_client_id uuid, p_source text)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.check_in_client_at(p_client_id, p_source, now());
$$;

REVOKE ALL ON FUNCTION public.check_in_client(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_in_client(uuid, text) TO service_role;

ALTER TABLE public.turnstile_events
  ADD COLUMN IF NOT EXISTS offline boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS offline_id text,
  ADD COLUMN IF NOT EXISTS sync_result text;

CREATE UNIQUE INDEX IF NOT EXISTS turnstile_events_offline_id_key
  ON public.turnstile_events (offline_id) WHERE offline_id IS NOT NULL;

ALTER TABLE public.gyms
  ADD COLUMN IF NOT EXISTS shelly_local_ip text
  CHECK (shelly_local_ip IS NULL OR shelly_local_ip ~ '^(10|172|192)\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$');
