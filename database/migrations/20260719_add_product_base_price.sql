-- Default commercial reference price for catalog products.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS base_price_per_kg numeric(15,2) NOT NULL DEFAULT 750.00;

UPDATE public.products
SET base_price_per_kg = 750.00
WHERE base_price_per_kg IS DISTINCT FROM 750.00;
