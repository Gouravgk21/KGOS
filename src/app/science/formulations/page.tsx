import { prisma } from '@/db/prisma';
import { ScienceHeader } from '@/components/science/ScienceUI';
import { editValue } from '@/components/science/KafsEditUtils';
import FormulationEntryChooser from '@/components/science/FormulationEntryChooser';
import type { StandardFormulationDetail } from '@/components/science/StandardFormulationLibrary';

export const dynamic = 'force-dynamic';

export default async function ScienceFormulationsPage() {
  const [rows, ingredients, ingredientFunctions, applications, customers] = await Promise.all([
    prisma.formulation.findMany({ include: { product: true, applicationRecord: { include: { industry: true } }, ingredients: { include: { ingredient: true, function: true }, orderBy: { sequence: 'asc' } } }, orderBy: { formulationCode: 'asc' } }),
    prisma.ingredient.findMany({ where: { isActive: true }, select: { id: true, ingredientCode: true, name: true, basePricePerKg: true }, orderBy: { ingredientCode: 'asc' } }),
    prisma.ingredientFunction.findMany({ where: { isActive: true }, select: { id: true, functionCode: true, functionName: true }, orderBy: { functionName: 'asc' } }),
    prisma.application.findMany({ where: { isActive: true }, include: { industry: true }, orderBy: { applicationName: 'asc' } }),
    prisma.companies.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);

  const detail = (r: typeof rows[number]): StandardFormulationDetail => {
    const calculatedCostPerKg = r.ingredients.reduce((total, item) => total + (Number(item.percentage) / 100) * Number(item.ingredient.basePricePerKg), 0);
    return {
      id: r.id, code: r.formulationCode, name: r.name, version: r.version, status: r.status, approvalStatus: r.approvalStatus, productName: r.product?.productName ?? '', industry: r.industry ?? r.applicationRecord?.industry.industryName ?? '', application: r.application ?? r.applicationRecord?.applicationName ?? '', applicationCategory: r.applicationCategory ?? '', hydrationTemperature: editValue(r.hydrationTemperature), processingTemperature: editValue(r.processingTemperature), mixingSpeedRpm: editValue(r.mixingSpeedRpm), hydrationTimeMin: editValue(r.hydrationTimeMin), pHMin: editValue(r.pHMin), pHMax: editValue(r.pHMax), dosageMin: editValue(r.dosageMin), dosageRecommended: editValue(r.dosageRecommended), dosageMax: editValue(r.dosageMax), dosageUnit: r.dosageUnit ?? '', process: r.process ?? '', processingMethod: r.processingMethod ?? '', processType: r.processType ?? '', additionSequence: r.additionSequence ?? '', batchSize: editValue(r.batchSize), batchUnit: r.batchUnit ?? '', yieldPercent: editValue(r.yieldPercent), shelfLifeMonths: editValue(r.shelfLifeMonths), storage: r.storage ?? '', remarks: r.remarks ?? '',
      costPerKg: calculatedCostPerKg.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      ingredients: r.ingredients.map((item) => {
        const percentage = Number(item.percentage);
        const ingredientPricePerKg = Number(item.ingredient.basePricePerKg);
        const costContribution = (percentage / 100) * ingredientPricePerKg;
        return { id: item.id, sequence: item.sequence, name: item.ingredient.name, code: item.ingredient.ingredientCode, percentage: editValue(item.percentage), quantity: editValue(item.quantity), unit: item.unit ?? '', ingredientPricePerKg, gramsPerKg: percentage * 10, costContribution, costSharePercent: calculatedCostPerKg > 0 ? (costContribution / calculatedCostPerKg) * 100 : 0, functionName: item.function?.functionName ?? '', processingStage: item.processingStage ?? '', additionTemperature: editValue(item.additionTemperature), mixingTimeMin: editValue(item.mixingTimeMin), hydrationTimeMin: editValue(item.hydrationTimeMin), criticalControlPoint: item.criticalControlPoint, remarks: item.remarks ?? item.processing_notes ?? '' };
      }),
    };
  };
  const standardFormulations = rows.filter((row) => row.isStandard).map(detail);
  const customFormulations = rows.filter((row) => !row.isStandard).map(detail);

  return <div className="mx-auto flex max-w-7xl flex-col gap-5">
    <ScienceHeader eyebrow="KAFS HUB / Formulations" title="Formulation process library" description="Recipe composition, process conditions, dosage, shelf life and approval data for every formulation." />
    <FormulationEntryChooser
      formulations={rows.map((r) => ({ id: r.id, code: r.formulationCode, name: r.name, status: r.status, version: r.version }))}
      standardFormulations={standardFormulations}
      customFormulations={customFormulations}
      templates={rows.map((r) => ({ id: r.id, sourceLabel: `${r.formulationCode} · ${r.name}`, form: { formulationCode: r.formulationCode, name: r.name, commercialName: r.commercialName ?? '', category: r.category ?? '', productFamily: r.productFamily ?? '', productType: r.productType ?? '', description: r.description ?? '', brand: r.brand ?? '', productStatus: r.productStatus ?? 'DEVELOPMENT', appearance: r.appearance ?? '', color: r.color ?? '', odor: r.odor ?? '', packaging: r.packaging ?? '', storageCondition: r.storageCondition ?? '', customerId: r.customerId?.toString() ?? '', applicationId: r.applicationId ?? '', application: r.application ?? '', applicationCategory: r.applicationCategory ?? '', industry: r.industry ?? '', process: r.process ?? '', version: r.version, customerType: r.customerType ?? '', customerCategory: r.customerCategory ?? '', processingMethod: r.processingMethod ?? '', processType: r.processType ?? '', additionSequence: r.additionSequence ?? '', hydrationTemperature: editValue(r.hydrationTemperature), processingTemperature: editValue(r.processingTemperature), mixingSpeedRpm: editValue(r.mixingSpeedRpm), hydrationTimeMin: editValue(r.hydrationTimeMin), pHMin: editValue(r.pHMin), pHMax: editValue(r.pHMax), dosageMin: editValue(r.dosageMin), dosageRecommended: editValue(r.dosageRecommended), dosageMax: editValue(r.dosageMax), dosageUnit: r.dosageUnit ?? '', shelfLifeMonths: editValue(r.shelfLifeMonths), batchSize: editValue(r.batchSize), batchUnit: r.batchUnit ?? '', yieldPercent: editValue(r.yieldPercent), storage: r.storage ?? '', remarks: r.remarks ?? '', status: r.status, approvalStatus: r.approvalStatus, metadata: JSON.stringify(r.metadata ?? {}), isActive: r.isActive }, ingredients: r.ingredients.map((item) => ({ ingredientId: item.ingredientId, quantity: item.quantity !== null ? editValue(item.quantity) : editValue(item.percentage), unit: item.quantity !== null ? (item.unit ?? 'kg') : '%', functionId: item.functionId ?? '', processingStage: item.processingStage ?? '', additionTemperature: editValue(item.additionTemperature), mixingTimeMin: editValue(item.mixingTimeMin), hydrationTimeMin: editValue(item.hydrationTimeMin), criticalControlPoint: item.criticalControlPoint, remarks: item.remarks ?? '', processingNotes: item.processing_notes ?? '' })) }))}
      ingredients={ingredients.map((r) => ({ id: r.id, code: r.ingredientCode, name: r.name, basePricePerKg: Number(r.basePricePerKg) }))}
      functions={ingredientFunctions.map((r) => ({ id: r.id, code: r.functionCode, name: r.functionName }))}
      applications={applications.map((r) => ({ id: r.id, code: r.applicationCode, name: r.applicationName, industry: r.industry.industryName }))}
      customers={customers.map((r) => ({ id: r.id.toString(), name: r.name }))}
    />
  </div>;
}
