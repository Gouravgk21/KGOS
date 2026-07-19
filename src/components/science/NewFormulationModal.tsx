'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Plus, Trash2, X } from 'lucide-react';
import { createKafsFormulation, updateKafsFormulation, type CreateKafsFormulationInput } from '@/app/actions/kafsHub';

type Option = { id: string; name: string; code?: string; basePricePerKg?: number };
type ApplicationOption = Option & { industry: string };
export type NewFormulationIngredient = { ingredientId: string; quantity: string; unit: string; functionId: string; processingStage: string; additionTemperature: string; mixingTimeMin: string; hydrationTimeMin: string; criticalControlPoint: boolean; remarks: string; processingNotes: string };
type FormulationForm = Omit<CreateKafsFormulationInput, 'ingredients'>;
export type FormulationTemplate = { id: string; sourceLabel: string; form: FormulationForm; ingredients: NewFormulationIngredient[] };

const initialForm: FormulationForm = {
  formulationCode: '', name: '', commercialName: '', category: '', productFamily: '', productType: '', description: '', brand: '', productStatus: 'DEVELOPMENT', appearance: '', color: '', odor: '', packaging: '', storageCondition: '', customerId: '', applicationId: '', application: '', applicationCategory: '', industry: '', process: '', version: '1.0', customerType: '', customerCategory: '', processingMethod: '', processType: '', additionSequence: '', hydrationTemperature: '', processingTemperature: '', mixingSpeedRpm: '', hydrationTimeMin: '', pHMin: '', pHMax: '', dosageMin: '', dosageRecommended: '', dosageMax: '', dosageUnit: '%', shelfLifeMonths: '', batchSize: '', batchUnit: 'kg', yieldPercent: '', storage: '', remarks: '', status: 'DRAFT', approvalStatus: 'DRAFT', metadata: '{}', isActive: true,
};

const inputClass = 'w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500/40';
const numberClass = `${inputClass} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`;

const blankIngredient = (ingredientId = ''): NewFormulationIngredient => ({ ingredientId, quantity: '', unit: 'kg', functionId: '', processingStage: '', additionTemperature: '', mixingTimeMin: '', hydrationTimeMin: '', criticalControlPoint: false, remarks: '', processingNotes: '' });

export default function NewFormulationModal({ open, onClose, ingredients, functions, applications, customers, template, mode = 'create' }: { open: boolean; onClose: () => void; ingredients: Option[]; functions: Option[]; applications: ApplicationOption[]; customers: Option[]; template?: FormulationTemplate; mode?: 'create' | 'edit' }) {
  const router = useRouter();
  const [form, setForm] = useState(initialForm);
  const [recipeRows, setRecipeRows] = useState<NewFormulationIngredient[]>([blankIngredient(ingredients[0]?.id)]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const totalQuantity = useMemo(() => recipeRows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0), [recipeRows]);
  const calculatedCostPerKg = useMemo(() => {
    const factor: Record<string, number> = { kg: 1, g: 0.001, mg: 0.000001, L: 1, mL: 0.001, '%': 1, parts: 1 };
    const totals = recipeRows.reduce((result, row) => {
      const weight = (Number(row.quantity) || 0) * (factor[row.unit] ?? 1);
      const price = ingredients.find((ingredient) => ingredient.id === row.ingredientId)?.basePricePerKg ?? 0;
      return { weight: result.weight + weight, cost: result.cost + weight * price };
    }, { weight: 0, cost: 0 });
    return totals.weight > 0 ? totals.cost / totals.weight : 0;
  }, [recipeRows, ingredients]);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && template) {
      setForm({ ...template.form });
      setRecipeRows(template.ingredients.length ? template.ingredients.map((row) => ({ ...row })) : [blankIngredient(ingredients[0]?.id)]);
    } else if (template) {
      setForm({ ...template.form, formulationCode: '', name: `${template.form.name} - Variant`, status: 'DRAFT', approvalStatus: 'DRAFT' });
      setRecipeRows(template.ingredients.length ? template.ingredients.map((row) => ({ ...row })) : [blankIngredient(ingredients[0]?.id)]);
    } else {
      setForm(initialForm);
      setRecipeRows([blankIngredient(ingredients[0]?.id)]);
    }
    setError('');
  }, [open, template, ingredients, mode]);

  if (!open) return null;
  const set = (name: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [name]: value }));
  const updateIngredient = (index: number, changes: Partial<NewFormulationIngredient>) => setRecipeRows((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, ...changes } : row));
  const close = () => { if (!saving) { setError(''); onClose(); } };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const input = { ...form, ingredients: recipeRows };
      if (mode === 'edit' && template) await updateKafsFormulation(template.id, input);
      else await createKafsFormulation(input);
      setForm(initialForm);
      setRecipeRows([blankIngredient(ingredients[0]?.id)]);
      onClose(); router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : `Unable to ${mode === 'edit' ? 'update' : 'create'} formulation.`); }
    finally { setSaving(false); }
  };

  const editing = mode === 'edit';
  const title = editing ? 'Edit custom formulation' : template ? 'Create from existing formulation' : 'Create new formulation';
  const description = editing && template ? `Editing ${template.sourceLabel}. Update master data, ingredients, quantities and process values in one place.` : template ? `Starting from ${template.sourceLabel}. A separate new formulation will be created; the original will not change.` : 'Complete formulation master and ingredient composition';

  return <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
    <form onSubmit={submit} className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1f1f1f] shadow-2xl">
      <div className="flex items-start justify-between border-b border-white/10 px-5 py-4"><div><p className="text-[10px] font-medium uppercase tracking-[0.16em] text-emerald-400">KAFS HUB / Formulations</p><h2 className="mt-1 text-lg font-semibold text-zinc-100">{title}</h2><p className="mt-1 text-xs text-zinc-500">{description}</p></div><button type="button" onClick={close} aria-label={`Close ${title.toLowerCase()} modal`} className="rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-white"><X className="h-4 w-4" /></button></div>
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        <fieldset className="grid gap-4 rounded-xl border border-white/10 p-4 md:grid-cols-3"><legend className="px-2 text-xs font-semibold text-zinc-300">Identity and relationships</legend>
          <Field label="Formulation code *"><input required value={form.formulationCode} onChange={(e) => set('formulationCode', e.target.value)} className={inputClass} /></Field>
          <Field label="Formulation name *"><input required value={form.name} onChange={(e) => set('name', e.target.value)} className={inputClass} /></Field>
          <Field label="Version"><input value={form.version} onChange={(e) => set('version', e.target.value)} className={inputClass} /></Field>
          <Field label="Future product"><span className="flex h-[38px] items-center rounded-lg border border-white/10 bg-black/20 px-3 text-xs text-zinc-500">Not assigned until this formulation becomes a product</span></Field>
          <Field label="Customer"><select value={form.customerId} onChange={(e) => set('customerId', e.target.value)} className={inputClass}><option value="">General / no customer</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Application record"><select value={form.applicationId} onChange={(e) => { const item = applications.find((a) => a.id === e.target.value); setForm((current) => ({ ...current, applicationId: e.target.value, application: item?.name ?? current.application, industry: item?.industry ?? current.industry })); }} className={inputClass}><option value="">Not linked</option>{applications.map((a) => <option key={a.id} value={a.id}>{a.industry} · {a.name}</option>)}</select></Field>
          <Field label="Application"><input value={form.application} onChange={(e) => set('application', e.target.value)} className={inputClass} /></Field>
          <Field label="Application category"><input value={form.applicationCategory} onChange={(e) => set('applicationCategory', e.target.value)} className={inputClass} /></Field>
          <Field label="Industry"><input value={form.industry} onChange={(e) => set('industry', e.target.value)} className={inputClass} /></Field>
          <Field label="Customer type"><input value={form.customerType} onChange={(e) => set('customerType', e.target.value)} className={inputClass} /></Field>
          <Field label="Customer category"><input value={form.customerCategory} onChange={(e) => set('customerCategory', e.target.value)} className={inputClass} /></Field>
          <Field label="Active"><span className="flex h-[38px] items-center justify-between rounded-lg border border-white/10 bg-black/20 px-3 text-sm text-zinc-300">Available for use<input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} className="h-4 w-4 accent-emerald-500" /></span></Field>
        </fieldset>

        <fieldset className="grid gap-4 rounded-xl border border-blue-500/20 bg-blue-500/[0.03] p-4 md:grid-cols-4"><legend className="px-2 text-xs font-semibold text-blue-300">Future product profile</legend>
          <p className="md:col-span-4 text-xs leading-5 text-zinc-500">These fields prepare the formulation to become a product later. Its reference cost per kg is calculated from ingredient prices and recipe quantities.</p>
          <Field label="Commercial name"><input value={form.commercialName ?? ''} onChange={(e) => set('commercialName', e.target.value)} className={inputClass} /></Field><Field label="Category"><input value={form.category ?? ''} onChange={(e) => set('category', e.target.value)} className={inputClass} /></Field><Field label="Product family"><input value={form.productFamily ?? ''} onChange={(e) => set('productFamily', e.target.value)} className={inputClass} /></Field><Field label="Product type"><input value={form.productType ?? ''} onChange={(e) => set('productType', e.target.value)} className={inputClass} /></Field>
          <Field label="Brand"><input value={form.brand ?? ''} onChange={(e) => set('brand', e.target.value)} className={inputClass} /></Field><Field label="Product status"><select value={form.productStatus ?? 'DEVELOPMENT'} onChange={(e) => set('productStatus', e.target.value)} className={inputClass}>{['DEVELOPMENT','TRIAL','READY','ACTIVE','INACTIVE'].map((status) => <option key={status}>{status}</option>)}</select></Field><Field label="Appearance"><input value={form.appearance ?? ''} onChange={(e) => set('appearance', e.target.value)} className={inputClass} /></Field><Field label="Color"><input value={form.color ?? ''} onChange={(e) => set('color', e.target.value)} className={inputClass} /></Field>
          <Field label="Odor"><input value={form.odor ?? ''} onChange={(e) => set('odor', e.target.value)} className={inputClass} /></Field><Field label="Packaging"><input value={form.packaging ?? ''} onChange={(e) => set('packaging', e.target.value)} className={inputClass} /></Field><Field label="Storage condition" wide><input value={form.storageCondition ?? ''} onChange={(e) => set('storageCondition', e.target.value)} className={inputClass} /></Field><Field label="Product description" wide><textarea rows={2} value={form.description ?? ''} onChange={(e) => set('description', e.target.value)} className={inputClass} /></Field>
          <div className="md:col-span-2 rounded-lg border border-blue-500/20 bg-blue-500/[0.06] p-3"><p className="text-[10px] uppercase tracking-wider text-zinc-500">Calculated ingredient cost</p><p className="mt-1 text-sm font-semibold text-blue-300">₹{calculatedCostPerKg.toLocaleString('en-IN', { maximumFractionDigits: 2 })} / kg</p></div>
        </fieldset>

        <fieldset className="space-y-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.03] p-4"><legend className="px-2 text-xs font-semibold text-emerald-300">Ingredients and quantities *</legend>
          <p className="text-xs text-zinc-500">Percentages are calculated automatically from the entered quantities.</p>
          {recipeRows.map((row, index) => <div key={index} className="grid gap-3 rounded-lg border border-white/10 bg-black/10 p-3 md:grid-cols-4">
            <Field label={`Ingredient ${index + 1}`}><select required value={row.ingredientId} onChange={(e) => updateIngredient(index, { ingredientId: e.target.value })} className={inputClass}><option value="">Select ingredient</option>{ingredients.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name} · ₹{Number(item.basePricePerKg ?? 0).toLocaleString('en-IN')}/kg</option>)}</select></Field>
            <Field label="Quantity"><input required type="number" min="0.001" step="0.001" value={row.quantity} onChange={(e) => updateIngredient(index, { quantity: e.target.value })} className={numberClass} /></Field>
            <Field label="Unit"><select value={row.unit} onChange={(e) => updateIngredient(index, { unit: e.target.value })} className={inputClass}>{['kg','g','mg','L','mL','%','parts'].map((unit) => <option key={unit}>{unit}</option>)}</select></Field>
            <Field label="Function"><select value={row.functionId} onChange={(e) => updateIngredient(index, { functionId: e.target.value })} className={inputClass}><option value="">Not assigned</option>{functions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
            <Field label="Processing stage"><input value={row.processingStage} onChange={(e) => updateIngredient(index, { processingStage: e.target.value })} className={inputClass} /></Field>
            <NumberField label="Addition temperature °C" value={row.additionTemperature} setValue={(value) => updateIngredient(index, { additionTemperature: value })} />
            <NumberField label="Mixing time (min)" value={row.mixingTimeMin} setValue={(value) => updateIngredient(index, { mixingTimeMin: value })} step="1" />
            <NumberField label="Hydration time (min)" value={row.hydrationTimeMin} setValue={(value) => updateIngredient(index, { hydrationTimeMin: value })} step="1" />
            <Field label="Critical control point"><span className="flex h-[38px] items-center justify-between rounded-lg border border-white/10 bg-black/20 px-3 text-xs text-zinc-400">Required<input type="checkbox" checked={row.criticalControlPoint} onChange={(e) => updateIngredient(index, { criticalControlPoint: e.target.checked })} className="h-4 w-4 accent-emerald-500" /></span></Field>
            <Field label="Remarks"><input value={row.remarks} onChange={(e) => updateIngredient(index, { remarks: e.target.value })} className={inputClass} /></Field>
            <Field label="Processing notes" wide><input value={row.processingNotes} onChange={(e) => updateIngredient(index, { processingNotes: e.target.value })} className={inputClass} /></Field>
            <button type="button" onClick={() => setRecipeRows((current) => current.filter((_, rowIndex) => rowIndex !== index))} disabled={recipeRows.length === 1} aria-label={`Remove ingredient ${index + 1}`} className="mt-5 justify-self-end rounded-lg p-2 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
          </div>)}
          <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" onClick={() => setRecipeRows((current) => [...current, blankIngredient()])} className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/25 px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-500/10"><Plus className="h-3.5 w-3.5" /> Add another ingredient</button><span className="text-xs text-zinc-500">Total entered quantity: <b className="text-zinc-200">{totalQuantity.toLocaleString('en-IN')}</b> · Calculated cost: <b className="text-emerald-300">₹{calculatedCostPerKg.toLocaleString('en-IN', { maximumFractionDigits: 2 })}/kg</b></span></div>
        </fieldset>

        <fieldset className="grid gap-4 rounded-xl border border-white/10 p-4 md:grid-cols-4"><legend className="px-2 text-xs font-semibold text-zinc-300">Process conditions</legend>
          <NumberField label="Hydration temperature °C" value={form.hydrationTemperature} setValue={(v) => set('hydrationTemperature', v)} /><NumberField label="Processing temperature °C" value={form.processingTemperature} setValue={(v) => set('processingTemperature', v)} /><NumberField label="Mixing speed RPM" value={form.mixingSpeedRpm} setValue={(v) => set('mixingSpeedRpm', v)} step="1" /><NumberField label="Hydration time (min)" value={form.hydrationTimeMin} setValue={(v) => set('hydrationTimeMin', v)} step="1" />
          <Field label="Process type"><input value={form.processType} onChange={(e) => set('processType', e.target.value)} className={inputClass} /></Field><Field label="Processing method"><input value={form.processingMethod} onChange={(e) => set('processingMethod', e.target.value)} className={inputClass} /></Field><Field label="Process" wide><textarea rows={2} value={form.process} onChange={(e) => set('process', e.target.value)} className={inputClass} /></Field><Field label="Addition sequence" wide><textarea rows={2} value={form.additionSequence} onChange={(e) => set('additionSequence', e.target.value)} className={inputClass} /></Field>
        </fieldset>

        <fieldset className="grid gap-4 rounded-xl border border-white/10 p-4 md:grid-cols-4"><legend className="px-2 text-xs font-semibold text-zinc-300">Technical targets and dosage</legend>
          <NumberField label="pH minimum" value={form.pHMin} setValue={(v) => set('pHMin', v)} /><NumberField label="pH maximum" value={form.pHMax} setValue={(v) => set('pHMax', v)} /><NumberField label="Dosage minimum" value={form.dosageMin} setValue={(v) => set('dosageMin', v)} /><NumberField label="Dosage recommended" value={form.dosageRecommended} setValue={(v) => set('dosageRecommended', v)} /><NumberField label="Dosage maximum" value={form.dosageMax} setValue={(v) => set('dosageMax', v)} /><Field label="Dosage unit"><input value={form.dosageUnit} onChange={(e) => set('dosageUnit', e.target.value)} className={inputClass} /></Field><NumberField label="Shelf life (months)" value={form.shelfLifeMonths} setValue={(v) => set('shelfLifeMonths', v)} step="1" />
        </fieldset>

        <fieldset className="grid gap-4 rounded-xl border border-white/10 p-4 md:grid-cols-4"><legend className="px-2 text-xs font-semibold text-zinc-300">Batch, approval and storage</legend>
          <NumberField label="Batch size" value={form.batchSize} setValue={(v) => set('batchSize', v)} /><Field label="Batch unit"><input value={form.batchUnit} onChange={(e) => set('batchUnit', e.target.value)} className={inputClass} /></Field><NumberField label="Yield %" value={form.yieldPercent} setValue={(v) => set('yieldPercent', v)} /><Field label="Status"><select value={form.status} onChange={(e) => set('status', e.target.value)} className={inputClass}>{['DRAFT','ACTIVE','ARCHIVED','TRIAL'].map((v) => <option key={v}>{v}</option>)}</select></Field><Field label="Approval status"><select value={form.approvalStatus} onChange={(e) => set('approvalStatus', e.target.value)} className={inputClass}>{['DRAFT','PENDING','APPROVED','REJECTED'].map((v) => <option key={v}>{v}</option>)}</select></Field><Field label="Storage" wide><textarea rows={2} value={form.storage} onChange={(e) => set('storage', e.target.value)} className={inputClass} /></Field><Field label="Remarks" wide><textarea rows={3} value={form.remarks} onChange={(e) => set('remarks', e.target.value)} className={inputClass} /></Field><Field label="Metadata JSON" wide><textarea rows={3} value={form.metadata} onChange={(e) => set('metadata', e.target.value)} className={`${inputClass} font-mono text-xs`} /></Field>
        </fieldset>
      </div>
      <div className="flex items-center justify-between border-t border-white/10 px-5 py-4"><p className="pr-4 text-xs text-rose-400">{error}</p><div className="flex shrink-0 gap-2"><button type="button" onClick={close} disabled={saving} className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-zinc-400 hover:bg-white/5">Cancel</button><button type="submit" disabled={saving || !ingredients.length} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-black hover:bg-emerald-400 disabled:opacity-50">{saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}{saving ? (editing ? 'Updating…' : 'Creating…') : (editing ? 'Update formulation' : 'Create formulation')}</button></div></div>
    </form>
  </div>;
}

function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) { return <label className={`space-y-1.5 ${wide ? 'md:col-span-2' : ''}`}><span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">{label}</span>{children}</label>; }
function NumberField({ label, value, setValue, step = '0.01' }: { label: string; value?: string; setValue: (value: string) => void; step?: string }) { return <Field label={label}><input type="number" step={step} value={value ?? ''} onChange={(e) => setValue(e.target.value)} className={numberClass} /></Field>; }
