-- Remove empty, foreign-jurisdiction-only, or normalized duplicate catalog
-- columns after the Aqua catalog import. Indian requirements remain in
-- ingredient_regulatory_records and ingredient_specifications.
BEGIN;

ALTER TABLE products
  DROP COLUMN IF EXISTS industry,
  DROP COLUMN IF EXISTS dosage_min,
  DROP COLUMN IF EXISTS dosage_recommended,
  DROP COLUMN IF EXISTS dosage_max,
  DROP COLUMN IF EXISTS dosage_unit,
  DROP COLUMN IF EXISTS "pH",
  DROP COLUMN IF EXISTS moisture_max,
  DROP COLUMN IF EXISTS mesh_size,
  DROP COLUMN IF EXISTS solubility,
  DROP COLUMN IF EXISTS halal,
  DROP COLUMN IF EXISTS kosher,
  DROP COLUMN IF EXISTS vegan,
  DROP COLUMN IF EXISTS fssai_compliant,
  DROP COLUMN IF EXISTS active;

ALTER TABLE ingredients
  DROP COLUMN IF EXISTS "E_number",
  DROP COLUMN IF EXISTS "FEMA_number",
  DROP COLUMN IF EXISTS fcc_grade,
  DROP COLUMN IF EXISTS codex_status,
  DROP COLUMN IF EXISTS pharma_grade,
  DROP COLUMN IF EXISTS industrial_grade,
  DROP COLUMN IF EXISTS mesh_size,
  DROP COLUMN IF EXISTS viscosity,
  DROP COLUMN IF EXISTS gel_strength,
  DROP COLUMN IF EXISTS moisture,
  DROP COLUMN IF EXISTS ash,
  DROP COLUMN IF EXISTS "pH",
  DROP COLUMN IF EXISTS bloom,
  DROP COLUMN IF EXISTS particle_size,
  DROP COLUMN IF EXISTS density,
  DROP COLUMN IF EXISTS water_activity,
  DROP COLUMN IF EXISTS supplier,
  DROP COLUMN IF EXISTS manufacturer,
  DROP COLUMN IF EXISTS country_origin,
  DROP COLUMN IF EXISTS "FDA_status",
  DROP COLUMN IF EXISTS "EFSA_status",
  DROP COLUMN IF EXISTS halal,
  DROP COLUMN IF EXISTS kosher,
  DROP COLUMN IF EXISTS vegan,
  DROP COLUMN IF EXISTS organic;

COMMENT ON TABLE ingredient_specifications IS 'Canonical technical requirements, including FSSAI limits; replaces direct nullable specification columns on ingredients.';
COMMENT ON TABLE ingredient_regulatory_records IS 'Canonical jurisdiction-specific compliance records; Indian catalog data uses FSSAI authority records.';

COMMIT;
