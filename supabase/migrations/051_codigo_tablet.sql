-- ============================================================================
-- 051 — Código de la tablet del torniquete, editable por el admin.
--
-- Antes vivía solo en Vercel (TORNIQUETE_KIOSK_CODE). Ahora el admin lo ve y
-- lo cambia en Más. Va en una tabla aparte, con RLS y sin políticas: solo el
-- servidor (service_role) la lee; un miembro no puede consultarla.
-- Mientras la tabla no tenga fila se usa la variable de Vercel.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.gym_kiosk (
  gym_id     uuid PRIMARY KEY REFERENCES public.gyms(id) ON DELETE CASCADE,
  code       text NOT NULL CHECK (code ~ '^[0-9]{6}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.gym_kiosk ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gym_kiosk FROM anon, authenticated;
