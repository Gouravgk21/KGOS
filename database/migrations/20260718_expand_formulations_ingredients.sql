CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE formulation_ingredients DROP CONSTRAINT IF EXISTS formulation_ingredients_formulation_id_fkey;
ALTER TABLE formulation_ingredients DROP CONSTRAINT IF EXISTS formulation_ingredients_ingredient_id_fkey;
ALTER TABLE formulation_ingredients DROP CONSTRAINT IF EXISTS formulation_ingredients_pkey;
ALTER TABLE supplier_ingredients DROP CONSTRAINT IF EXISTS supplier_ingredients_ingredient_id_fkey;
ALTER TABLE supplier_ingredients DROP CONSTRAINT IF EXISTS supplier_ingredients_pkey;
ALTER TABLE batch_records DROP CONSTRAINT IF EXISTS batch_records_formulation_id_fkey;
ALTER TABLE sample_requests DROP CONSTRAINT IF EXISTS sample_requests_formulation_id_fkey;

ALTER TABLE formulations RENAME TO formulations_legacy;
ALTER TABLE ingredients RENAME TO ingredients_legacy;

ALTER TABLE formulation_ingredients ALTER COLUMN formulation_id TYPE UUID USING NULL;
ALTER TABLE formulation_ingredients ALTER COLUMN ingredient_id TYPE UUID USING NULL;
ALTER TABLE supplier_ingredients ALTER COLUMN ingredient_id TYPE UUID USING NULL;
ALTER TABLE batch_records ALTER COLUMN formulation_id TYPE UUID USING NULL;
ALTER TABLE sample_requests ALTER COLUMN formulation_id TYPE UUID USING NULL;

CREATE TABLE formulations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  formulation_code TEXT NOT NULL UNIQUE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  formulation_name TEXT NOT NULL,
  application TEXT,
  application_category TEXT,
  industry TEXT,
  process TEXT,
  version TEXT NOT NULL DEFAULT '1.0',
  customer_type TEXT,
  hydration_temperature NUMERIC,
  processing_temperature NUMERIC,
  mixing_speed_rpm INTEGER,
  hydration_time_min INTEGER,
  "pH_min" NUMERIC,
  "pH_max" NUMERIC,
  dosage_min NUMERIC,
  dosage_recommended NUMERIC,
  dosage_max NUMERIC,
  dosage_unit TEXT,
  shelf_life_months INTEGER,
  storage TEXT,
  remarks TEXT,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (hydration_time_min IS NULL OR hydration_time_min >= 0),
  CHECK (mixing_speed_rpm IS NULL OR mixing_speed_rpm >= 0),
  CHECK ("pH_min" IS NULL OR "pH_max" IS NULL OR "pH_min" <= "pH_max"),
  CHECK (dosage_min IS NULL OR dosage_max IS NULL OR dosage_min <= dosage_max),
  CHECK (shelf_life_months IS NULL OR shelf_life_months >= 0)
);

INSERT INTO formulations (
  formulation_code, formulation_name, application, version, remarks, status, created_at, updated_at
)
SELECT
  'FORM-' || lpad(id::text, 4, '0'),
  name,
  target_application,
  version::text,
  concat_ws(E'\n', description, notes),
  status,
  created_at AT TIME ZONE 'UTC',
  updated_at AT TIME ZONE 'UTC'
FROM formulations_legacy;

CREATE TABLE ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_code TEXT NOT NULL UNIQUE,
  ingredient_name TEXT NOT NULL,
  common_name TEXT,
  "INS_number" TEXT,
  "E_number" TEXT,
  "CAS_number" TEXT,
  ingredient_category TEXT,
  source TEXT,
  botanical_source TEXT,
  specification TEXT,
  food_grade BOOLEAN NOT NULL DEFAULT FALSE,
  pharma_grade BOOLEAN NOT NULL DEFAULT FALSE,
  industrial_grade BOOLEAN NOT NULL DEFAULT FALSE,
  mesh_size TEXT,
  viscosity TEXT,
  gel_strength TEXT,
  moisture NUMERIC,
  ash NUMERIC,
  "pH" TEXT,
  color TEXT,
  odor TEXT,
  supplier TEXT,
  country_origin TEXT,
  "FSSAI_status" TEXT,
  "FDA_status" TEXT,
  "EFSA_status" TEXT,
  halal BOOLEAN NOT NULL DEFAULT FALSE,
  kosher BOOLEAN NOT NULL DEFAULT FALSE,
  vegan BOOLEAN NOT NULL DEFAULT FALSE,
  allergen BOOLEAN NOT NULL DEFAULT FALSE,
  storage TEXT,
  shelf_life_months INTEGER,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (moisture IS NULL OR moisture >= 0),
  CHECK (ash IS NULL OR ash >= 0),
  CHECK (shelf_life_months IS NULL OR shelf_life_months >= 0)
);

INSERT INTO ingredients (
  ingredient_code, ingredient_name, ingredient_category, specification,
  food_grade, "FSSAI_status", created_at
)
SELECT
  'ING-' || lpad(id::text, 4, '0'),
  name,
  category,
  coalesce(supplier_specification, nullif(properties::text, '{}')),
  TRUE,
  regulatory_status,
  created_at AT TIME ZONE 'UTC'
FROM ingredients_legacy;

DROP TABLE formulations_legacy;
DROP TABLE ingredients_legacy;

ALTER TABLE formulation_ingredients
  ADD CONSTRAINT formulation_ingredients_pkey PRIMARY KEY (formulation_id, ingredient_id),
  ADD CONSTRAINT formulation_ingredients_formulation_id_fkey FOREIGN KEY (formulation_id) REFERENCES formulations(id) ON DELETE CASCADE,
  ADD CONSTRAINT formulation_ingredients_ingredient_id_fkey FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE RESTRICT;

ALTER TABLE supplier_ingredients
  ADD CONSTRAINT supplier_ingredients_pkey PRIMARY KEY (supplier_id, ingredient_id),
  ADD CONSTRAINT supplier_ingredients_ingredient_id_fkey FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE;

ALTER TABLE batch_records
  ADD CONSTRAINT batch_records_formulation_id_fkey FOREIGN KEY (formulation_id) REFERENCES formulations(id) ON DELETE SET NULL;

ALTER TABLE sample_requests
  ADD CONSTRAINT sample_requests_formulation_id_fkey FOREIGN KEY (formulation_id) REFERENCES formulations(id) ON DELETE SET NULL;

CREATE INDEX formulations_product_idx ON formulations (product_id);
CREATE INDEX formulations_status_idx ON formulations (status);
CREATE INDEX ingredients_category_idx ON ingredients (ingredient_category);
