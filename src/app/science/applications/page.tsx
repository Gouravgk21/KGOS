import { prisma } from '@/db/prisma';
import { Cell, DataTable, Metric, Panel, ScienceHeader, value } from '@/components/science/ScienceUI';
import KafsRecordEditor from '@/components/science/KafsRecordEditor';
import { editValue } from '@/components/science/KafsEditUtils';

export const dynamic = 'force-dynamic';

export default async function ScienceApplicationsPage() {
  const [industries, dosage] = await Promise.all([
    prisma.industry.findMany({ include: { applications: { include: { products: { include: { product: true } }, _count: { select: { formulations: true, dosageEntries: true } } }, orderBy: { applicationName: 'asc' } } }, orderBy: { industryName: 'asc' } }),
    prisma.dosageLibrary.findMany({ include: { product: true, formulation: true, application: true, industry: true }, orderBy: [{ industry: { industryName: 'asc' } }, { application: { applicationName: 'asc' } }, { product: { productName: 'asc' } }] }),
  ]);
  const applicationCount = industries.reduce((sum, row) => sum + row.applications.length, 0);
  return <div className="mx-auto flex max-w-7xl flex-col gap-5">
    <ScienceHeader eyebrow="KAFS HUB / Applications" title="Applications & dosage library" description="Where each product is used and its technical use range. Regulatory maximums remain distinct from formulation recommendations." />
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4"><Metric label="Industries">{industries.length}</Metric><Metric label="Applications">{applicationCount}</Metric><Metric label="Product links">{industries.reduce((s, i) => s + i.applications.reduce((a, x) => a + x.products.length, 0), 0)}</Metric><Metric label="Dosage records">{dosage.length}</Metric></div>
    <Panel title="Industry and application hierarchy"><DataTable headers={['Industry', 'Application', 'Code', 'Linked products', 'Formulations', 'Dosage entries', 'Actions']} empty={!applicationCount}>
      {industries.flatMap((industry) => industry.applications.map((app) => <tr key={app.id}><Cell strong>{industry.industryName}<div className="font-mono text-[10px] text-zinc-600">{industry.industryCode}</div></Cell><Cell strong>{app.applicationName}<div className="text-zinc-500">{value(app.description)}</div></Cell><Cell>{app.applicationCode}</Cell><Cell>{app.products.length ? app.products.map((p) => <div key={p.id}>{p.product.productName}</div>) : 'Not linked'}</Cell><Cell>{app._count.formulations}</Cell><Cell>{app._count.dosageEntries}</Cell><Cell><KafsRecordEditor entity="application" recordId={app.id} title={`${industry.industryName} · ${app.applicationName}`} fields={[
        { name: 'applicationCode', label: 'Application code', required: true }, { name: 'applicationName', label: 'Application name', required: true }, { name: 'description', label: 'Description', type: 'textarea' }, { name: 'isActive', label: 'Active', type: 'checkbox' },
      ]} values={{ applicationCode: app.applicationCode, applicationName: app.applicationName, description: app.description ?? '', isActive: app.isActive }} /></Cell></tr>))}
    </DataTable></Panel>
    <Panel title="Technical dosage guidance" description="Min / recommended / max values are product-application specific."><DataTable headers={['Product', 'Industry / application', 'Minimum', 'Recommended', 'Maximum', 'Regulatory maximum', 'Basis & reference', 'Actions']} empty={!dosage.length}>
      {dosage.map((d) => <tr key={d.id}><Cell strong>{d.product.productName}<div className="font-mono text-[10px] text-zinc-600">{d.product.productCode}</div>{d.formulation && <div className="text-zinc-500">{d.formulation.name}</div>}</Cell><Cell>{d.industry.industryName}<br/>{d.application.applicationName}</Cell><Cell>{value(d.minimumDose)} {d.unit}</Cell><Cell strong>{value(d.recommendedDose)} {d.unit}</Cell><Cell>{value(d.maximumDose)} {d.unit}</Cell><Cell>{value(d.regulatoryMaximum)} {d.regulatoryMaximum ? d.unit : ''}</Cell><Cell>{d.basis}<br/>{value(d.referenceStandard)}<br/><span className="text-zinc-500">{value(d.remarks)}</span></Cell><Cell><KafsRecordEditor entity="dosageLibrary" recordId={d.id} title={`${d.product.productName} · ${d.application.applicationName}`} fields={[
        { name: 'minimumDose', label: 'Minimum dose', type: 'number', step: '0.001', required: true }, { name: 'recommendedDose', label: 'Recommended dose', type: 'number', step: '0.001', required: true }, { name: 'maximumDose', label: 'Maximum dose', type: 'number', step: '0.001', required: true }, { name: 'unit', label: 'Unit', required: true }, { name: 'regulatoryMaximum', label: 'Regulatory maximum', type: 'number', step: '0.001' }, { name: 'basis', label: 'Basis', required: true }, { name: 'referenceStandard', label: 'Reference standard' }, { name: 'isActive', label: 'Active', type: 'checkbox' }, { name: 'remarks', label: 'Remarks', type: 'textarea' },
      ]} values={{ minimumDose: editValue(d.minimumDose), recommendedDose: editValue(d.recommendedDose), maximumDose: editValue(d.maximumDose), unit: d.unit, regulatoryMaximum: editValue(d.regulatoryMaximum), basis: d.basis, referenceStandard: d.referenceStandard ?? '', isActive: d.isActive, remarks: d.remarks ?? '' }} /></Cell></tr>)}
    </DataTable></Panel>
  </div>;
}
