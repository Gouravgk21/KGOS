# KGOS Product Lifecycle and R&D schema

This schema extends the existing single-user KGOS database with a normalized food-ingredient PLM catalog. It preserves the working CRM, sales, manufacturing, document-intelligence, and personal operating-system tables.

## Architecture decisions

- Catalog entities and relationships use UUID primary keys.
- KGOS remains single-user. `created_by` and `updated_by` are intentionally omitted because they would reintroduce a multi-user ownership model. Timestamps and formulation snapshots provide audit history.
- Application-specific dosage is stored only in `dosage_library`. The legacy product dosage fields remain for UI compatibility and should be treated as general guidance.
- Regulatory authorities, certifications, functions, industries, applications, and specification parameters are controlled master tables.
- `catalog_documents` stores metadata and Supabase Storage paths. Binary documents are never stored in PostgreSQL.
- RLS is enabled on catalog tables with no public PostgREST policies. KGOS accesses them through the server-side Prisma connection.
- Formula percentage validation uses a deferred constraint trigger, allowing a recipe to be edited in a transaction while requiring a final total of exactly 100%.

## Entity map

```mermaid
erDiagram
  INDUSTRIES ||--o{ APPLICATIONS : contains
  PRODUCTS ||--o{ PRODUCT_APPLICATIONS : supports
  APPLICATIONS ||--o{ PRODUCT_APPLICATIONS : maps
  PRODUCTS ||--o{ DOSAGE_LIBRARY : recommends
  APPLICATIONS ||--o{ DOSAGE_LIBRARY : varies_by
  INDUSTRIES ||--o{ DOSAGE_LIBRARY : belongs_to
  PRODUCTS ||--o{ FORMULATIONS : has
  APPLICATIONS ||--o{ FORMULATIONS : targets
  FORMULATIONS ||--o{ FORMULATION_VERSIONS : versions
  FORMULATIONS ||--o{ FORMULATION_INGREDIENTS : contains
  INGREDIENTS ||--o{ FORMULATION_INGREDIENTS : used_in
  INGREDIENT_FUNCTIONS ||--o{ FORMULATION_INGREDIENTS : performs
  SUPPLIERS ||--o{ SUPPLIER_INGREDIENTS : supplies
  INGREDIENTS ||--o{ SUPPLIER_INGREDIENTS : sourced_as
  REGULATORY_AUTHORITIES ||--o{ INGREDIENT_REGULATORY_RECORDS : governs
  INGREDIENTS ||--o{ INGREDIENT_REGULATORY_RECORDS : complies_with
  REGULATORY_AUTHORITIES ||--o{ PRODUCT_REGULATORY_RECORDS : governs
  PRODUCTS ||--o{ PRODUCT_REGULATORY_RECORDS : complies_with
  SPECIFICATION_PARAMETERS ||--o{ PRODUCT_SPECIFICATIONS : defines
  PRODUCTS ||--o{ PRODUCT_SPECIFICATIONS : tested_by
  SPECIFICATION_PARAMETERS ||--o{ INGREDIENT_SPECIFICATIONS : defines
  INGREDIENTS ||--o{ INGREDIENT_SPECIFICATIONS : tested_by
  CERTIFICATIONS ||--o{ PRODUCT_CERTIFICATIONS : certifies
  CERTIFICATIONS ||--o{ INGREDIENT_CERTIFICATIONS : certifies
  PRODUCTS ||--o{ CATALOG_DOCUMENTS : documents
  FORMULATIONS ||--o{ CATALOG_DOCUMENTS : documents
  INGREDIENTS ||--o{ CATALOG_DOCUMENTS : documents
```

## Main tables

| Area | Tables | Purpose |
|---|---|---|
| Taxonomy | `industries`, `applications`, `ingredient_functions` | Controlled classification and functional vocabulary |
| Commercial catalog | `products`, `product_applications`, `dosage_library` | Products, supported applications, and accurate application-specific dose ranges |
| R&D | `formulations`, `formulation_versions`, `formulation_ingredients` | Formulas, immutable version history, processing sequence, and recipe composition |
| Raw materials | `ingredients`, `supplier_ingredients` | Scientific identity, technical attributes, and procurement sources |
| Quality | `specification_parameters`, `product_specifications`, `ingredient_specifications` | Versioned limits, methods, and results-ready specifications |
| Regulatory | `regulatory_authorities`, `product_regulatory_records`, `ingredient_regulatory_records` | Jurisdiction-specific identifiers, status, references, and limits |
| Certifications | `certifications`, bridge tables | Halal, Kosher, Vegan, Organic, ISO, FSSC, and GMP records |
| Documents | `catalog_documents` | TDS, SDS, COA, specifications, certificates, reports, brochures, and images |

## Operational rules

1. Add or update all formulation ingredients in one database transaction; the deferred total check runs at commit.
2. Create a `formulation_versions` snapshot whenever a formulation version is approved or superseded.
3. Put dosage recommendations in `dosage_library`; do not use the product-level defaults for customer or regulatory decisions.
4. Store files in the `catalog-documents` Supabase Storage bucket and save only their path and metadata in `catalog_documents`.
5. Use soft deletion by setting `is_active = false`. Physical deletion remains available only where cascading cleanup is intentional.
6. Keep regulatory identifiers in authority-specific regulatory records. Existing ingredient status columns are compatibility fields for the current UI.

## Seed data

The migration seeds 10 industries, 20 applications, 13 ingredient functions, 7 certifications, 5 regulatory authorities, and 9 specification parameters. All seed inserts are idempotent.

## Aqua Colloids source import

`database/imports/import_aqua_catalog.mjs` imports the supplied Aqua Colloids flyer and formulation CSV into the normalized catalog. The import is idempotent and records source filenames and row numbers in metadata.

- 15 commercial products from the flyer
- 25 normalized ingredient identities and aliases
- 31 unique formulations after removing four exact duplicates
- 125 formulation ingredient rows; every imported formula totals 100%
- 24 product/application relationships and 20 application-specific dosage records
- 54 FSSAI specification limits for INS 407/407a carrageenan records
- Certification logos are stored as `CLAIMED_FROM_FLYER`; they are not treated as verified certificates without certificate numbers and validity documents

### Pruned legacy columns

The post-import cleanup removes empty direct dosage, specification, foreign-jurisdiction, and duplicate certification fields. Product dosage now belongs to `dosage_library`; technical requirements belong to specification tables; jurisdiction records belong to regulatory tables; and Halal/Kosher/Vegan claims belong to certification bridge tables. Indian identifiers retained on ingredients include INS number, CAS number, FSSAI status, food-grade classification, allergen status, source identity, and normalized FSSAI requirements.
