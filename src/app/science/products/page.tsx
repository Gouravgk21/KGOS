import { prisma } from '@/db/prisma';
import { Cell, DataTable, Panel, ScienceHeader, Status, value } from '@/components/science/ScienceUI';
import ProductEditor from '@/components/science/ProductEditor';

export const dynamic = 'force-dynamic';

export default async function ScienceProductsPage() {
  const products = await prisma.product.findMany({ include: { applications: { include: { application: { include: { industry: true } } } }, _count: { select: { formulations: true, specifications: true, dosageEntries: true, certifications: true, regulatoryRecords: true } } }, orderBy: { productCode: 'asc' } });
  return <div className="mx-auto flex max-w-7xl flex-col gap-5">
    <ScienceHeader eyebrow="KAFS HUB / Products" title="Product master" description="Complete commercial and technical product fields with their linked application and PLM record coverage." />
    <Panel title={`${products.length} products`} description="All fields retained after the Indian-market catalog cleanup.">
      <DataTable headers={['Code & name', 'Base price / kg', 'Classification', 'Physical profile', 'Commercial details', 'Applications', 'Linked records', 'Status', 'Actions']} empty={!products.length}>
        {products.map((p) => <tr key={p.id}>
          <Cell strong><div>{p.productName}</div><div className="font-mono text-[10px] text-emerald-400">{p.productCode}</div><div className="text-zinc-500">{value(p.commercialName)}</div></Cell>
          <Cell strong><span className="whitespace-nowrap rounded-md border border-amber-500/20 bg-amber-500/10 px-2 py-1 text-amber-300">₹{Number(p.basePricePerKg).toLocaleString('en-IN')}/kg</span></Cell>
          <Cell>{value(p.category)}<br/>{value(p.productFamily)} · {value(p.productType)}<br/><span className="text-zinc-500">Brand: {value(p.brand)}</span></Cell>
          <Cell>Appearance: {value(p.appearance)}<br/>Color: {value(p.color)}<br/>Odor: {value(p.odor)}</Cell>
          <Cell>Pack: {value(p.packaging)}<br/>Shelf life: {value(p.shelfLifeMonths, ' months')}<br/>Storage: {value(p.storageCondition)}<br/>Version: {value(p.version)}</Cell>
          <Cell>{p.applications.length ? p.applications.map((a) => <div key={a.id}>{a.application.applicationName} <span className="text-zinc-600">/ {a.application.industry.industryName}</span></div>) : 'Not linked'}</Cell>
          <Cell>{p._count.formulations} formulations<br/>{p._count.specifications} specifications<br/>{p._count.dosageEntries} dosage entries<br/>{p._count.regulatoryRecords} regulatory · {p._count.certifications} certificates</Cell>
          <Cell><Status>{p.isActive ? p.productStatus : 'Inactive'}</Status><div className="mt-2 max-w-xs text-zinc-500">{value(p.description)}</div></Cell>
          <Cell><ProductEditor product={{
            id: p.id,
            productCode: p.productCode,
            productName: p.productName,
            commercialName: p.commercialName ?? '',
            category: p.category,
            productFamily: p.productFamily ?? '',
            productType: p.productType ?? '',
            description: p.description ?? '',
            brand: p.brand ?? '',
            productStatus: p.productStatus,
            appearance: p.appearance ?? '',
            color: p.color ?? '',
            odor: p.odor ?? '',
            shelfLifeMonths: p.shelfLifeMonths?.toString() ?? '',
            packaging: p.packaging ?? '',
            storageCondition: p.storageCondition ?? '',
            basePricePerKg: p.basePricePerKg.toString(),
            version: p.version,
            isActive: p.isActive,
          }} /></Cell>
        </tr>)}
      </DataTable>
    </Panel>
  </div>;
}
