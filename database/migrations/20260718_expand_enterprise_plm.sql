-- KGOS enterprise PLM/R&D catalog expansion.
-- Additive migration: preserves all existing product, formulation, ingredient,
-- supplier, CRM, manufacturing, and document-intelligence records.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

BEGIN;

-- Master taxonomies ---------------------------------------------------------
CREATE TABLE industries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  industry_code TEXT NOT NULL UNIQUE,
  industry_name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  industry_id UUID NOT NULL REFERENCES industries(id) ON DELETE RESTRICT,
  application_code TEXT NOT NULL UNIQUE,
  application_name TEXT NOT NULL,
  description TEXT,
  metadata JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (industry_id, application_name)
);

CREATE TABLE ingredient_functions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  function_code TEXT NOT NULL UNIQUE,
  function_name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE certifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certification_code TEXT NOT NULL UNIQUE,
  certification_name TEXT NOT NULL UNIQUE,
  issuing_authority TEXT,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE regulatory_authorities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  authority_code TEXT NOT NULL UNIQUE,
  authority_name TEXT NOT NULL UNIQUE,
  jurisdiction TEXT,
  website TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE specification_parameters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parameter_code TEXT NOT NULL UNIQUE,
  parameter_name TEXT NOT NULL UNIQUE,
  data_type TEXT NOT NULL DEFAULT 'NUMERIC' CHECK (data_type IN ('NUMERIC', 'TEXT', 'BOOLEAN')),
  default_unit TEXT,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Expand commercial products ------------------------------------------------
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS brand TEXT,
  ADD COLUMN IF NOT EXISTS product_status TEXT NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS solubility TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE products SET is_active = active;

CREATE TABLE product_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE RESTRICT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (product_id, application_id)
);

-- Application-specific dose is canonical here, rather than duplicated on the
-- product/application bridge. Product-level dose columns remain for legacy UI.
CREATE TABLE dosage_library (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  formulation_id UUID REFERENCES formulations(id) ON DELETE CASCADE,
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE RESTRICT,
  industry_id UUID NOT NULL REFERENCES industries(id) ON DELETE RESTRICT,
  minimum_dose NUMERIC NOT NULL CHECK (minimum_dose >= 0),
  recommended_dose NUMERIC NOT NULL CHECK (recommended_dose >= minimum_dose),
  maximum_dose NUMERIC NOT NULL CHECK (maximum_dose >= recommended_dose),
  unit TEXT NOT NULL CHECK (unit IN ('%', 'g/kg', 'g/L', 'ppm', 'g/hL')),
  basis TEXT NOT NULL CHECK (basis IN ('FINISHED_PRODUCT', 'WATER_PHASE', 'DRY_MIX')),
  regulatory_maximum NUMERIC CHECK (regulatory_maximum IS NULL OR regulatory_maximum >= 0),
  reference_standard TEXT,
  remarks TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (product_id, formulation_id, application_id, basis)
);

CREATE TABLE product_certifications (
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  certification_id UUID NOT NULL REFERENCES certifications(id) ON DELETE RESTRICT,
  certificate_number TEXT,
  valid_from DATE,
  valid_until DATE,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  remarks TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (product_id, certification_id),
  CHECK (valid_until IS NULL OR valid_from IS NULL OR valid_until >= valid_from)
);

CREATE TABLE product_regulatory_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  authority_id UUID NOT NULL REFERENCES regulatory_authorities(id) ON DELETE RESTRICT,
  identifier TEXT,
  compliance_status TEXT NOT NULL,
  regulation_reference TEXT,
  regulatory_maximum NUMERIC,
  maximum_unit TEXT,
  effective_date DATE,
  expiry_date DATE,
  remarks TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (product_id, authority_id, identifier),
  CHECK (expiry_date IS NULL OR effective_date IS NULL OR expiry_date >= effective_date)
);

CREATE TABLE product_specifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  parameter_id UUID NOT NULL REFERENCES specification_parameters(id) ON DELETE RESTRICT,
  minimum_value NUMERIC,
  target_value NUMERIC,
  maximum_value NUMERIC,
  text_value TEXT,
  boolean_value BOOLEAN,
  unit TEXT,
  test_method TEXT,
  version TEXT NOT NULL DEFAULT '1.0',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (product_id, parameter_id, version),
  CHECK (minimum_value IS NULL OR maximum_value IS NULL OR minimum_value <= maximum_value),
  CHECK (num_nonnulls(target_value, text_value, boolean_value, minimum_value, maximum_value) > 0)
);

-- Expand formulations and provide immutable version snapshots ---------------
ALTER TABLE formulations
  ADD COLUMN IF NOT EXISTS customer_id BIGINT REFERENCES companies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS application_id UUID REFERENCES applications(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS customer_category TEXT,
  ADD COLUMN IF NOT EXISTS processing_method TEXT,
  ADD COLUMN IF NOT EXISTS process_type TEXT,
  ADD COLUMN IF NOT EXISTS addition_sequence TEXT,
  ADD COLUMN IF NOT EXISTS batch_size NUMERIC CHECK (batch_size IS NULL OR batch_size > 0),
  ADD COLUMN IF NOT EXISTS batch_unit TEXT,
  ADD COLUMN IF NOT EXISTS yield_percent NUMERIC CHECK (yield_percent IS NULL OR yield_percent BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE formulation_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  formulation_id UUID NOT NULL REFERENCES formulations(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'DRAFT',
  change_summary TEXT,
  formulation_snapshot JSONB NOT NULL DEFAULT '{}',
  approved_at TIMESTAMP,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (formulation_id, version)
);

INSERT INTO formulation_versions (formulation_id, version, approval_status, formulation_snapshot, is_current, created_at)
SELECT id, version, approval_status,
       jsonb_build_object('formulation_code', formulation_code, 'formulation_name', formulation_name,
                          'application', application, 'process', process, 'remarks', remarks),
       TRUE, created_at
FROM formulations
ON CONFLICT (formulation_id, version) DO NOTHING;

-- Ingredients and normalized compliance ------------------------------------
ALTER TABLE ingredients
  ADD COLUMN IF NOT EXISTS scientific_name TEXT,
  ADD COLUMN IF NOT EXISTS trade_name TEXT,
  ADD COLUMN IF NOT EXISTS "FEMA_number" TEXT,
  ADD COLUMN IF NOT EXISTS fcc_grade BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS codex_status TEXT,
  ADD COLUMN IF NOT EXISTS functional_class TEXT,
  ADD COLUMN IF NOT EXISTS animal_source TEXT,
  ADD COLUMN IF NOT EXISTS origin_type TEXT CHECK (origin_type IN ('NATURAL', 'SYNTHETIC', 'NATURE_IDENTICAL', 'MIXED')),
  ADD COLUMN IF NOT EXISTS organic BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS bloom NUMERIC,
  ADD COLUMN IF NOT EXISTS particle_size TEXT,
  ADD COLUMN IF NOT EXISTS density NUMERIC,
  ADD COLUMN IF NOT EXISTS water_activity NUMERIC CHECK (water_activity IS NULL OR water_activity BETWEEN 0 AND 1),
  ADD COLUMN IF NOT EXISTS manufacturer TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE ingredient_certifications (
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  certification_id UUID NOT NULL REFERENCES certifications(id) ON DELETE RESTRICT,
  certificate_number TEXT,
  valid_from DATE,
  valid_until DATE,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  remarks TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (ingredient_id, certification_id),
  CHECK (valid_until IS NULL OR valid_from IS NULL OR valid_until >= valid_from)
);

CREATE TABLE ingredient_regulatory_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  authority_id UUID NOT NULL REFERENCES regulatory_authorities(id) ON DELETE RESTRICT,
  identifier TEXT,
  compliance_status TEXT NOT NULL,
  regulation_reference TEXT,
  maximum_limit NUMERIC,
  limit_unit TEXT,
  effective_date DATE,
  expiry_date DATE,
  remarks TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (ingredient_id, authority_id, identifier),
  CHECK (expiry_date IS NULL OR effective_date IS NULL OR expiry_date >= effective_date)
);

CREATE TABLE ingredient_specifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  parameter_id UUID NOT NULL REFERENCES specification_parameters(id) ON DELETE RESTRICT,
  minimum_value NUMERIC,
  target_value NUMERIC,
  maximum_value NUMERIC,
  text_value TEXT,
  boolean_value BOOLEAN,
  unit TEXT,
  test_method TEXT,
  version TEXT NOT NULL DEFAULT '1.0',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (ingredient_id, parameter_id, version),
  CHECK (minimum_value IS NULL OR maximum_value IS NULL OR minimum_value <= maximum_value),
  CHECK (num_nonnulls(target_value, text_value, boolean_value, minimum_value, maximum_value) > 0)
);

-- Detailed recipe rows ------------------------------------------------------
ALTER TABLE formulation_ingredients DROP CONSTRAINT IF EXISTS formulation_ingredients_pkey;
ALTER TABLE formulation_ingredients
  ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS sequence INTEGER NOT NULL DEFAULT 1 CHECK (sequence > 0),
  ADD COLUMN IF NOT EXISTS quantity NUMERIC CHECK (quantity IS NULL OR quantity > 0),
  ADD COLUMN IF NOT EXISTS unit TEXT,
  ADD COLUMN IF NOT EXISTS function_id UUID REFERENCES ingredient_functions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS processing_stage TEXT,
  ADD COLUMN IF NOT EXISTS addition_temperature NUMERIC,
  ADD COLUMN IF NOT EXISTS mixing_time_min INTEGER CHECK (mixing_time_min IS NULL OR mixing_time_min >= 0),
  ADD COLUMN IF NOT EXISTS hydration_time_min INTEGER CHECK (hydration_time_min IS NULL OR hydration_time_min >= 0),
  ADD COLUMN IF NOT EXISTS critical_control_point BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS remarks TEXT,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE formulation_ingredients ALTER COLUMN id SET NOT NULL;
ALTER TABLE formulation_ingredients ADD CONSTRAINT formulation_ingredients_pkey PRIMARY KEY (id);
ALTER TABLE formulation_ingredients ADD CONSTRAINT formulation_ingredients_recipe_key UNIQUE (formulation_id, ingredient_id, sequence);

-- Commercial sourcing additions. The existing bridge is retained to avoid
-- duplicating supplier data on ingredient rows.
ALTER TABLE supplier_ingredients
  ADD COLUMN IF NOT EXISTS lead_time_days INTEGER CHECK (lead_time_days IS NULL OR lead_time_days >= 0),
  ADD COLUMN IF NOT EXISTS manufacturer TEXT,
  ADD COLUMN IF NOT EXISTS country_origin TEXT,
  ADD COLUMN IF NOT EXISTS is_preferred BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Catalog documents live in Supabase Storage; this table stores controlled
-- metadata and links without changing the existing AI document library.
CREATE TABLE catalog_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  formulation_id UUID REFERENCES formulations(id) ON DELETE CASCADE,
  ingredient_id UUID REFERENCES ingredients(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL CHECK (document_type IN ('TDS', 'SDS', 'COA', 'SPECIFICATION', 'BROCHURE', 'CERTIFICATE', 'VALIDATION_REPORT', 'STABILITY_STUDY', 'TRIAL_REPORT', 'IMAGE', 'OTHER')),
  title TEXT NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'catalog-documents',
  storage_path TEXT NOT NULL UNIQUE,
  external_url TEXT,
  mime_type TEXT,
  version TEXT NOT NULL DEFAULT '1.0',
  effective_date DATE,
  expiry_date DATE,
  metadata JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (num_nonnulls(product_id, formulation_id, ingredient_id) = 1),
  CHECK (expiry_date IS NULL OR effective_date IS NULL OR expiry_date >= effective_date)
);

-- Cross-row validation: recipe percentages must equal 100 at transaction end.
CREATE OR REPLACE FUNCTION validate_formulation_percentage_total()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE target_id UUID;
DECLARE total NUMERIC;
BEGIN
  IF TG_OP <> 'DELETE' THEN
    target_id := NEW.formulation_id;
    IF EXISTS (SELECT 1 FROM formulations WHERE id = target_id) THEN
      SELECT COALESCE(SUM(percentage), 0) INTO total
      FROM formulation_ingredients WHERE formulation_id = target_id;
      IF total <> 100 THEN
        RAISE EXCEPTION 'Formulation %% must total 100; formulation % currently totals %', target_id, total;
      END IF;
    END IF;
  END IF;
  IF TG_OP <> 'INSERT' AND (TG_OP = 'DELETE' OR OLD.formulation_id IS DISTINCT FROM NEW.formulation_id) THEN
    target_id := OLD.formulation_id;
    IF EXISTS (SELECT 1 FROM formulations WHERE id = target_id) THEN
      SELECT COALESCE(SUM(percentage), 0) INTO total
      FROM formulation_ingredients WHERE formulation_id = target_id;
      IF total <> 100 THEN
        RAISE EXCEPTION 'Formulation %% must total 100; formulation % currently totals %', target_id, total;
      END IF;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS formulation_percentage_total_check ON formulation_ingredients;
CREATE CONSTRAINT TRIGGER formulation_percentage_total_check
AFTER INSERT OR UPDATE OR DELETE ON formulation_ingredients
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
EXECUTE FUNCTION validate_formulation_percentage_total();

-- Search and relationship indexes ------------------------------------------
CREATE INDEX industries_active_idx ON industries (is_active, industry_name);
CREATE INDEX applications_industry_idx ON applications (industry_id, is_active);
CREATE INDEX applications_search_idx ON applications USING GIN (to_tsvector('simple', application_name || ' ' || coalesce(description, '')));
CREATE INDEX products_search_idx ON products USING GIN (to_tsvector('simple', product_code || ' ' || product_name || ' ' || coalesce(commercial_name, '') || ' ' || coalesce(description, '')));
CREATE INDEX formulations_application_id_idx ON formulations (application_id);
CREATE INDEX formulations_customer_id_idx ON formulations (customer_id);
CREATE INDEX formulations_search_idx ON formulations USING GIN (to_tsvector('simple', formulation_code || ' ' || formulation_name || ' ' || coalesce(remarks, '')));
CREATE INDEX ingredients_search_idx ON ingredients USING GIN (to_tsvector('simple', ingredient_code || ' ' || ingredient_name || ' ' || coalesce(common_name, '') || ' ' || coalesce(scientific_name, '')));
CREATE INDEX product_applications_application_idx ON product_applications (application_id);
CREATE INDEX dosage_library_lookup_idx ON dosage_library (application_id, industry_id, product_id) WHERE is_active;
CREATE INDEX formulation_versions_lookup_idx ON formulation_versions (formulation_id, is_current);
CREATE UNIQUE INDEX formulation_versions_one_current_idx ON formulation_versions (formulation_id) WHERE is_current;
CREATE INDEX formulation_ingredients_formulation_sequence_idx ON formulation_ingredients (formulation_id, sequence);
CREATE INDEX formulation_ingredients_ingredient_idx ON formulation_ingredients (ingredient_id);
CREATE INDEX ingredient_regulatory_lookup_idx ON ingredient_regulatory_records (ingredient_id, authority_id);
CREATE INDEX product_regulatory_lookup_idx ON product_regulatory_records (product_id, authority_id);
CREATE INDEX catalog_documents_product_idx ON catalog_documents (product_id, document_type) WHERE is_active;
CREATE INDEX catalog_documents_formulation_idx ON catalog_documents (formulation_id, document_type) WHERE is_active;
CREATE INDEX catalog_documents_ingredient_idx ON catalog_documents (ingredient_id, document_type) WHERE is_active;

-- Automatic updated_at maintenance -----------------------------------------
DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'industries','applications','ingredient_functions','certifications','regulatory_authorities',
    'specification_parameters','products','product_applications','dosage_library',
    'product_certifications','product_regulatory_records','product_specifications','formulations',
    'ingredients','ingredient_certifications','ingredient_regulatory_records','ingredient_specifications',
    'formulation_ingredients','supplier_ingredients','catalog_documents'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I_updated ON %I', table_name, table_name);
    EXECUTE format('CREATE TRIGGER %I_updated BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', table_name, table_name);
  END LOOP;
END $$;

-- Seed controlled master data ----------------------------------------------
INSERT INTO industries (industry_code, industry_name) VALUES
  ('DAIRY','Dairy'),('MEAT','Meat'),('BEVERAGE','Beverage'),('BREWING','Brewing'),
  ('BAKERY','Bakery'),('CONFECTIONERY','Confectionery'),('PHARMA','Pharmaceutical'),
  ('PERSONAL_CARE','Personal Care'),('HOME_CARE','Home Care'),('PET_FOOD','Pet Food')
ON CONFLICT DO NOTHING;

INSERT INTO applications (industry_id, application_code, application_name)
SELECT i.id, seed.code, seed.name FROM (VALUES
  ('DAIRY','CHOCOLATE_MILK','Chocolate Milk'),('DAIRY','FLAVOURED_MILK','Flavoured Milk'),
  ('DAIRY','YOGURT','Yogurt'),('DAIRY','ICE_CREAM','Ice Cream'),('DAIRY','WHIPPING_CREAM','Whipping Cream'),
  ('DAIRY','PROCESSED_CHEESE','Processed Cheese'),('MEAT','SAUSAGE','Sausage'),('MEAT','NUGGETS','Nuggets'),
  ('MEAT','BURGER_PATTY','Burger Patty'),('MEAT','MEATBALLS','Meatballs'),
  ('CONFECTIONERY','JELLY','Jelly'),('CONFECTIONERY','GUMMIES','Gummies'),
  ('CONFECTIONERY','MARSHMALLOW','Marshmallow'),('CONFECTIONERY','JAM','Jam'),
  ('BREWING','BEER','Beer'),('BEVERAGE','JUICE','Juice'),('BEVERAGE','RTD_BEVERAGE','RTD Beverage'),
  ('HOME_CARE','AIR_FRESHENER','Air Freshener'),('PERSONAL_CARE','TOOTHPASTE','Toothpaste'),
  ('PET_FOOD','WET_PET_FOOD','Wet Pet Food')
) AS seed(industry_code, code, name)
JOIN industries i ON i.industry_code = seed.industry_code
ON CONFLICT DO NOTHING;

INSERT INTO ingredient_functions (function_code, function_name) VALUES
  ('THICKENER','Thickener'),('STABILIZER','Stabilizer'),('GELLING_AGENT','Gelling Agent'),
  ('WATER_BINDER','Water Binder'),('SUSPENSION_AGENT','Suspension Agent'),('CLARIFYING_AGENT','Clarifying Agent'),
  ('PROTEIN_STABILIZER','Protein Stabilizer'),('EMULSIFIER','Emulsifier'),('SYNERESIS_CONTROL','Syneresis Control'),
  ('MOUTHFEEL_ENHANCER','Mouthfeel Enhancer'),('FREEZE_THAW_STABILIZER','Freeze-Thaw Stabilizer'),
  ('FOAM_STABILIZER','Foam Stabilizer'),('MOISTURE_RETENTION','Moisture Retention')
ON CONFLICT DO NOTHING;

INSERT INTO certifications (certification_code, certification_name) VALUES
  ('HALAL','Halal'),('KOSHER','Kosher'),('VEGAN','Vegan'),('ORGANIC','Organic'),
  ('ISO_22000','ISO 22000'),('FSSC_22000','FSSC 22000'),('GMP','Good Manufacturing Practice')
ON CONFLICT DO NOTHING;

INSERT INTO regulatory_authorities (authority_code, authority_name, jurisdiction) VALUES
  ('FSSAI','Food Safety and Standards Authority of India','India'),
  ('FDA','Food and Drug Administration','United States'),
  ('EFSA','European Food Safety Authority','European Union'),
  ('CODEX','Codex Alimentarius Commission','International'),
  ('FCC','Food Chemicals Codex','International')
ON CONFLICT DO NOTHING;

INSERT INTO specification_parameters (parameter_code, parameter_name, data_type, default_unit) VALUES
  ('MOISTURE','Moisture','NUMERIC','%'),('ASH','Ash','NUMERIC','%'),('PH','pH','NUMERIC',NULL),
  ('GEL_STRENGTH','Gel Strength','NUMERIC','g/cm²'),('VISCOSITY','Viscosity','NUMERIC','cP'),
  ('MESH_SIZE','Mesh Size','TEXT','mesh'),('PARTICLE_SIZE','Particle Size','TEXT','µm'),
  ('DENSITY','Density','NUMERIC','g/cm³'),('WATER_ACTIVITY','Water Activity','NUMERIC',NULL)
ON CONFLICT DO NOTHING;

-- RLS: catalog data is server-only. The app accesses it through Prisma using
-- DATABASE_URL; no anon/authenticated PostgREST policy is intentionally added.
DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'industries','applications','ingredient_functions','certifications','regulatory_authorities',
    'specification_parameters','products','product_applications','dosage_library',
    'product_certifications','product_regulatory_records','product_specifications','formulations',
    'formulation_versions','ingredients','ingredient_certifications','ingredient_regulatory_records',
    'ingredient_specifications','formulation_ingredients','supplier_ingredients','catalog_documents'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', table_name);
  END LOOP;
END $$;

COMMENT ON TABLE dosage_library IS 'Canonical application-specific product dosage recommendations.';
COMMENT ON TABLE formulation_versions IS 'Immutable formulation version snapshots for PLM auditability.';
COMMENT ON TABLE catalog_documents IS 'Controlled PLM document metadata; binary content is stored in Supabase Storage.';

COMMIT;
