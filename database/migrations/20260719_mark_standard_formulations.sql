ALTER TABLE public.formulations
  ADD COLUMN IF NOT EXISTS is_standard boolean NOT NULL DEFAULT false;

UPDATE public.formulations
SET is_standard = true
WHERE is_standard = false;
