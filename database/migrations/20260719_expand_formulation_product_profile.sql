ALTER TABLE formulations
  ADD COLUMN IF NOT EXISTS commercial_name text,
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS product_family text,
  ADD COLUMN IF NOT EXISTS product_type text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS brand text,
  ADD COLUMN IF NOT EXISTS product_status text,
  ADD COLUMN IF NOT EXISTS appearance text,
  ADD COLUMN IF NOT EXISTS color text,
  ADD COLUMN IF NOT EXISTS odor text,
  ADD COLUMN IF NOT EXISTS packaging text,
  ADD COLUMN IF NOT EXISTS storage_condition text;

UPDATE formulations
SET
  description = COALESCE(description, remarks),
  product_status = COALESCE(product_status, CASE WHEN is_active THEN 'DEVELOPMENT' ELSE 'INACTIVE' END),
  storage_condition = COALESCE(storage_condition, storage)
WHERE is_standard = false;
