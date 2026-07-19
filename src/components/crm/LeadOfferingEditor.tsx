'use client';

import { useState } from 'react';
import { Beaker, ChevronDown, FlaskConical, Package, Plus, X } from 'lucide-react';
import type { Formulation, Product } from '@/db/database';
import { formatCurrency } from '@/utils/formatters';

export type LeadOfferingDraft = {
  key: string;
  productId?: string;
  formulationId?: string;
  customSolutionName?: string;
  displayName: string;
  displayCode: string;
  quantity: string;
  quantityUnit: string;
  baseCostPerUnit: string;
  markupPercent: string;
  unitPrice: string;
  notes?: string;
};

export default function LeadOfferingEditor({ offerings, onChange, products, formulations }: { offerings: LeadOfferingDraft[]; onChange: (offerings: LeadOfferingDraft[]) => void; products: Product[]; formulations: Formulation[] }) {
  const [selectorOpen, setSelectorOpen] = useState(false);
  const addOffering = (value: string) => {
    if (!value) return;
    if (value === 'custom') {
      onChange([...offerings, { key: `custom-${Date.now()}`, customSolutionName: 'Custom Solution', displayName: 'Custom Solution', displayCode: 'CUSTOM', quantity: '', quantityUnit: 'kg', baseCostPerUnit: '', markupPercent: '25', unitPrice: '', notes: '' }]);
      return;
    }
    const [kind, id] = value.split(':');
    if (kind === 'product') {
      const product = products.find((item) => item.id === id);
      if (!product?.id || offerings.some((item) => item.productId === product.id)) return;
      const baseCost = Number(product.basePricePerKg ?? 750);
      onChange([...offerings, { key: `product-${product.id}`, productId: product.id, displayName: product.productName, displayCode: product.productCode, quantity: '', quantityUnit: 'kg', baseCostPerUnit: String(baseCost), markupPercent: '25', unitPrice: String(baseCost * 1.25), notes: '' }]);
    }
    if (kind === 'formulation') {
      const formulation = formulations.find((item) => item.id === id);
      if (!formulation?.id || offerings.some((item) => item.formulationId === formulation.id)) return;
      const baseCost = Number(formulation.costPerKg ?? 0);
      onChange([...offerings, { key: `formulation-${formulation.id}`, formulationId: formulation.id, displayName: formulation.name, displayCode: formulation.formulationCode, quantity: '', quantityUnit: 'kg', baseCostPerUnit: String(baseCost), markupPercent: '25', unitPrice: String(baseCost * 1.25), notes: '' }]);
    }
  };
  const update = (index: number, changes: Partial<LeadOfferingDraft>) => onChange(offerings.map((item, itemIndex) => itemIndex === index ? { ...item, ...changes } : item));
  const updatePricing = (index: number, changes: { baseCostPerUnit?: string; markupPercent?: string }) => {
    const line = offerings[index];
    const baseCostPerUnit = changes.baseCostPerUnit ?? line.baseCostPerUnit;
    const markupPercent = changes.markupPercent ?? line.markupPercent;
    const proposalPrice = Math.max(0, Number(baseCostPerUnit) || 0) * (1 + Math.max(0, Number(markupPercent) || 0) / 100);
    update(index, { ...changes, unitPrice: proposalPrice ? String(proposalPrice) : '' });
  };
  const availableProducts = products.filter((item) => item.id && item.isActive !== false && !offerings.some((line) => line.productId === item.id)).sort((a, b) => a.productName.localeCompare(b.productName));
  const availableStandardFormulations = formulations.filter((item) => item.id && item.isActive !== false && item.isStandard === true && !offerings.some((line) => line.formulationId === item.id)).sort((a, b) => a.name.localeCompare(b.name));
  const availableCustomFormulations = formulations.filter((item) => item.id && item.isActive !== false && item.isStandard !== true && !offerings.some((line) => line.formulationId === item.id)).sort((a, b) => a.name.localeCompare(b.name));

  return <div className="space-y-2">
    <div className="overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950/55">
      <button type="button" aria-expanded={selectorOpen} onClick={() => setSelectorOpen((current) => !current)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm text-zinc-200 hover:bg-white/[0.03]">
        <span className="flex items-center gap-2"><Plus className="h-4 w-4 text-[#66d9bd]" /> Add product / formulation</span>
        <ChevronDown className={`h-4 w-4 text-zinc-500 transition-transform ${selectorOpen ? 'rotate-180' : ''}`} />
      </button>
      {selectorOpen && <div className="grid gap-3 border-t border-zinc-800 p-3 md:grid-cols-3">
        <OfferingSelect icon={<Package className="h-3.5 w-3.5" />} label="Products" valueLabel="Select a product…" count={availableProducts.length} onSelect={addOffering}>
          {availableProducts.map((item) => <option key={item.id} value={`product:${item.id}`}>{item.productName} · {item.productCode} · ₹{Number(item.basePricePerKg ?? 0).toLocaleString('en-IN')}/kg</option>)}
        </OfferingSelect>
        <OfferingSelect icon={<FlaskConical className="h-3.5 w-3.5" />} label="Standard formulations" valueLabel="Select a standard formulation…" count={availableStandardFormulations.length} onSelect={addOffering}>
          {availableStandardFormulations.map((item) => <option key={item.id} value={`formulation:${item.id}`}>{item.name} · {item.formulationCode} · ₹{Number(item.costPerKg ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}/kg</option>)}
        </OfferingSelect>
        <OfferingSelect icon={<Beaker className="h-3.5 w-3.5" />} label="Custom formulations" valueLabel="Select a custom formulation…" count={availableCustomFormulations.length + 1} onSelect={addOffering}>
          {availableCustomFormulations.map((item) => <option key={item.id} value={`formulation:${item.id}`}>{item.name} · {item.formulationCode} · ₹{Number(item.costPerKg ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}/kg</option>)}
          <option value="custom">New lead-specific custom solution…</option>
        </OfferingSelect>
      </div>}
    </div>
    <div className="flex items-center justify-between px-1 pt-1"><p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Selected products and formulations</p><span className="rounded-full border border-zinc-800 px-2 py-0.5 font-mono text-[9px] text-zinc-500">{offerings.length}</span></div>
    {!offerings.length && <div className="rounded-xl border border-dashed border-zinc-800 px-4 py-6 text-center text-xs text-zinc-600">No products or formulations selected yet.</div>}
    {offerings.map((line, index) => <div key={line.key} className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3">
      <div className="mb-3 flex items-start justify-between gap-3"><div className="min-w-0 flex-1">{line.customSolutionName != null ? <input aria-label={`Custom solution ${index + 1} name`} value={line.customSolutionName ?? ''} onChange={(event) => update(index, { customSolutionName: event.target.value, displayName: event.target.value })} placeholder="Describe the custom formulation or solution" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-xs text-zinc-100 outline-none focus:border-[#66d9bd]" /> : <p className="text-xs font-medium text-zinc-200">{line.displayName}</p>}<p className="mt-1 font-mono text-[9px] text-zinc-600">{line.displayCode}{line.formulationId ? ' · Formulation' : line.customSolutionName != null ? ' · Free-form solution' : ' · Product catalog'}</p></div><button type="button" aria-label={`Remove ${line.displayName || 'offering'}`} onClick={() => onChange(offerings.filter((_, itemIndex) => itemIndex !== index))} className="rounded-lg p-1.5 text-zinc-600 hover:bg-rose-500/10 hover:text-rose-400"><X className="h-3.5 w-3.5" /></button></div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
        <label className="space-y-1"><span className="text-[9px] uppercase text-zinc-600">Quantity</span><input type="text" inputMode="decimal" value={line.quantity ?? ''} onChange={(event) => { const value = event.target.value; if (/^\d*\.?\d{0,3}$/.test(value)) update(index, { quantity: value }); }} placeholder="0" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-white outline-none focus:border-[#66d9bd]" /></label>
        <label className="space-y-1"><span className="text-[9px] uppercase text-zinc-600">Unit</span><select value={line.quantityUnit ?? 'kg'} onChange={(event) => update(index, { quantityUnit: event.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-white outline-none focus:border-[#66d9bd]">{['kg','g','MT','units','samples'].map((unit) => <option key={unit}>{unit}</option>)}</select></label>
        <label className="space-y-1"><span className="text-[9px] uppercase text-zinc-600">Base cost / unit</span>{line.customSolutionName != null ? <input type="number" min="0" step="0.01" value={line.baseCostPerUnit ?? ''} onChange={(event) => updatePricing(index, { baseCostPerUnit: event.target.value })} placeholder="₹0" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-white outline-none focus:border-[#66d9bd] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" /> : <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-2 text-xs text-zinc-300">{formatCurrency(Number(line.baseCostPerUnit) || 0)}</div>}</label>
        <label className="space-y-1"><span className="text-[9px] uppercase text-zinc-600">Markup %</span><input type="number" min="0" step="0.1" value={line.markupPercent ?? ''} onChange={(event) => updatePricing(index, { markupPercent: event.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-white outline-none focus:border-[#66d9bd] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" /></label>
        <div className="space-y-1"><span className="text-[9px] uppercase text-zinc-600">Proposal price / unit</span><div className="rounded-lg border border-[#66d9bd]/20 bg-[#66d9bd]/5 p-2 text-xs font-medium text-[#66d9bd]">{formatCurrency(Number(line.unitPrice) || 0)}</div></div>
        <div className="space-y-1"><span className="text-[9px] uppercase text-zinc-600">Line total</span><div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-2 text-xs font-medium text-[#D4A017]">{formatCurrency((Number(line.quantity) || 0) * (Number(line.unitPrice) || 0))}</div></div>
      </div>
      <input aria-label={`${line.displayName || 'Offering'} notes`} value={line.notes ?? ''} onChange={(event) => update(index, { notes: event.target.value })} placeholder="Solution details, specifications or commercial notes" className="mt-2 w-full rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-xs text-zinc-300 outline-none focus:border-[#66d9bd]" />
    </div>)}
  </div>;
}

function OfferingSelect({ icon, label, valueLabel, count, onSelect, children }: { icon: React.ReactNode; label: string; valueLabel: string; count: number; onSelect: (value: string) => void; children: React.ReactNode }) {
  return <label className="space-y-1.5"><span className="flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-zinc-500"><span className="flex items-center gap-1.5">{icon}{label}</span><span className="font-mono text-zinc-600">{count}</span></span><select value="" onChange={(event) => onSelect(event.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-2.5 text-xs text-zinc-100 outline-none focus:border-[#66d9bd]"><option value="">{valueLabel}</option>{children}</select></label>;
}
