import { prisma } from '@/db/prisma';
import { Cell, DataTable, Metric, Panel, ScienceHeader, Status, value } from '@/components/science/ScienceUI';
import KafsRecordEditor from '@/components/science/KafsRecordEditor';
import { dateInput } from '@/components/science/KafsEditUtils';
import PredictiveDocumentStudio from '@/components/science/PredictiveDocumentStudio';

export const dynamic = 'force-dynamic';

export default async function ScienceDocumentsPage() {
  const [rows, products, formulations] = await Promise.all([
    prisma.catalogDocument.findMany({ include: { product: true, ingredient: true, formulation: true }, orderBy: { createdAt: 'desc' } }),
    prisma.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        productCode: true,
        productName: true,
        category: true,
        productType: true,
        _count: { select: { specifications: true, regulatoryRecords: true } },
      },
      orderBy: { productCode: 'asc' },
    }),
    prisma.formulation.findMany({
      where: { isActive: true },
      select: {
        id: true,
        formulationCode: true,
        name: true,
        category: true,
        productType: true,
        isStandard: true,
        product: { select: { _count: { select: { specifications: true, regulatoryRecords: true } } } },
        _count: { select: { ingredients: true } },
      },
      orderBy: { formulationCode: 'asc' },
    }),
  ]);
  const types = new Set(rows.map((row) => row.documentType)).size;
  const sources = [
    ...products.map((product) => ({ id: product.id, entityType: 'product' as const, group: 'product' as const, code: product.productCode, name: product.productName, category: product.category, productType: product.productType ?? '', specifications: product._count.specifications, regulatoryRecords: product._count.regulatoryRecords, ingredients: 0 })),
    ...formulations.map((formulation) => ({ id: formulation.id, entityType: 'formulation' as const, group: formulation.isStandard ? 'standard-formulation' as const : 'custom-formulation' as const, code: formulation.formulationCode, name: formulation.name, category: formulation.category ?? 'Formulation', productType: formulation.productType ?? '', specifications: formulation.product?._count.specifications ?? 0, regulatoryRecords: formulation.product?._count.regulatoryRecords ?? 0, ingredients: formulation._count.ingredients })),
  ];
  return <div className="mx-auto flex max-w-7xl flex-col gap-5">
    <ScienceHeader eyebrow="KAFS HUB / Documents" title="Predictive document studio" description="Generate clearly identified COA-style quality predictions and predictive data sheets from products, standard formulations or custom formulations using recorded specifications, regulatory bounds and deterministic simulations." />
    <div className="grid gap-3 sm:grid-cols-3"><Metric label="Eligible sources" hint={`${products.length} products · ${formulations.filter((item) => item.isStandard).length} standard · ${formulations.filter((item) => !item.isStandard).length} custom`}>{sources.length}</Metric><Metric label="Reference documents" hint={`${types} indexed document types`}>{rows.length}</Metric><Metric label="Validated specifications" hint="Product and linked-formulation inputs">{products.reduce((total, product) => total + product._count.specifications, 0)}</Metric></div>
    <PredictiveDocumentStudio sources={sources} />
    <Panel title="Reference document register" description="Existing source documents remain available for traceability. Generated predictive PDFs download locally and are not registered as certified records."><DataTable headers={['Title', 'Type', 'Linked entity', 'Version', 'Storage', 'Effective / expiry', 'Access', 'Actions']} empty={!rows.length}>{rows.map((r) => {
      const entity = r.product?.productName ?? r.ingredient?.name ?? r.formulation?.name ?? 'General catalog';
      return <tr key={r.id}><Cell strong>{r.title}<div className="text-zinc-500">{value(r.mimeType)}</div></Cell><Cell><Status>{r.documentType}</Status></Cell><Cell>{entity}</Cell><Cell>{r.version}</Cell><Cell><span className="font-mono text-[10px]">{r.storageBucket}/{r.storagePath}</span></Cell><Cell>{value(r.effectiveDate)} → {value(r.expiryDate)}</Cell><Cell>{r.externalUrl ? <a href={r.externalUrl} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">Open document ↗</a> : <span className="text-zinc-500">Storage object required</span>}</Cell><Cell><KafsRecordEditor entity="catalogDocument" recordId={r.id} title={r.title} fields={[
        { name: 'title', label: 'Title', required: true }, { name: 'documentType', label: 'Document type', required: true }, { name: 'version', label: 'Version', required: true }, { name: 'mimeType', label: 'MIME type' }, { name: 'storageBucket', label: 'Storage bucket', required: true }, { name: 'storagePath', label: 'Storage path', required: true }, { name: 'externalUrl', label: 'External URL', type: 'url' }, { name: 'effectiveDate', label: 'Effective date', type: 'date' }, { name: 'expiryDate', label: 'Expiry date', type: 'date' }, { name: 'isActive', label: 'Active', type: 'checkbox' },
      ]} values={{ title: r.title, documentType: r.documentType, version: r.version, mimeType: r.mimeType ?? '', storageBucket: r.storageBucket, storagePath: r.storagePath, externalUrl: r.externalUrl ?? '', effectiveDate: dateInput(r.effectiveDate), expiryDate: dateInput(r.expiryDate), isActive: r.isActive }} /></Cell></tr>;
    })}</DataTable></Panel>
  </div>;
}
