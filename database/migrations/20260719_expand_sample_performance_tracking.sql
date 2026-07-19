-- Product-level sample lifecycle tracking for CRM leads.
ALTER TABLE public.sample_requests
  ADD COLUMN IF NOT EXISTS product_id uuid,
  ADD COLUMN IF NOT EXISTS quantity_unit text NOT NULL DEFAULT 'g',
  ADD COLUMN IF NOT EXISTS testing_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS result_recorded_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'sample_requests_product_id_fkey') THEN
    ALTER TABLE public.sample_requests
      ADD CONSTRAINT sample_requests_product_id_fkey
      FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS sample_requests_product_idx ON public.sample_requests(product_id);
