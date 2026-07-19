import Link from 'next/link';
import { prisma } from '@/db/prisma';
import { Metric, Panel, ScienceHeader } from '@/components/science/ScienceUI';

export const dynamic = 'force-dynamic';

const sections = [
  ['Products', '/science/products', 'Commercial identity, physical properties, storage, packaging and linked applications.'],
  ['Ingredients', '/science/ingredients', 'Identity, origin, grade, FSSAI status, allergen and storage information.'],
  ['Formulations', '/science/formulations', 'Process conditions, recipe totals, dosage, approval and production parameters.'],
  ['Applications & dosage', '/science/applications', 'Industry hierarchy and product-specific minimum, recommended and maximum use levels.'],
  ['Specifications', '/science/specifications', 'Ingredient and product quality limits, units, versions and test methods.'],
  ['Compliance', '/science/compliance', 'Regulatory references and certification claims with evidence status.'],
  ['Documents', '/science/documents', 'Source flyers, specifications, certificates and technical document references.'],
];

export default async function ScienceOverviewPage() {
  const [products, ingredients, formulations, applications, dosage, specifications, regulatory, certifications, documents] = await Promise.all([
    prisma.product.count(), prisma.ingredient.count(), prisma.formulation.count(), prisma.application.count(),
    prisma.dosageLibrary.count(),
    Promise.all([prisma.productSpecification.count(), prisma.ingredientSpecification.count()]).then(([a, b]) => a + b),
    Promise.all([prisma.productRegulatoryRecord.count(), prisma.ingredientRegulatoryRecord.count()]).then(([a, b]) => a + b),
    Promise.all([prisma.productCertification.count(), prisma.ingredientCertification.count()]).then(([a, b]) => a + b),
    prisma.catalogDocument.count(),
  ]);

  return <div className="mx-auto flex max-w-7xl flex-col gap-5">
    <ScienceHeader eyebrow="KAFS HUB / Data Hub" title="Product & formulation intelligence" description="One view of the normalized Aqua Colloids catalog, formulation recipes, Indian compliance references and supporting technical data." />
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
      <Metric label="Products">{products}</Metric><Metric label="Ingredients">{ingredients}</Metric><Metric label="Formulations">{formulations}</Metric>
      <Metric label="Applications">{applications}</Metric><Metric label="Dosage records">{dosage}</Metric><Metric label="Specifications">{specifications}</Metric>
    </div>
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {sections.map(([title, href, description]) => <Link key={href} href={href} className="group rounded-xl border border-white/10 bg-[#202020] p-4 transition hover:border-white/20 hover:bg-[#242424]">
        <h2 className="text-sm font-medium text-zinc-100 group-hover:text-white">{title} <span className="float-right text-zinc-600">→</span></h2>
        <p className="mt-2 text-xs leading-5 text-zinc-500">{description}</p>
      </Link>)}
    </div>
    <Panel title="Data coverage" description="Normalized records currently available in the connected Supabase database.">
      <div className="grid grid-cols-2 gap-px bg-white/10 sm:grid-cols-4">
        {[['Regulatory records', regulatory], ['Certification claims', certifications], ['Catalog documents', documents], ['Total indexed facts', products + ingredients + formulations + applications + dosage + specifications + regulatory + certifications + documents]].map(([label, count]) =>
          <div key={String(label)} className="bg-[#202020] p-4"><p className="text-xs text-zinc-500">{label}</p><p className="mt-1 text-lg font-medium text-zinc-100">{count}</p></div>)}
      </div>
    </Panel>
  </div>;
}
