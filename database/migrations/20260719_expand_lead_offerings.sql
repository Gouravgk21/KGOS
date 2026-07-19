ALTER TABLE lead_products
  ALTER COLUMN product_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS formulation_id uuid,
  ADD COLUMN IF NOT EXISTS custom_solution_name text;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lead_products_formulation_id_fkey') THEN
    ALTER TABLE lead_products
      ADD CONSTRAINT lead_products_formulation_id_fkey
      FOREIGN KEY (formulation_id) REFERENCES formulations(id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lead_products_one_offering_source') THEN
    ALTER TABLE lead_products
      ADD CONSTRAINT lead_products_one_offering_source
      CHECK (num_nonnulls(product_id, formulation_id, custom_solution_name) = 1);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS lead_products_formulation_idx ON lead_products(formulation_id);
CREATE UNIQUE INDEX IF NOT EXISTS lead_products_lead_formulation_key
  ON lead_products(lead_id, formulation_id) WHERE formulation_id IS NOT NULL;
