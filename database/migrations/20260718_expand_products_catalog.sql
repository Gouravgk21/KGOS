CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE quotation_line_items
  DROP CONSTRAINT IF EXISTS quotation_line_items_product_id_fkey;

ALTER TABLE quotation_line_items
  ALTER COLUMN product_id TYPE UUID USING NULL;

DROP TABLE IF EXISTS products;

CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_code TEXT NOT NULL UNIQUE,
  product_name TEXT NOT NULL,
  commercial_name TEXT,
  category TEXT NOT NULL,
  product_family TEXT,
  product_type TEXT,
  description TEXT,
  industry TEXT[] NOT NULL DEFAULT '{}',
  dosage_min NUMERIC,
  dosage_recommended NUMERIC,
  dosage_max NUMERIC,
  dosage_unit TEXT,
  appearance TEXT,
  color TEXT,
  odor TEXT,
  "pH" NUMERIC,
  moisture_max NUMERIC,
  mesh_size TEXT,
  shelf_life_months INTEGER,
  packaging TEXT,
  storage_condition TEXT,
  halal BOOLEAN NOT NULL DEFAULT FALSE,
  kosher BOOLEAN NOT NULL DEFAULT FALSE,
  vegan BOOLEAN NOT NULL DEFAULT FALSE,
  fssai_compliant BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  version TEXT NOT NULL DEFAULT '1.0',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (dosage_min IS NULL OR dosage_min >= 0),
  CHECK (dosage_recommended IS NULL OR dosage_recommended >= 0),
  CHECK (dosage_max IS NULL OR dosage_max >= 0),
  CHECK (dosage_min IS NULL OR dosage_max IS NULL OR dosage_min <= dosage_max),
  CHECK (shelf_life_months IS NULL OR shelf_life_months >= 0)
);

ALTER TABLE quotation_line_items
  ADD CONSTRAINT quotation_line_items_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL;

CREATE INDEX products_category_active_idx ON products (category, active);
CREATE INDEX products_family_idx ON products (product_family);
