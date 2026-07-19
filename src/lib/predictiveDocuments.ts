export type PredictionMode = 'conservative' | 'balanced' | 'optimistic';

export type PredictiveSpecification = {
  parameterName: string;
  unit?: string | null;
  minimumValue?: number | null;
  targetValue?: number | null;
  maximumValue?: number | null;
  textValue?: string | null;
  booleanValue?: boolean | null;
  testMethod?: string | null;
};

export type PredictiveProduct = {
  id: string;
  productCode: string;
  productName: string;
  commercialName?: string | null;
  category: string;
  productFamily?: string | null;
  productType?: string | null;
  description?: string | null;
  brand?: string | null;
  appearance?: string | null;
  color?: string | null;
  odor?: string | null;
  shelfLifeMonths?: number | null;
  packaging?: string | null;
  storageCondition?: string | null;
  version: string;
  metadata?: Record<string, unknown>;
  applications?: string[];
  specifications: PredictiveSpecification[];
  regulatoryReferences?: string[];
  certificationNames?: string[];
  sourceKind?: 'product' | 'standard formulation' | 'custom formulation';
  composition?: Array<{
    ingredientCode: string;
    ingredientName: string;
    percentage: number;
    functionName?: string | null;
    costContributionPerKg: number;
  }>;
  formulationCostPerKg?: number | null;
};

export type PredictionRow = {
  parameter: string;
  unit: string;
  proposedSpecification: string;
  simulationBasis: string;
  predictedResult: string;
  confidence: number;
  source: string;
  calculationExplanation: string;
  referenceUrl: string;
};

export type PredictiveDocumentModel = {
  reportReference: string;
  modelVersion: string;
  generatedOn: string;
  projectedBatch: string;
  intendedManufactureDate: string;
  modeledQuantity: string;
  predictionMode: PredictionMode;
  product: PredictiveProduct;
  qualityRows: PredictionRow[];
  physicalRows: PredictionRow[];
  microbiologyRows: PredictionRow[];
  contaminantRows: PredictionRow[];
  limitations: string[];
  sourceReferences: string[];
};

const FSSAI_CARRAGEENAN_SOURCE =
  'FSSAI Food Products Standards and Food Additives, Chapter 3, section 3.2.11(16), version 04.11.2024';
const FSSAI_CARRAGEENAN_URL =
  'https://www.fssai.gov.in/upload/uploadfiles/files/Chapter%203_Substances%20added%20to%20food.pdf';
const EXAMPLE_PRIOR = 'User-provided AQUA CS JL PDS / COA format prior - requires validation';
const JECFA_CARRAGEENAN_URL = 'https://www.fao.org/food/food-safety-quality/scientific-advice/jecfa/jecfa-additives/detail/en/c/420/';

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function seededRandom(seed: string) {
  let state = 2166136261;
  for (const char of seed) {
    state ^= char.charCodeAt(0);
    state = Math.imul(state, 16777619);
  }
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function specificationLabel(spec: PredictiveSpecification): string {
  if (spec.textValue) return spec.textValue;
  if (spec.booleanValue !== null && spec.booleanValue !== undefined) return spec.booleanValue ? 'Required / positive' : 'Absent / negative';
  const unit = spec.unit ? ` ${spec.unit}` : '';
  if (spec.minimumValue !== null && spec.minimumValue !== undefined && spec.maximumValue !== null && spec.maximumValue !== undefined) {
    return `${spec.minimumValue} - ${spec.maximumValue}${unit}`;
  }
  if (spec.minimumValue !== null && spec.minimumValue !== undefined) return `>= ${spec.minimumValue}${unit}`;
  if (spec.maximumValue !== null && spec.maximumValue !== undefined) return `<= ${spec.maximumValue}${unit}`;
  if (spec.targetValue !== null && spec.targetValue !== undefined) return `Target ${spec.targetValue}${unit}`;
  return 'Proposed qualitative requirement';
}

function numericPrediction(spec: PredictiveSpecification, random: () => number, mode: PredictionMode): number | null {
  const min = spec.minimumValue;
  const max = spec.maximumValue;
  const target = spec.targetValue;
  const modeShift = mode === 'conservative' ? -0.12 : mode === 'optimistic' ? 0.12 : 0;
  let predicted: number | null = null;

  if (target !== null && target !== undefined) {
    const variance = Math.max(Math.abs(target) * 0.04, 0.05);
    predicted = target + (random() - 0.5 + modeShift) * variance;
  } else if (min !== null && min !== undefined && max !== null && max !== undefined) {
    const ratio = Math.min(0.78, Math.max(0.22, 0.5 + (random() - 0.5) * 0.22 + modeShift));
    predicted = min + (max - min) * ratio;
  } else if (max !== null && max !== undefined) {
    const lowerIsBetter = /count|moisture|drying|ash|arsenic|lead|cadmium|mercury|mould|mold/i.test(spec.parameterName);
    const ratio = lowerIsBetter ? 0.18 + random() * 0.28 - modeShift : 0.58 + random() * 0.16 + modeShift;
    predicted = Math.max(0, max * ratio);
  } else if (min !== null && min !== undefined) {
    predicted = min * (1.12 + random() * 0.2 + modeShift);
  }

  if (predicted === null) return null;
  if (min !== null && min !== undefined) predicted = Math.max(min, predicted);
  if (max !== null && max !== undefined) predicted = Math.min(max, predicted);
  return predicted;
}

function formatPrediction(value: number, unit?: string | null): string {
  const decimals = Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2;
  const formatted = value.toLocaleString('en-IN', { maximumFractionDigits: decimals });
  return unit ? `${formatted} ${unit}` : formatted;
}

function predictionExplanation(spec: PredictiveSpecification, predicted: number | null, mode: PredictionMode): string {
  if (predicted === null) return 'The qualitative requirement is carried forward and prefixed with Expected; no measured observation is implied.';
  if (spec.targetValue !== null && spec.targetValue !== undefined) {
    const difference = spec.targetValue === 0 ? 0 : ((predicted - spec.targetValue) / Math.abs(spec.targetValue)) * 100;
    return `Started from target ${spec.targetValue}; applied a repeatable ${difference >= 0 ? '+' : ''}${difference.toFixed(1)}% ${mode} adjustment and clamped it to any recorded limits.`;
  }
  if (spec.minimumValue !== null && spec.minimumValue !== undefined && spec.maximumValue !== null && spec.maximumValue !== undefined) {
    const span = spec.maximumValue - spec.minimumValue;
    const position = span === 0 ? 0 : ((predicted - spec.minimumValue) / span) * 100;
    return `Placed the estimate ${position.toFixed(0)}% through the recorded ${spec.minimumValue}-${spec.maximumValue} interval using the ${mode} scenario.`;
  }
  if (spec.maximumValue !== null && spec.maximumValue !== undefined) {
    const ratio = spec.maximumValue === 0 ? 0 : (predicted / spec.maximumValue) * 100;
    return `Estimated at ${ratio.toFixed(0)}% of the maximum permitted/proposed limit; the result remains below ${spec.maximumValue}.`;
  }
  if (spec.minimumValue !== null && spec.minimumValue !== undefined) {
    const uplift = spec.minimumValue === 0 ? 0 : ((predicted - spec.minimumValue) / spec.minimumValue) * 100;
    return `Estimated ${uplift.toFixed(0)}% above the minimum performance threshold of ${spec.minimumValue}.`;
  }
  return 'Generated as a repeatable specification-centred estimate because no numeric bounds were recorded.';
}

function referenceUrl(spec: PredictiveSpecification, source: string): string {
  const methodAndParameter = normalize(`${spec.testMethod ?? ''} ${spec.parameterName}`);
  if (methodAndParameter.includes('iso 4833')) return 'https://www.iso.org/standard/53728.html';
  if (methodAndParameter.includes('iso 21527')) return 'https://www.iso.org/standard/38276.html';
  if (methodAndParameter.includes('iso 7251')) return 'https://www.iso.org/standard/34568.html';
  if (methodAndParameter.includes('iso 6579')) return 'https://www.iso.org/standard/56712.html';
  if (source === FSSAI_CARRAGEENAN_SOURCE) return FSSAI_CARRAGEENAN_URL;
  if (source === 'Product master specification') return '/science/specifications';
  return JECFA_CARRAGEENAN_URL;
}

function rowFromSpec(spec: PredictiveSpecification, random: () => number, mode: PredictionMode, source = 'Product master specification'): PredictionRow {
  const predicted = numericPrediction(spec, random, mode);
  const qualitative = spec.textValue
    ? `Expected ${spec.textValue}`
    : spec.booleanValue !== null && spec.booleanValue !== undefined
      ? spec.booleanValue ? 'Expected compliant' : 'Expected absent'
      : 'Expected compliant';

  return {
    parameter: spec.parameterName,
    unit: spec.unit ?? 'N/A',
    proposedSpecification: specificationLabel(spec),
    simulationBasis: spec.testMethod || 'Specification-centred bounded estimate',
    predictedResult: predicted === null ? qualitative : formatPrediction(predicted, spec.unit),
    confidence: source === 'Product master specification' ? 88 : source === FSSAI_CARRAGEENAN_SOURCE ? 78 : 64,
    source,
    calculationExplanation: predictionExplanation(spec, predicted, mode),
    referenceUrl: referenceUrl(spec, source),
  };
}

function fallbackSpecs(product: PredictiveProduct): Array<PredictiveSpecification & { source: string }> {
  const isCarrageenan = normalize([
    product.productName,
    product.category,
    product.productFamily,
    product.productType,
    product.description,
  ].filter(Boolean).join(' ')).includes('carrageenan');

  const physical: Array<PredictiveSpecification & { source: string }> = [
    { parameterName: 'Appearance and colour', textValue: [product.appearance, product.color].filter(Boolean).join(', ') || 'Yellowish or tan to white, free-flowing powder', source: isCarrageenan ? FSSAI_CARRAGEENAN_SOURCE : 'Product master physical profile' },
    { parameterName: 'Particle size', unit: '% passing', minimumValue: 90, targetValue: 95, testMethod: 'Sieve analysis - proposed', source: EXAMPLE_PRIOR },
    { parameterName: 'Moisture / loss on drying', unit: '%', maximumValue: isCarrageenan ? 12 : 10, targetValue: 4.5, testMethod: '105 C to constant mass - proposed', source: isCarrageenan ? FSSAI_CARRAGEENAN_SOURCE : EXAMPLE_PRIOR },
    { parameterName: 'pH (1% suspension)', unit: 'pH', minimumValue: isCarrageenan ? 8 : 6, targetValue: isCarrageenan ? 9.2 : 7, maximumValue: isCarrageenan ? 11 : 9, testMethod: '1 in 100 suspension - proposed', source: isCarrageenan ? FSSAI_CARRAGEENAN_SOURCE : EXAMPLE_PRIOR },
    { parameterName: 'Viscosity (1.5% solution at 75 C)', unit: 'cP', minimumValue: isCarrageenan ? 5 : 10, targetValue: isCarrageenan ? 35 : 30, testMethod: 'Brookfield method - proposed', source: isCarrageenan ? FSSAI_CARRAGEENAN_SOURCE : EXAMPLE_PRIOR },
    { parameterName: 'Water gel strength', unit: 'g/cm2', minimumValue: 150, targetValue: 190, testMethod: 'Texture analyser / Bloom method - proposed', source: EXAMPLE_PRIOR },
    { parameterName: 'KCl gel strength', unit: 'g/cm2', minimumValue: 450, targetValue: 720, testMethod: 'Texture analyser / Bloom method - proposed', source: EXAMPLE_PRIOR },
  ];

  return physical;
}

const microbiologyFallback: Array<PredictiveSpecification & { source: string }> = [
  { parameterName: 'Total aerobic plate count', unit: 'CFU/g', maximumValue: 5000, targetValue: 650, testMethod: 'ISO 4833-1 - proposed', source: FSSAI_CARRAGEENAN_SOURCE },
  { parameterName: 'Yeast and moulds', unit: 'CFU/g', maximumValue: 300, targetValue: 35, testMethod: 'ISO 21527-2 - proposed', source: EXAMPLE_PRIOR },
  { parameterName: 'Escherichia coli', unit: 'in 1 g', booleanValue: false, testMethod: 'ISO 7251 - proposed', source: FSSAI_CARRAGEENAN_SOURCE },
  { parameterName: 'Salmonella spp.', unit: 'per test', booleanValue: false, testMethod: 'ISO 6579-1 - proposed', source: FSSAI_CARRAGEENAN_SOURCE },
  { parameterName: 'Shigella spp.', unit: 'per test', booleanValue: false, testMethod: 'Validated laboratory method required', source: EXAMPLE_PRIOR },
];

const contaminantFallback: Array<PredictiveSpecification & { source: string }> = [
  { parameterName: 'Arsenic', unit: 'mg/kg', maximumValue: 3, targetValue: 0.6, testMethod: 'Validated ICP/AAS method - proposed', source: FSSAI_CARRAGEENAN_SOURCE },
  { parameterName: 'Lead', unit: 'mg/kg', maximumValue: 5, targetValue: 0.8, testMethod: 'Validated ICP/AAS method - proposed', source: FSSAI_CARRAGEENAN_SOURCE },
  { parameterName: 'Mercury', unit: 'mg/kg', maximumValue: 1, targetValue: 0.08, testMethod: 'Validated ICP/AAS method - proposed', source: FSSAI_CARRAGEENAN_SOURCE },
  { parameterName: 'Cadmium', unit: 'mg/kg', maximumValue: 1.5, targetValue: 0.15, testMethod: 'Validated ICP/AAS method - proposed', source: FSSAI_CARRAGEENAN_SOURCE },
];

function includesAny(name: string, terms: string[]) {
  const normalized = normalize(name);
  return terms.some((term) => normalized.includes(term));
}

export function buildPredictiveDocumentModel(input: {
  product: PredictiveProduct;
  predictionMode: PredictionMode;
  intendedManufactureDate?: string;
  modeledQuantity?: string;
  projectedBatch?: string;
}): PredictiveDocumentModel {
  const generated = new Date();
  const generatedOn = generated.toISOString().slice(0, 10);
  const random = seededRandom(`${input.product.id}:${generatedOn}:${input.predictionMode}`);
  const existing = input.product.specifications;
  const fallback = fallbackSpecs(input.product);

  const mergedPhysical = [...existing];
  for (const candidate of fallback) {
    if (!mergedPhysical.some((spec) => normalize(spec.parameterName) === normalize(candidate.parameterName))) mergedPhysical.push(candidate);
  }

  const microbialExisting = existing.filter((spec) => includesAny(spec.parameterName, ['plate count', 'bacterial count', 'yeast', 'mould', 'mold', 'e coli', 'escherichia', 'salmonella', 'shigella']));
  const contaminantExisting = existing.filter((spec) => includesAny(spec.parameterName, ['arsenic', 'lead', 'mercury', 'cadmium']));
  const physicalExisting = mergedPhysical.filter((spec) => !microbialExisting.includes(spec) && !contaminantExisting.includes(spec));

  const mergeCategory = (current: PredictiveSpecification[], defaults: Array<PredictiveSpecification & { source: string }>) => {
    const merged: Array<PredictiveSpecification & { source?: string }> = [...current];
    for (const candidate of defaults) {
      if (!merged.some((spec) => includesAny(spec.parameterName, [candidate.parameterName]))) merged.push(candidate);
    }
    return merged.map((spec) => rowFromSpec(spec, random, input.predictionMode, 'source' in spec && spec.source ? spec.source : 'Product master specification'));
  };

  const physicalRows = mergeCategory(physicalExisting, []);
  const microbiologyRows = mergeCategory(microbialExisting, microbiologyFallback);
  const contaminantRows = mergeCategory(contaminantExisting, contaminantFallback);
  const qualityNames = ['appearance', 'particle', 'moisture', 'drying', 'ph', 'viscosity', 'gel strength'];
  const qualityRows = [
    ...physicalRows.filter((row) => includesAny(row.parameter, qualityNames)),
    ...microbiologyRows,
  ];

  const compactCode = input.product.productCode.replace(/[^A-Za-z0-9]/g, '').slice(0, 14).toUpperCase();
  return {
    reportReference: `PRED/${compactCode}/${generatedOn.replaceAll('-', '')}`,
    modelVersion: 'KAFS-PQM 1.0',
    generatedOn,
    projectedBatch: input.projectedBatch?.trim() || `SIM-${compactCode}-${generatedOn.replaceAll('-', '')}`,
    intendedManufactureDate: input.intendedManufactureDate || generatedOn,
    modeledQuantity: input.modeledQuantity?.trim() || productPackQuantity(input.product.packaging),
    predictionMode: input.predictionMode,
    product: input.product,
    qualityRows,
    physicalRows,
    microbiologyRows,
    contaminantRows,
    limitations: [
      'Predicted values are specification-centred estimates and are not laboratory measurements.',
      'This document is not a Certificate of Analysis and must not be used for batch release.',
      'Laboratory testing, method verification, QA review and authorised release remain mandatory.',
      'Fallback regulatory limits apply only where the selected product is appropriately classified and must be reviewed before use.',
    ],
    sourceReferences: [
      FSSAI_CARRAGEENAN_SOURCE,
      FSSAI_CARRAGEENAN_URL,
      ...(input.product.composition?.length ? ['Formulation recipe and ingredient price records from KAFS HUB'] : []),
      ...input.product.regulatoryReferences ?? [],
    ].filter((item, index, array) => array.indexOf(item) === index),
  };
}

function productPackQuantity(packaging?: string | null) {
  const match = packaging?.match(/\b\d+(?:\.\d+)?\s*(?:kg|g|mt|units?)\b/i);
  return match?.[0] ?? '1 projected production lot';
}
