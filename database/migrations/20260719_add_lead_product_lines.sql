-- Per-product quantity and pricing for CRM leads.
CREATE TABLE IF NOT EXISTS public.lead_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id bigint NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity numeric(15,3) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  quantity_unit text NOT NULL DEFAULT 'kg',
  unit_price numeric(15,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  currency char(3) NOT NULL DEFAULT 'INR',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lead_products_lead_product_key UNIQUE (lead_id, product_id)
);

CREATE INDEX IF NOT EXISTS lead_products_lead_idx ON public.lead_products(lead_id);
CREATE INDEX IF NOT EXISTS lead_products_product_idx ON public.lead_products(product_id);

ALTER TABLE public.lead_products ENABLE ROW LEVEL SECURITY;
