ALTER TABLE leads
  ADD COLUMN IF NOT EXISTS product_sent_date DATE;

UPDATE leads
SET product_sent_date = substring(
  notes FROM 'Dispatch date/details: ([0-9]{4}-[0-9]{2}-[0-9]{2})'
)::date
WHERE product_sent_date IS NULL
  AND substring(
    notes FROM 'Dispatch date/details: ([0-9]{4}-[0-9]{2}-[0-9]{2})'
  ) IS NOT NULL;

UPDATE leads
SET notes = 'Dispatch date/details: '
  || to_char(product_sent_date, 'YYYY-MM-DD')
  || CASE WHEN btrim(coalesce(notes, '')) = '' THEN '' ELSE E'\n' || notes END
WHERE product_sent_date IS NOT NULL
  AND coalesce(notes, '') NOT LIKE '%Dispatch date/details:%';
