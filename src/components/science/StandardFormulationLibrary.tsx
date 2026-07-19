'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Pencil, Search, ShieldCheck, X } from 'lucide-react';
import { convertCustomFormulationToStandard } from '@/app/actions/kafsHub';

export type StandardFormulationDetail = {
  id: string; code: string; name: string; version: string; status: string; approvalStatus: string; productName: string; industry: string; application: string; applicationCategory: string;
  hydrationTemperature: string; processingTemperature: string; mixingSpeedRpm: string; hydrationTimeMin: string; pHMin: string; pHMax: string; dosageMin: string; dosageRecommended: string; dosageMax: string; dosageUnit: string;
  process: string; processingMethod: string; processType: string; additionSequence: string; batchSize: string; batchUnit: string; yieldPercent: string; shelfLifeMonths: string; storage: string; remarks: string;
  costPerKg: string;
  ingredients: Array<{ id: string; sequence: number; name: string; code: string; percentage: string; quantity: string; unit: string; ingredientPricePerKg: number; gramsPerKg: number; costContribution: number; costSharePercent: number; functionName: string; processingStage: string; additionTemperature: string; mixingTimeMin: string; hydrationTimeMin: string; criticalControlPoint: boolean; remarks: string }>;
};

const shown = (value: string, suffix = '') => value ? `${value}${suffix}` : 'Not recorded';

export default function StandardFormulationLibrary({ rows, variant = 'standard', onEdit }: { rows: StandardFormulationDetail[]; variant?: 'standard' | 'custom'; onEdit?: (id: string) => void }) {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<StandardFormulationDetail | null>(null);
  const [confirmConversion, setConfirmConversion] = useState(false);
  const [converting, setConverting] = useState(false);
  const [conversionError, setConversionError] = useState('');
  const filtered = useMemo(() => rows.filter((row) => `${row.code} ${row.name} ${row.industry} ${row.application}`.toLowerCase().includes(search.toLowerCase())), [rows, search]);
  const editable = variant === 'custom';

  const closeDetails = () => {
    if (converting) return;
    setSelected(null);
    setConfirmConversion(false);
    setConversionError('');
  };

  const convertToStandard = async () => {
    if (!selected || converting) return;
    setConverting(true);
    setConversionError('');
    try {
      await convertCustomFormulationToStandard(selected.id);
      setSelected(null);
      setConfirmConversion(false);
      router.refresh();
    } catch (caught) {
      setConversionError(caught instanceof Error ? caught.message : 'Unable to convert this formulation.');
    } finally {
      setConverting(false);
    }
  };

  return <>
    <div className="relative max-w-md"><Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-600" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${editable ? 'custom' : 'standard'} formulations`} className="w-full rounded-lg border border-white/10 bg-[#181818] py-2 pl-9 pr-3 text-sm text-zinc-100 outline-none focus:border-emerald-500/40" /></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {filtered.map((row) => <button key={row.id} type="button" onClick={() => setSelected(row)} aria-label={`View ${row.name}`} className="group flex min-h-48 flex-col rounded-xl border border-white/10 bg-[#202020] p-4 text-left transition hover:border-emerald-500/30 hover:bg-emerald-500/[0.04]">
        <div className="flex items-start justify-between gap-3"><span className="rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] text-emerald-300">{row.code}</span><span className="rounded-full border border-white/10 px-2 py-1 text-[9px] uppercase tracking-wider text-zinc-500">{editable ? 'Custom · editable' : 'Standard · read only'}</span></div>
        <h3 className="mt-4 text-sm font-semibold text-zinc-100 group-hover:text-emerald-300">{row.name}</h3>
        <p className="mt-2 text-xs leading-5 text-zinc-500">{shown(row.industry)} / {shown(row.application)}</p>
        <div className="mt-auto grid grid-cols-4 gap-2 border-t border-white/[0.06] pt-4 text-center"><Metric label="Version" value={row.version} /><Metric label="Ingredients" value={String(row.ingredients.length)} /><Metric label="Cost / kg" value={`₹${row.costPerKg}`} /><Metric label="Status" value={row.approvalStatus} /></div>
      </button>)}
      {!filtered.length && <div className="col-span-full rounded-xl border border-dashed border-white/10 py-12 text-center text-sm text-zinc-500">No {editable ? 'custom' : 'standard'} formulations match the search.</div>}
    </div>

    {selected && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`${editable ? 'Custom' : 'Standard'} formulation ${selected.name}`}>
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1f1f1f] shadow-2xl">
        <div className="flex items-start justify-between border-b border-white/10 px-5 py-4"><div><p className="text-[10px] font-medium uppercase tracking-[0.16em] text-emerald-400">{editable ? 'Custom formulation · Editable' : 'Predefined standard formulation · Read only'}</p><h2 className="mt-1 text-lg font-semibold text-zinc-100">{selected.code} · {selected.name}</h2><p className="mt-1 text-xs text-zinc-500">Version {selected.version} · {selected.approvalStatus}</p></div><button type="button" onClick={closeDetails} disabled={converting} aria-label={`Close ${editable ? 'custom' : 'standard'} formulation details`} className="rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-white disabled:opacity-40"><X className="h-4 w-4" /></button></div>
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><Info label="Product" value={selected.productName} /><Info label="Calculated ingredient cost / kg" value={`₹${selected.costPerKg}`} /><Info label="Industry" value={selected.industry} /><Info label="Application" value={selected.application} /><Info label="Category" value={selected.applicationCategory} /></div>
          <section className="overflow-hidden rounded-xl border border-blue-500/20 bg-blue-500/[0.025]">
            <div className="flex flex-col gap-1 border-b border-white/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-xs font-semibold text-blue-200">Price distribution for 1 kg</h3><p className="mt-1 text-[10px] text-zinc-500">Ingredient quantity × ingredient price/kg. Total excludes processing, packaging, overhead and margin.</p></div><p className="text-sm font-semibold text-blue-300">Total ₹{selected.costPerKg} / kg</p></div>
            <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-black/10 text-[10px] uppercase tracking-wider text-zinc-500"><tr>{['Ingredient','Quantity in 1 kg','Recipe share','Ingredient price / kg','Cost in 1 kg','Cost share'].map((head) => <th key={head} className="px-4 py-3 font-medium">{head}</th>)}</tr></thead><tbody className="divide-y divide-white/[0.06]">{selected.ingredients.map((item) => <tr key={`cost-${item.id}`}><td className="px-4 py-3 font-medium text-zinc-100">{item.name}<div className="font-mono text-[10px] text-zinc-600">{item.code}</div></td><td className="px-4 py-3 text-zinc-300">{item.gramsPerKg.toLocaleString('en-IN', { maximumFractionDigits: 3 })} g</td><td className="px-4 py-3 text-zinc-300">{Number(item.percentage).toLocaleString('en-IN', { maximumFractionDigits: 3 })}%</td><td className="px-4 py-3 text-zinc-300">₹{item.ingredientPricePerKg.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</td><td className="px-4 py-3 font-medium text-blue-300">₹{item.costContribution.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td><td className="min-w-36 px-4 py-3"><div className="mb-1 flex items-center justify-between gap-2 text-[10px] text-zinc-400"><span>{item.costSharePercent.toLocaleString('en-IN', { maximumFractionDigits: 1 })}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-blue-400" style={{ width: `${Math.min(100, Math.max(0, item.costSharePercent))}%` }} /></div></td></tr>)}</tbody><tfoot className="border-t border-blue-500/20 bg-blue-500/[0.04]"><tr><td className="px-4 py-3 font-semibold text-zinc-200">Total formulation</td><td className="px-4 py-3 font-semibold text-zinc-200">1,000 g</td><td className="px-4 py-3 font-semibold text-zinc-200">100%</td><td className="px-4 py-3 text-zinc-500">—</td><td className="px-4 py-3 font-semibold text-blue-300">₹{selected.costPerKg}</td><td className="px-4 py-3 font-semibold text-zinc-200">100%</td></tr></tfoot></table></div>
          </section>
          <section className="rounded-xl border border-white/10"><h3 className="border-b border-white/10 px-4 py-3 text-xs font-semibold text-zinc-200">Ingredient recipe</h3><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="bg-black/10 text-[10px] uppercase tracking-wider text-zinc-500"><tr>{['#','Ingredient','Percentage / quantity','Function','Process stage','Controls & notes'].map((head) => <th key={head} className="px-4 py-3 font-medium">{head}</th>)}</tr></thead><tbody className="divide-y divide-white/[0.06]">{selected.ingredients.map((item) => <tr key={item.id}><td className="px-4 py-3 text-zinc-500">{item.sequence}</td><td className="px-4 py-3 font-medium text-zinc-100">{item.name}<div className="font-mono text-[10px] text-zinc-600">{item.code}</div></td><td className="px-4 py-3 text-zinc-300">{shown(item.percentage, '%')}<br/>{shown(item.quantity)} {item.unit}</td><td className="px-4 py-3 text-zinc-300">{shown(item.functionName)}</td><td className="px-4 py-3 text-zinc-300">{shown(item.processingStage)}<br/>Add at {shown(item.additionTemperature, ' °C')}</td><td className="px-4 py-3 text-zinc-400">Mix {shown(item.mixingTimeMin, ' min')} · Hydrate {shown(item.hydrationTimeMin, ' min')}<br/>CCP: {item.criticalControlPoint ? 'Yes' : 'No'}<br/>{shown(item.remarks)}</td></tr>)}</tbody></table></div></section>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Info label="Hydration" value={`${shown(selected.hydrationTemperature, ' °C')} · ${shown(selected.hydrationTimeMin, ' min')}`} /><Info label="Processing" value={`${shown(selected.processingTemperature, ' °C')} · ${shown(selected.mixingSpeedRpm, ' rpm')}`} /><Info label="pH range" value={`${shown(selected.pHMin)} – ${shown(selected.pHMax)}`} /><Info label="Dosage min / recommended / max" value={`${shown(selected.dosageMin)} / ${shown(selected.dosageRecommended)} / ${shown(selected.dosageMax)} ${selected.dosageUnit}`} /><Info label="Process" value={selected.process} /><Info label="Method / type" value={`${shown(selected.processingMethod)} · ${shown(selected.processType)}`} /><Info label="Addition sequence" value={selected.additionSequence} /><Info label="Batch / yield" value={`${shown(selected.batchSize)} ${selected.batchUnit} · ${shown(selected.yieldPercent, '%')}`} /><Info label="Shelf life" value={shown(selected.shelfLifeMonths, ' months')} /><Info label="Storage" value={selected.storage} /><Info label="Remarks" value={selected.remarks} /></div>
        </div>
        <div className="border-t border-white/10 px-5 py-4">
          {conversionError && <p className="mb-3 text-xs text-rose-400">{conversionError}</p>}
          {editable && confirmConversion && <div className="mb-3 flex flex-col gap-3 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] p-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-semibold text-amber-200">Convert this formulation to a standard?</p><p className="mt-1 text-[11px] leading-5 text-zinc-500">It will be marked Active and Approved, moved to the standard library, and become read-only.</p></div><div className="flex shrink-0 gap-2"><button type="button" onClick={() => setConfirmConversion(false)} disabled={converting} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300 hover:bg-white/5">Cancel</button><button type="button" onClick={convertToStandard} disabled={converting} className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-3 py-2 text-xs font-semibold text-black hover:bg-amber-300 disabled:opacity-50">{converting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}{converting ? 'Converting…' : 'Confirm conversion'}</button></div></div>}
          <div className="flex flex-wrap items-center justify-end gap-2">{editable && !confirmConversion && <button type="button" onClick={() => setConfirmConversion(true)} className="inline-flex items-center gap-2 rounded-lg border border-amber-500/25 px-4 py-2 text-xs font-medium text-amber-300 hover:bg-amber-500/10"><ShieldCheck className="h-3.5 w-3.5" /> Convert to standard</button>}{editable && onEdit && <button type="button" onClick={() => { const id = selected.id; setSelected(null); setConfirmConversion(false); setConversionError(''); onEdit(id); }} disabled={converting} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-black hover:bg-emerald-400 disabled:opacity-50"><Pencil className="h-3.5 w-3.5" /> Edit formulation</button>}<button type="button" onClick={closeDetails} disabled={converting} className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5 disabled:opacity-40">Close details</button></div>
        </div>
      </div>
    </div>}
  </>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div><p className="text-[9px] uppercase tracking-wider text-zinc-600">{label}</p><p className="mt-1 truncate text-[11px] font-medium text-zinc-300">{value}</p></div>; }
function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-lg border border-white/10 bg-black/10 p-3"><p className="text-[9px] uppercase tracking-wider text-zinc-600">{label}</p><p className="mt-1 text-xs leading-5 text-zinc-300">{shown(value)}</p></div>; }
