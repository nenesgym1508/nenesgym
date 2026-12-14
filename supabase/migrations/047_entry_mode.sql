-- ============================================================================
-- 047 — Modo de ingreso del gimnasio.
--
-- 'manual': como siempre, el socio registra su ingreso con el botón de la app.
-- 'qr':     el ingreso es por el torniquete (la tablet muestra el QR y el socio
--           lo escanea). El botón de la app se oculta y el servidor lo rechaza.
-- El admin lo cambia desde Ingresos. Arranca en 'manual'.
-- ============================================================================
ALTER TABLE public.gyms
  ADD COLUMN IF NOT EXISTS entry_mode text NOT NULL DEFAULT 'manual'
  CHECK (entry_mode IN ('manual', 'qr'));
