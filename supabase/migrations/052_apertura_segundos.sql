-- ============================================================================
-- 052 — Cuánto tiempo queda libre el torniquete al abrir.
--
-- El Shelly "toca" la entrada de la placa durante este tiempo. Con 1 s el
-- brazo se volvía a trabar antes de que la persona alcanzara a pasar.
-- Lo ajusta el admin en Más (1 a 15 s).
-- ============================================================================

ALTER TABLE public.gyms
  ADD COLUMN IF NOT EXISTS apertura_segundos smallint NOT NULL DEFAULT 3
  CHECK (apertura_segundos BETWEEN 1 AND 15);
