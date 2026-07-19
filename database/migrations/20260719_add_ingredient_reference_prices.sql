ALTER TABLE ingredients
  ADD COLUMN IF NOT EXISTS base_price_per_kg numeric(15,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS price_source_url text,
  ADD COLUMN IF NOT EXISTS price_checked_at timestamp;

-- India-market reference prices researched on 2026-07-19. These are planning
-- inputs, not supplier quotations; grade, MOQ, GST and freight can change cost.
UPDATE ingredients AS i
SET
  base_price_per_kg = p.price_per_kg,
  price_source_url = p.source_url,
  price_checked_at = timestamp '2026-07-19 00:00:00'
FROM (VALUES
  ('ING-0001', 800.00, 'https://www.tradeindia.com/manufacturers/carrageenan.html'),
  ('ING-0002', 1200.00, 'https://www.advanceinorganics.com/food-gum.html'),
  ('ING-B-IOTA', 1000.00, 'https://www.tradeindia.com/products/gum-carrageenan-iota-igeen-9037184.html'),
  ('ING-BSRC', 750.00, 'https://www.tradeindia.com/products/semi-refined-kappa-carrageenan-9762444.html'),
  ('ING-CALCIUM-CARBONATE', 20.00, 'https://www.tradeindia.com/products/calcium-carbonate-food-grade-c10296055.html'),
  ('ING-CALCIUM-SULFATE', 35.00, 'https://www.neelkanthfinechem.in/calcium-sulphate.html'),
  ('ING-CMC', 285.00, 'https://www.tradeindia.com/manufacturers/sodium-carboxymethyl-cellulose.html'),
  ('ING-DEXTROSE', 49.00, 'https://www.tradeindia.com/products/dextrose-monohydrate-c7978007.html'),
  ('ING-FUMARIC', 240.00, 'https://www.tradeindia.com/manufacturers/pure-fumaric-acid.html'),
  ('ING-GMS', 130.00, 'https://www.tradeindia.com/manufacturers/glyceryl-monostearate.html'),
  ('ING-GUAR', 150.00, 'https://www.foodchemicalsindia.com/guar-gum-powder.html'),
  ('ING-IOTA', 1000.00, 'https://www.tradeindia.com/products/gum-carrageenan-iota-igeen-9037184.html'),
  ('ING-KCL', 85.00, 'https://www.tradeindia.com/products/25kg-potassium-chloride-food-grade-c9719699.html'),
  ('ING-KONJAC', 1265.00, 'https://www.agaragar.in/konjac.html'),
  ('ING-LG', 1200.00, 'https://www.advanceinorganics.com/food-gum.html'),
  ('ING-NACL', 25.00, 'https://www.vatjatpf.com/product-page/sodium-chloride'),
  ('ING-P80', 1889.22, 'https://www.sigmaaldrich.com/IN/en/product/aldrich/w291706'),
  ('ING-POTASSIUM-CITRATE', 185.00, 'https://www.tradeindia.com/products/25kg-food-grade-potassium-citrate-c9719728.html'),
  ('ING-SODIUM-CITRATE', 200.00, 'https://www.indexbox.io/store/india-food-grade-sodium-citrate-market-analysis-forecast-size-trends-and-insights/'),
  ('ING-SRC-IOTA', 750.00, 'https://www.tradeindia.com/products/semi-refined-kappa-carrageenan-9762444.html'),
  ('ING-SRC-KAPPA', 750.00, 'https://www.tradeindia.com/products/semi-refined-kappa-carrageenan-9762444.html'),
  ('ING-TAPIOCA-STARCH', 50.00, 'https://www.pruthvisfoods.com/tapioca-starch.html'),
  ('ING-TARA', 1250.00, 'https://www.exportersindia.com/product-detail/tara-gum-powder-6713225944.htm'),
  ('ING-TSPP', 130.00, 'https://www.vishnupriya.co.in/industrial-chemicals.html'),
  ('ING-XANTHAN', 280.00, 'https://www.hrchemicals.in/xanthan-gum.html')
) AS p(ingredient_code, price_per_kg, source_url)
WHERE i.ingredient_code = p.ingredient_code;
