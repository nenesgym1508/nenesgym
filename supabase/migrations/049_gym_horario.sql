-- ============================================================================
-- 049 — Horario del gimnasio (texto libre, una línea por franja).
-- Lo edita el admin en Más → Datos del gimnasio y se muestra en la tablet de
-- la entrada. Texto libre a propósito: cada gimnasio lo escribe a su manera
-- ("Lunes a sábado", festivos, etc.).
-- ============================================================================
ALTER TABLE public.gyms
  ADD COLUMN IF NOT EXISTS horario text
  CHECK (horario IS NULL OR char_length(horario) <= 300);

UPDATE public.gyms
SET horario = E'Mañana: 5:00 a. m. – 10:00 a. m.\nTarde: 5:00 p. m. – 9:00 p. m.'
WHERE horario IS NULL;
