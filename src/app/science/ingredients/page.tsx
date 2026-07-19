import { prisma } from '@/db/prisma';
import { Cell, DataTable, Panel, ScienceHeader, Status, value } from '@/components/science/ScienceUI';
import KafsRecordEditor from '@/components/science/KafsRecordEditor';
import { editValue } from '@/components/science/KafsEditUtils';
import { formatCurrency } from '@/utils/formatters';

export const dynamic = 'force-dynamic';

const ingredientPrice = (price: unknown) => {
  const amount = Number(price);
  return Number.isFinite(amount) ? `${formatCurrency(amount)} / kg` : 'Price not recorded';
};

export default async function ScienceIngredientsPage() {
  const rows = await prisma.ingredient.findMany({ include: { suppliers: { include: { supplier: true } }, _count: { select: { formulations: true, specifications: true, certifications: true, regulatoryRecords: true } } }, orderBy: { ingredientCode: 'asc' } });
  return <div className="mx-auto flex max-w-7xl flex-col gap-5">
    <ScienceHeader eyebrow="KAFS HUB / Ingredients" title="Ingredient master" description="Ingredient identity, source, functional class, Indian regulatory status and traceability coverage." />
    <Panel title={`${rows.length} ingredients`}>
      <DataTable headers={['Identity', 'Reference price', 'Classification', 'Source', 'Grade & compliance', 'Properties & storage', 'Supplier', 'Usage coverage', 'Actions']} empty={!rows.length}>
        {rows.map((r) => <tr key={r.id}>
          <Cell strong><div>{r.name}</div><div className="font-mono text-[10px] text-amber-400">{r.ingredientCode}</div><div className="text-zinc-500">{value(r.commonName)} · {value(r.tradeName)}</div></Cell>
          <Cell strong><div className="text-emerald-300">{ingredientPrice(r.basePricePerKg)}</div><div className="mt-1 text-[10px] text-zinc-500">Checked {r.priceCheckedAt ? r.priceCheckedAt.toLocaleDateString('en-IN') : 'Not recorded'}</div>{r.priceSourceUrl && <a href={r.priceSourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[10px] text-blue-400 hover:text-blue-300">View market source</a>}</Cell>
          <Cell>{value(r.category)}<br/>{value(r.functionalClass)}<br/>INS: {value(r.insNumber)} · CAS: {value(r.casNumber)}<br/><span className="text-zinc-500">Scientific: {value(r.scientificName)}</span></Cell>
          <Cell>{value(r.source)}<br/>Botanical: {value(r.botanicalSource)}<br/>Animal: {value(r.animalSource)}<br/>Origin: {value(r.originType)}</Cell>
          <Cell><Status>{r.foodGrade ? 'Food grade' : 'Grade unconfirmed'}</Status><div className="mt-2">FSSAI: {value(r.fssaiStatus)}<br/>Allergen: {value(r.allergen)}</div></Cell>
          <Cell>Color: {value(r.color)}<br/>Odor: {value(r.odor)}<br/>Shelf life: {value(r.shelfLifeMonths, ' months')}<br/>Storage: {value(r.storage)}<br/><span className="text-zinc-500">{value(r.specification)}</span></Cell>
          <Cell>{r.suppliers.length ? r.suppliers.map((s) => <div key={`${s.supplierId}-${s.ingredientId}`}>{s.supplier.name}{s.supplier_sku ? ` · ${s.supplier_sku}` : ''}<br/><span className="text-zinc-500">{value(s.countryOrigin)} · {value(s.manufacturer)}</span></div>) : 'Not linked'}</Cell>
          <Cell>{r._count.formulations} recipes<br/>{r._count.specifications} specifications<br/>{r._count.regulatoryRecords} regulatory<br/>{r._count.certifications} certification claims</Cell>
          <Cell><KafsRecordEditor entity="ingredient" recordId={r.id} title={r.name} fields={[
            { name: 'ingredientCode', label: 'Ingredient code', required: true }, { name: 'name', label: 'Ingredient name', required: true },
            { name: 'commonName', label: 'Common name' }, { name: 'scientificName', label: 'Scientific name' }, { name: 'tradeName', label: 'Trade name' },
            { name: 'insNumber', label: 'INS number' }, { name: 'casNumber', label: 'CAS number' }, { name: 'category', label: 'Category' },
            { name: 'functionalClass', label: 'Functional class' }, { name: 'source', label: 'Source' }, { name: 'botanicalSource', label: 'Botanical source' },
            { name: 'animalSource', label: 'Animal source' }, { name: 'originType', label: 'Origin type' }, { name: 'color', label: 'Color' }, { name: 'odor', label: 'Odor' },
            { name: 'fssaiStatus', label: 'FSSAI status' }, { name: 'shelfLifeMonths', label: 'Shelf life (months)', type: 'number', step: '1' },
            { name: 'basePricePerKg', label: 'Reference price per kg (₹)', type: 'number', step: '0.01', required: true }, { name: 'priceSourceUrl', label: 'Price source URL', type: 'url' }, { name: 'priceCheckedAt', label: 'Price checked date', type: 'date' },
            { name: 'foodGrade', label: 'Food grade', type: 'checkbox' }, { name: 'allergen', label: 'Allergen', type: 'checkbox' }, { name: 'isActive', label: 'Active', type: 'checkbox' },
            { name: 'storage', label: 'Storage', type: 'textarea' }, { name: 'specification', label: 'Specification', type: 'textarea' },
          ]} values={{ ingredientCode: r.ingredientCode, name: r.name, commonName: r.commonName ?? '', scientificName: r.scientificName ?? '', tradeName: r.tradeName ?? '', insNumber: r.insNumber ?? '', casNumber: r.casNumber ?? '', category: r.category ?? '', functionalClass: r.functionalClass ?? '', source: r.source ?? '', botanicalSource: r.botanicalSource ?? '', animalSource: r.animalSource ?? '', originType: r.originType ?? '', specification: r.specification ?? '', foodGrade: r.foodGrade, color: r.color ?? '', odor: r.odor ?? '', fssaiStatus: r.fssaiStatus ?? '', allergen: r.allergen, storage: r.storage ?? '', shelfLifeMonths: editValue(r.shelfLifeMonths), basePricePerKg: editValue(r.basePricePerKg), priceSourceUrl: r.priceSourceUrl ?? '', priceCheckedAt: r.priceCheckedAt ? r.priceCheckedAt.toISOString().slice(0, 10) : '', isActive: r.isActive }} /></Cell>
        </tr>)}
      </DataTable>
    </Panel>
  </div>;
}
