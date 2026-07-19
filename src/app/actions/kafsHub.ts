'use server';

import { prisma } from '@/db/prisma';
import { Prisma } from '@prisma/client';

export type KafsEntity =
  | 'ingredient'
  | 'formulation'
  | 'formulationIngredient'
  | 'application'
  | 'dosageLibrary'
  | 'productSpecification'
  | 'ingredientSpecification'
  | 'regulatoryAuthority'
  | 'productRegulatoryRecord'
  | 'ingredientRegulatoryRecord'
  | 'productCertification'
  | 'ingredientCertification'
  | 'catalogDocument';

type RecordId = string | Record<string, string>;

const editableFields: Record<KafsEntity, readonly string[]> = {
  ingredient: ['ingredientCode', 'name', 'commonName', 'scientificName', 'tradeName', 'insNumber', 'casNumber', 'category', 'functionalClass', 'source', 'botanicalSource', 'animalSource', 'originType', 'specification', 'foodGrade', 'color', 'odor', 'fssaiStatus', 'allergen', 'storage', 'shelfLifeMonths', 'basePricePerKg', 'priceSourceUrl', 'priceCheckedAt', 'isActive'],
  formulation: ['formulationCode', 'name', 'application', 'applicationCategory', 'industry', 'process', 'version', 'customerType', 'customerCategory', 'processingMethod', 'processType', 'additionSequence', 'hydrationTemperature', 'processingTemperature', 'mixingSpeedRpm', 'hydrationTimeMin', 'pHMin', 'pHMax', 'dosageMin', 'dosageRecommended', 'dosageMax', 'dosageUnit', 'shelfLifeMonths', 'batchSize', 'batchUnit', 'yieldPercent', 'storage', 'remarks', 'status', 'approvalStatus', 'isActive'],
  formulationIngredient: ['sequence', 'percentage', 'quantity', 'unit', 'processingStage', 'additionTemperature', 'mixingTimeMin', 'hydrationTimeMin', 'criticalControlPoint', 'remarks', 'processing_notes'],
  application: ['applicationCode', 'applicationName', 'description', 'isActive'],
  dosageLibrary: ['minimumDose', 'recommendedDose', 'maximumDose', 'unit', 'basis', 'regulatoryMaximum', 'referenceStandard', 'remarks', 'isActive'],
  productSpecification: ['minimumValue', 'targetValue', 'maximumValue', 'textValue', 'booleanValue', 'unit', 'testMethod', 'version', 'isActive'],
  ingredientSpecification: ['minimumValue', 'targetValue', 'maximumValue', 'textValue', 'booleanValue', 'unit', 'testMethod', 'version', 'isActive'],
  regulatoryAuthority: ['authorityCode', 'authorityName', 'jurisdiction', 'website', 'isActive'],
  productRegulatoryRecord: ['identifier', 'complianceStatus', 'regulationReference', 'regulatoryMaximum', 'maximumUnit', 'effectiveDate', 'expiryDate', 'remarks'],
  ingredientRegulatoryRecord: ['identifier', 'complianceStatus', 'regulationReference', 'maximumLimit', 'limitUnit', 'effectiveDate', 'expiryDate', 'remarks'],
  productCertification: ['certificateNumber', 'validFrom', 'validUntil', 'status', 'remarks'],
  ingredientCertification: ['certificateNumber', 'validFrom', 'validUntil', 'status', 'remarks'],
  catalogDocument: ['documentType', 'title', 'storageBucket', 'storagePath', 'externalUrl', 'mimeType', 'version', 'effectiveDate', 'expiryDate', 'isActive'],
};

const decimalFields = new Set(['hydrationTemperature', 'processingTemperature', 'pHMin', 'pHMax', 'dosageMin', 'dosageRecommended', 'dosageMax', 'batchSize', 'yieldPercent', 'percentage', 'quantity', 'additionTemperature', 'minimumDose', 'recommendedDose', 'maximumDose', 'regulatoryMaximum', 'minimumValue', 'targetValue', 'maximumValue', 'maximumLimit', 'basePricePerKg']);
const integerFields = new Set(['shelfLifeMonths', 'mixingSpeedRpm', 'hydrationTimeMin', 'sequence', 'mixingTimeMin']);
const dateFields = new Set(['effectiveDate', 'expiryDate', 'validFrom', 'validUntil', 'priceCheckedAt']);
const booleanFields = new Set(['foodGrade', 'allergen', 'isActive', 'criticalControlPoint', 'booleanValue']);

function modelFor(entity: KafsEntity) {
  return (prisma as unknown as Record<string, { update(args: unknown): Promise<unknown> }>)[entity];
}

function whereFor(entity: KafsEntity, id: RecordId) {
  if (entity === 'productCertification') {
    const key = id as Record<string, string>;
    return { productId_certificationId: { productId: key.productId, certificationId: key.certificationId } };
  }
  if (entity === 'ingredientCertification') {
    const key = id as Record<string, string>;
    return { ingredientId_certificationId: { ingredientId: key.ingredientId, certificationId: key.certificationId } };
  }
  return { id: String(id) };
}

function normalize(field: string, input: string | boolean | null) {
  if (booleanFields.has(field)) return Boolean(input);
  if (input === null || input === '') return null;
  if (decimalFields.has(field)) {
    const parsed = Number(input);
    if (!Number.isFinite(parsed)) throw new Error(`${field} must be a valid number.`);
    return parsed;
  }
  if (integerFields.has(field)) {
    const parsed = Number(input);
    if (!Number.isInteger(parsed)) throw new Error(`${field} must be a whole number.`);
    return parsed;
  }
  if (dateFields.has(field)) {
    const parsed = new Date(`${input}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) throw new Error(`${field} must be a valid date.`);
    return parsed;
  }
  return String(input).trim();
}

export async function updateKafsRecord(entity: KafsEntity, id: RecordId, changes: Record<string, string | boolean | null>) {
  const allowed = editableFields[entity];
  if (!allowed) throw new Error('This KAFS record type is not editable.');
  if (entity === 'formulation') {
    const formulation = await prisma.formulation.findUnique({ where: { id: String(id) }, select: { isStandard: true } });
    if (formulation?.isStandard) throw new Error('Predefined standard formulations are read-only. Create a new formulation from this standard instead.');
  }
  if (entity === 'formulationIngredient') {
    const recipeRow = await prisma.formulationIngredient.findUnique({ where: { id: String(id) }, select: { formulation: { select: { isStandard: true } } } });
    if (recipeRow?.formulation.isStandard) throw new Error('Ingredients in predefined standard formulations are read-only.');
  }
  const data = Object.fromEntries(
    Object.entries(changes)
      .filter(([field]) => allowed.includes(field))
      .map(([field, input]) => [field, normalize(field, input)]),
  );
  if (!Object.keys(data).length) throw new Error('No editable values were supplied.');
  await modelFor(entity).update({ where: whereFor(entity, id), data });
  return { ok: true };
}

export type CreateKafsFormulationInput = {
  formulationCode: string;
  name: string;
  commercialName?: string;
  category?: string;
  productFamily?: string;
  productType?: string;
  description?: string;
  brand?: string;
  productStatus?: string;
  appearance?: string;
  color?: string;
  odor?: string;
  packaging?: string;
  storageCondition?: string;
  customerId?: string;
  applicationId?: string;
  application?: string;
  applicationCategory?: string;
  industry?: string;
  process?: string;
  version: string;
  customerType?: string;
  customerCategory?: string;
  processingMethod?: string;
  processType?: string;
  additionSequence?: string;
  hydrationTemperature?: string;
  processingTemperature?: string;
  mixingSpeedRpm?: string;
  hydrationTimeMin?: string;
  pHMin?: string;
  pHMax?: string;
  dosageMin?: string;
  dosageRecommended?: string;
  dosageMax?: string;
  dosageUnit?: string;
  shelfLifeMonths?: string;
  batchSize?: string;
  batchUnit?: string;
  yieldPercent?: string;
  storage?: string;
  remarks?: string;
  status: string;
  approvalStatus: string;
  metadata?: string;
  isActive: boolean;
  ingredients: Array<{ ingredientId: string; quantity: string; unit: string; functionId?: string; processingStage?: string; additionTemperature?: string; mixingTimeMin?: string; hydrationTimeMin?: string; criticalControlPoint: boolean; remarks?: string; processingNotes?: string }>;
};

function optionalText(input?: string) {
  const value = input?.trim();
  return value ? value : null;
}

function optionalNumber(input?: string) {
  if (!input?.trim()) return null;
  const value = Number(input);
  if (!Number.isFinite(value)) throw new Error(`Invalid number: ${input}`);
  return value;
}

function optionalInteger(input?: string) {
  const value = optionalNumber(input);
  if (value !== null && !Number.isInteger(value)) throw new Error(`${input} must be a whole number.`);
  return value;
}

function recipeWeight(quantity: string, unit: string) {
  const factors: Record<string, number> = { kg: 1, g: 0.001, mg: 0.000001, L: 1, mL: 0.001, '%': 1, parts: 1 };
  return (Number(quantity) || 0) * (factors[unit] ?? 1);
}

function prepareKafsFormulation(input: CreateKafsFormulationInput) {
  const formulationCode = input.formulationCode.trim();
  const name = input.name.trim();
  if (!formulationCode || !name) throw new Error('Formulation code and name are required.');
  if (!input.ingredients.length) throw new Error('Add at least one ingredient with a quantity.');
  const ingredientIds = input.ingredients.map((row) => row.ingredientId);
  if (new Set(ingredientIds).size !== ingredientIds.length) throw new Error('Each ingredient can only be selected once.');
  const totalQuantity = input.ingredients.reduce((sum, row) => sum + recipeWeight(row.quantity, row.unit), 0);
  if (totalQuantity <= 0) throw new Error('The total ingredient quantity must be greater than zero.');
  const recipeRows = input.ingredients.map((row, index) => {
    const quantity = Number(row.quantity);
    if (!row.ingredientId || !Number.isFinite(quantity) || quantity <= 0) throw new Error('Every selected ingredient needs a quantity greater than zero.');
    return { ingredientId: row.ingredientId, sequence: index + 1, quantity, unit: row.unit.trim() || 'kg', percentage: (recipeWeight(row.quantity, row.unit) / totalQuantity) * 100, functionId: optionalText(row.functionId), processingStage: optionalText(row.processingStage), additionTemperature: optionalNumber(row.additionTemperature), mixingTimeMin: optionalInteger(row.mixingTimeMin), hydrationTimeMin: optionalInteger(row.hydrationTimeMin), criticalControlPoint: row.criticalControlPoint, remarks: optionalText(row.remarks), processing_notes: optionalText(row.processingNotes) };
  });
  let metadata: Prisma.InputJsonValue = {};
  if (input.metadata?.trim()) {
    try { metadata = JSON.parse(input.metadata) as Prisma.InputJsonValue; }
    catch { throw new Error('Metadata must be valid JSON.'); }
  }
  return {
    data: {
      formulationCode,
      name,
      commercialName: optionalText(input.commercialName),
      category: optionalText(input.category),
      productFamily: optionalText(input.productFamily),
      productType: optionalText(input.productType),
      description: optionalText(input.description),
      brand: optionalText(input.brand),
      productStatus: optionalText(input.productStatus),
      appearance: optionalText(input.appearance),
      color: optionalText(input.color),
      odor: optionalText(input.odor),
      packaging: optionalText(input.packaging),
      storageCondition: optionalText(input.storageCondition),
      productId: null,
      customerId: input.customerId?.trim() ? BigInt(input.customerId) : null,
      applicationId: optionalText(input.applicationId),
      application: optionalText(input.application),
      applicationCategory: optionalText(input.applicationCategory),
      industry: optionalText(input.industry),
      process: optionalText(input.process),
      version: input.version.trim() || '1.0',
      customerType: optionalText(input.customerType),
      customerCategory: optionalText(input.customerCategory),
      processingMethod: optionalText(input.processingMethod),
      processType: optionalText(input.processType),
      additionSequence: optionalText(input.additionSequence),
      hydrationTemperature: optionalNumber(input.hydrationTemperature),
      processingTemperature: optionalNumber(input.processingTemperature),
      mixingSpeedRpm: optionalInteger(input.mixingSpeedRpm),
      hydrationTimeMin: optionalInteger(input.hydrationTimeMin),
      pHMin: optionalNumber(input.pHMin),
      pHMax: optionalNumber(input.pHMax),
      dosageMin: optionalNumber(input.dosageMin),
      dosageRecommended: optionalNumber(input.dosageRecommended),
      dosageMax: optionalNumber(input.dosageMax),
      dosageUnit: optionalText(input.dosageUnit),
      shelfLifeMonths: optionalInteger(input.shelfLifeMonths),
      batchSize: optionalNumber(input.batchSize),
      batchUnit: optionalText(input.batchUnit),
      yieldPercent: optionalNumber(input.yieldPercent),
      storage: optionalText(input.storage),
      remarks: optionalText(input.remarks),
      status: input.status.trim().toUpperCase() || 'DRAFT',
      approvalStatus: input.approvalStatus.trim().toUpperCase() || 'DRAFT',
      metadata,
      isStandard: false,
      isActive: input.isActive,
      ingredients: { create: recipeRows },
    },
  };
}

export async function createKafsFormulation(input: CreateKafsFormulationInput) {
  const prepared = prepareKafsFormulation(input);
  const row = await prisma.formulation.create({
    data: prepared.data,
    select: { id: true },
  });
  return { id: row.id };
}

export async function updateKafsFormulation(id: string, input: CreateKafsFormulationInput) {
  const existing = await prisma.formulation.findUnique({ where: { id }, select: { isStandard: true } });
  if (!existing) throw new Error('Formulation not found.');
  if (existing.isStandard) throw new Error('Predefined standard formulations are read-only. Create a new formulation from this standard instead.');

  const prepared = prepareKafsFormulation(input);
  const row = await prisma.$transaction(async (transaction) => {
    await transaction.formulationIngredient.deleteMany({ where: { formulationId: id } });
    return transaction.formulation.update({
      where: { id },
      data: prepared.data,
      select: { id: true },
    });
  });
  return { id: row.id };
}

export async function convertCustomFormulationToStandard(id: string) {
  const formulation = await prisma.formulation.findUnique({
    where: { id },
    select: { id: true, isStandard: true },
  });
  if (!formulation) throw new Error('Formulation not found.');
  if (formulation.isStandard) throw new Error('This formulation is already a standard formulation.');

  await prisma.formulation.update({
    where: { id },
    data: {
      isStandard: true,
      status: 'ACTIVE',
      approvalStatus: 'APPROVED',
    },
  });
  return { ok: true };
}
