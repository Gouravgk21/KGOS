import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/db/prisma';
import {
  buildPredictiveDocumentModel,
  type PredictionMode,
  type PredictiveProduct,
} from '@/lib/predictiveDocuments';
import { renderPredictivePdf, type PredictiveDocumentType } from '@/lib/predictivePdf';

export const runtime = 'nodejs';

type RequestBody = {
  productId?: string;
  entityId?: string;
  entityType?: 'product' | 'formulation';
  documentType?: PredictiveDocumentType;
  predictionMode?: PredictionMode;
  intendedManufactureDate?: string;
  modeledQuantity?: string;
  projectedBatch?: string;
};

const validDocumentTypes = new Set<PredictiveDocumentType>(['predictive-coa', 'predictive-pds']);
const validModes = new Set<PredictionMode>(['conservative', 'balanced', 'optimistic']);

export async function POST(request: NextRequest) {
  let body: RequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const entityId = body.entityId ?? body.productId;
  const entityType = body.entityType ?? 'product';
  if (!entityId || !body.documentType || !validDocumentTypes.has(body.documentType) || !['product', 'formulation'].includes(entityType)) {
    return NextResponse.json({ error: 'Select a product or formulation and predictive document type.' }, { status: 400 });
  }
  const predictionMode = validModes.has(body.predictionMode ?? 'balanced') ? body.predictionMode ?? 'balanced' : 'balanced';

  const product = entityType === 'product' ? await prisma.product.findUnique({
    where: { id: entityId },
    include: {
      specifications: {
        where: { isActive: true },
        include: { parameter: true },
        orderBy: { parameter: { parameterName: 'asc' } },
      },
      applications: { where: { isActive: true }, include: { application: true } },
      regulatoryRecords: { include: { authority: true } },
      certifications: { include: { certification: true } },
    },
  }) : null;

  const formulation = entityType === 'formulation' ? await prisma.formulation.findUnique({
    where: { id: entityId },
    include: {
      product: {
        include: {
          specifications: { where: { isActive: true }, include: { parameter: true }, orderBy: { parameter: { parameterName: 'asc' } } },
          applications: { where: { isActive: true }, include: { application: true } },
          regulatoryRecords: { include: { authority: true } },
          certifications: { include: { certification: true } },
        },
      },
      applicationRecord: true,
      ingredients: { include: { ingredient: true, function: true }, orderBy: { sequence: 'asc' } },
    },
  }) : null;

  if (!product && !formulation) return NextResponse.json({ error: `${entityType === 'formulation' ? 'Formulation' : 'Product'} not found.` }, { status: 404 });

  const sourceMetadata = product?.metadata ?? formulation?.metadata;
  const metadata = sourceMetadata && typeof sourceMetadata === 'object' && !Array.isArray(sourceMetadata)
    ? sourceMetadata as Record<string, unknown>
    : {};
  const linkedProduct = formulation?.product;
  const sourceProduct = product ?? linkedProduct;
  const linkedSpecifications = sourceProduct?.specifications.map((specification) => ({
    parameterName: specification.parameter.parameterName,
    unit: specification.unit ?? specification.parameter.defaultUnit,
    minimumValue: specification.minimumValue === null ? null : Number(specification.minimumValue),
    targetValue: specification.targetValue === null ? null : Number(specification.targetValue),
    maximumValue: specification.maximumValue === null ? null : Number(specification.maximumValue),
    textValue: specification.textValue,
    booleanValue: specification.booleanValue,
    testMethod: specification.testMethod,
  })) ?? [];
  const formulationSpecifications = formulation ? [
    ...(formulation.pHMin !== null || formulation.pHMax !== null ? [{ parameterName: 'pH (formulation target)', unit: 'pH', minimumValue: formulation.pHMin === null ? null : Number(formulation.pHMin), maximumValue: formulation.pHMax === null ? null : Number(formulation.pHMax), testMethod: 'Validated pH method required' }] : []),
    ...(formulation.hydrationTemperature !== null ? [{ parameterName: 'Hydration temperature', unit: '°C', targetValue: Number(formulation.hydrationTemperature), testMethod: 'Process target - formulation master' }] : []),
    ...(formulation.processingTemperature !== null ? [{ parameterName: 'Processing temperature', unit: '°C', targetValue: Number(formulation.processingTemperature), testMethod: 'Process target - formulation master' }] : []),
    ...(formulation.yieldPercent !== null ? [{ parameterName: 'Expected process yield', unit: '%', targetValue: Number(formulation.yieldPercent), testMethod: 'Mass-balance target - formulation master' }] : []),
  ] : [];
  const applications = formulation
    ? [formulation.application, formulation.applicationRecord?.applicationName, ...(linkedProduct?.applications.map((record) => record.application.applicationName) ?? [])].filter((item): item is string => Boolean(item))
    : product!.applications.map((record) => record.application.applicationName);
  const regulatoryRecords = sourceProduct?.regulatoryRecords ?? [];
  const certifications = sourceProduct?.certifications ?? [];
  const composition = formulation?.ingredients.map((row) => ({
    ingredientCode: row.ingredient.ingredientCode,
    ingredientName: row.ingredient.name,
    percentage: Number(row.percentage),
    functionName: row.function?.functionName,
    costContributionPerKg: (Number(row.percentage) / 100) * Number(row.ingredient.basePricePerKg),
  }));
  const formulationCostPerKg = composition?.reduce((total, row) => total + row.costContributionPerKg, 0) ?? null;
  const normalizedProduct: PredictiveProduct = product ? {
    id: product.id,
    productCode: product.productCode,
    productName: product.productName,
    commercialName: product.commercialName,
    category: product.category,
    productFamily: product.productFamily,
    productType: product.productType,
    description: product.description,
    brand: product.brand,
    appearance: product.appearance,
    color: product.color,
    odor: product.odor,
    shelfLifeMonths: product.shelfLifeMonths,
    packaging: product.packaging,
    storageCondition: product.storageCondition,
    version: product.version,
    metadata,
    applications,
    specifications: linkedSpecifications,
    regulatoryReferences: regulatoryRecords.map((record) => [
      record.authority.authorityName,
      record.regulationReference,
      record.identifier,
      record.complianceStatus,
    ].filter(Boolean).join(' - ')),
    certificationNames: certifications
      .filter((record) => record.status.toUpperCase() === 'ACTIVE')
      .map((record) => record.certification.certificationName),
    sourceKind: 'product',
  } : {
    id: formulation!.id,
    productCode: formulation!.formulationCode,
    productName: formulation!.name,
    commercialName: formulation!.commercialName,
    category: formulation!.category ?? linkedProduct?.category ?? 'Formulation',
    productFamily: formulation!.productFamily ?? linkedProduct?.productFamily,
    productType: formulation!.productType ?? linkedProduct?.productType,
    description: formulation!.description ?? linkedProduct?.description,
    brand: formulation!.brand ?? linkedProduct?.brand,
    appearance: formulation!.appearance ?? linkedProduct?.appearance,
    color: formulation!.color ?? linkedProduct?.color,
    odor: formulation!.odor ?? linkedProduct?.odor,
    shelfLifeMonths: formulation!.shelfLifeMonths ?? linkedProduct?.shelfLifeMonths,
    packaging: formulation!.packaging ?? linkedProduct?.packaging,
    storageCondition: formulation!.storageCondition ?? formulation!.storage ?? linkedProduct?.storageCondition,
    version: formulation!.version,
    metadata,
    applications,
    specifications: [...formulationSpecifications, ...linkedSpecifications],
    regulatoryReferences: regulatoryRecords.map((record) => [record.authority.authorityName, record.regulationReference, record.identifier, record.complianceStatus].filter(Boolean).join(' - ')),
    certificationNames: certifications.filter((record) => record.status.toUpperCase() === 'ACTIVE').map((record) => record.certification.certificationName),
    sourceKind: formulation!.isStandard ? 'standard formulation' : 'custom formulation',
    composition,
    formulationCostPerKg,
  };

  const model = buildPredictiveDocumentModel({
    product: normalizedProduct,
    predictionMode,
    intendedManufactureDate: body.intendedManufactureDate,
    modeledQuantity: body.modeledQuantity,
    projectedBatch: body.projectedBatch,
  });
  const bytes = await renderPredictivePdf(model, body.documentType);
  const suffix = body.documentType === 'predictive-coa' ? 'predictive-quality-analysis' : 'predictive-product-data-sheet';
  const filename = `${normalizedProduct.productCode.replace(/[^A-Za-z0-9_-]/g, '-')}-${suffix}.pdf`;
  const relevantRows = body.documentType === 'predictive-coa'
    ? model.qualityRows
    : [...model.physicalRows, ...model.microbiologyRows, ...model.contaminantRows];
  const groupedSources = Array.from(new Set(relevantRows.map((row) => row.source))).map((source) => ({
    source,
    parameters: relevantRows.filter((row) => row.source === source).map((row) => row.parameter),
  }));
  const predictionDetails = encodeURIComponent(JSON.stringify({
    reportReference: model.reportReference,
    modelVersion: model.modelVersion,
    predictionMode: model.predictionMode,
    seedBasis: `${normalizedProduct.sourceKind === 'product' ? 'Product' : 'Formulation'} ID + generation date + prediction scenario`,
    sourceGroups: groupedSources,
    parameterDetails: relevantRows.map((row) => ({
      parameter: row.parameter,
      predictedResult: row.predictedResult,
      proposedSpecification: row.proposedSpecification,
      calculationExplanation: row.calculationExplanation,
      confidence: row.confidence,
      source: row.source,
      referenceUrl: row.referenceUrl,
    })),
    rules: [
      'Target available: estimate stays close to target with a small bounded variation.',
      'Minimum and maximum available: estimate is placed inside that validated interval.',
      'Maximum only: lower-is-better parameters are estimated conservatively below the limit.',
      'Minimum only: estimate is placed above the minimum performance threshold.',
      'Text or absence requirement: output is labelled Expected and never treated as an observation.',
    ],
  }));

  return new NextResponse(Buffer.from(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
      'X-Predictive-Model': model.modelVersion,
      'X-Prediction-Details': predictionDetails,
    },
  });
}
