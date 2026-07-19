import { prisma } from '@/db/prisma';
import { Cell, DataTable, Metric, Panel, ScienceHeader, value } from '@/components/science/ScienceUI';
import KafsRecordEditor, { type KafsEditField } from '@/components/science/KafsRecordEditor';
import { editValue } from '@/components/science/KafsEditUtils';

export const dynamic = 'force-dynamic';

function range(row: { minimumValue: unknown; targetValue: unknown; maximumValue: unknown; textValue: string | null; booleanValue: boolean | null; unit: string | null }) {
  if (row.textValue) return row.textValue;
  if (row.booleanValue !== null) return row.booleanValue ? 'Pass / present' : 'Fail / absent';
  const unit = row.unit ?? '';
  const pieces = [row.minimumValue !== null ? `min ${value(row.minimumValue)}` : '', row.targetValue !== null ? `target ${value(row.targetValue)}` : '', row.maximumValue !== null ? `max ${value(row.maximumValue)}` : ''].filter(Boolean);
  return pieces.length ? `${pieces.join(' · ')} ${unit}` : 'Not recorded';
}

const specFields: KafsEditField[] = [
  { name: 'minimumValue', label: 'Minimum value', type: 'number', step: '0.001' },
  { name: 'targetValue', label: 'Target value', type: 'number', step: '0.001' },
  { name: 'maximumValue', label: 'Maximum value', type: 'number', step: '0.001' },
  { name: 'textValue', label: 'Text value' },
  { name: 'booleanValue', label: 'Pass / present', type: 'checkbox' },
  { name: 'unit', label: 'Unit' },
  { name: 'testMethod', label: 'Test method', type: 'textarea' },
  { name: 'version', label: 'Version', required: true },
  { name: 'isActive', label: 'Active', type: 'checkbox' },
];

function specValues(row: { minimumValue: unknown; targetValue: unknown; maximumValue: unknown; textValue: string | null; booleanValue: boolean | null; unit: string | null; testMethod: string | null; version: string; isActive: boolean }) {
  return { minimumValue: editValue(row.minimumValue), targetValue: editValue(row.targetValue), maximumValue: editValue(row.maximumValue), textValue: row.textValue ?? '', booleanValue: row.booleanValue ?? false, unit: row.unit ?? '', testMethod: row.testMethod ?? '', version: row.version, isActive: row.isActive };
}

export default async function ScienceSpecificationsPage() {
  const [productSpecs, ingredientSpecs, parameters] = await Promise.all([
    prisma.productSpecification.findMany({ include: { product: true, parameter: true }, orderBy: [{ product: { productCode: 'asc' } }, { parameter: { parameterName: 'asc' } }] }),
    prisma.ingredientSpecification.findMany({ include: { ingredient: true, parameter: true }, orderBy: [{ ingredient: { ingredientCode: 'asc' } }, { parameter: { parameterName: 'asc' } }] }),
    prisma.specificationParameter.count(),
  ]);
  return <div className="mx-auto flex max-w-7xl flex-col gap-5">
    <ScienceHeader eyebrow="KAFS HUB / Quality" title="Technical specifications" description="Normalized quality parameters, acceptance limits, units, versions and test methods for products and raw materials." />
    <div className="grid grid-cols-3 gap-3"><Metric label="Parameters">{parameters}</Metric><Metric label="Product limits">{productSpecs.length}</Metric><Metric label="Ingredient limits">{ingredientSpecs.length}</Metric></div>
    <Panel title="Product specifications"><DataTable headers={['Product', 'Parameter', 'Acceptance value', 'Test method', 'Version', 'Status', 'Actions']} empty={!productSpecs.length}>{productSpecs.map((s) => <tr key={s.id}><Cell strong>{s.product.productName}<div className="font-mono text-[10px] text-zinc-600">{s.product.productCode}</div></Cell><Cell>{s.parameter.parameterName}<br/><span className="text-zinc-500">{s.parameter.dataType}</span></Cell><Cell strong>{range(s)}</Cell><Cell>{value(s.testMethod)}</Cell><Cell>{s.version}</Cell><Cell>{s.isActive ? 'Active' : 'Inactive'}</Cell><Cell><KafsRecordEditor entity="productSpecification" recordId={s.id} title={`${s.product.productName} · ${s.parameter.parameterName}`} fields={specFields} values={specValues(s)} /></Cell></tr>)}</DataTable></Panel>
    <Panel title="Ingredient specifications" description="Includes the imported FSSAI identity, purity, microbiological and heavy-metal limits."><DataTable headers={['Ingredient', 'Parameter', 'Acceptance value', 'Test method', 'Version', 'Status', 'Actions']} empty={!ingredientSpecs.length}>{ingredientSpecs.map((s) => <tr key={s.id}><Cell strong>{s.ingredient.name}<div className="font-mono text-[10px] text-zinc-600">{s.ingredient.ingredientCode}</div></Cell><Cell>{s.parameter.parameterName}<br/><span className="text-zinc-500">{s.parameter.dataType}</span></Cell><Cell strong>{range(s)}</Cell><Cell>{value(s.testMethod)}</Cell><Cell>{s.version}</Cell><Cell>{s.isActive ? 'Active' : 'Inactive'}</Cell><Cell><KafsRecordEditor entity="ingredientSpecification" recordId={s.id} title={`${s.ingredient.name} · ${s.parameter.parameterName}`} fields={specFields} values={specValues(s)} /></Cell></tr>)}</DataTable></Panel>
  </div>;
}
