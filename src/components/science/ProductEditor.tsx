'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Pencil, X } from 'lucide-react';
import { executePrismaMutation } from '@/app/actions/prismaDb';

type EditableProduct = {
  id: string;
  productCode: string;
  productName: string;
  commercialName: string;
  category: string;
  productFamily: string;
  productType: string;
  description: string;
  brand: string;
  productStatus: string;
  appearance: string;
  color: string;
  odor: string;
  shelfLifeMonths: string;
  packaging: string;
  storageCondition: string;
  basePricePerKg: string;
  version: string;
  isActive: boolean;
};

const textFields: Array<{ key: keyof EditableProduct; label: string; required?: boolean; multiline?: boolean }> = [
  { key: 'productCode', label: 'Product code', required: true },
  { key: 'productName', label: 'Product name', required: true },
  { key: 'commercialName', label: 'Commercial name' },
  { key: 'category', label: 'Category', required: true },
  { key: 'productFamily', label: 'Product family' },
  { key: 'productType', label: 'Product type' },
  { key: 'brand', label: 'Brand' },
  { key: 'productStatus', label: 'Product status', required: true },
  { key: 'appearance', label: 'Appearance' },
  { key: 'color', label: 'Color' },
  { key: 'odor', label: 'Odor' },
  { key: 'packaging', label: 'Packaging', multiline: true },
  { key: 'storageCondition', label: 'Storage condition', multiline: true },
  { key: 'version', label: 'Version', required: true },
  { key: 'description', label: 'Description', multiline: true },
];

function emptyToNull(value: string) {
  const normalized = value.trim();
  return normalized === '' ? null : normalized;
}

export default function ProductEditor({ product }: { product: EditableProduct }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(product);

  const updateField = (key: keyof EditableProduct, value: string | boolean) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const close = () => {
    if (saving) return;
    setForm(product);
    setError('');
    setOpen(false);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await executePrismaMutation('products', 'update', {
        id: product.id,
        changes: {
          productCode: form.productCode.trim(),
          productName: form.productName.trim(),
          commercialName: emptyToNull(form.commercialName),
          category: form.category.trim(),
          productFamily: emptyToNull(form.productFamily),
          productType: emptyToNull(form.productType),
          description: emptyToNull(form.description),
          brand: emptyToNull(form.brand),
          productStatus: form.productStatus.trim().toUpperCase(),
          appearance: emptyToNull(form.appearance),
          color: emptyToNull(form.color),
          odor: emptyToNull(form.odor),
          shelfLifeMonths: form.shelfLifeMonths === '' ? null : Number(form.shelfLifeMonths),
          packaging: emptyToNull(form.packaging),
          storageCondition: emptyToNull(form.storageCondition),
          basePricePerKg: Number(form.basePricePerKg),
          version: form.version.trim(),
          isActive: form.isActive,
        },
      });
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update this product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:border-emerald-500/30 hover:bg-emerald-500/10 hover:text-emerald-300"
        aria-label={`Edit ${product.productName}`}
      >
        <Pencil className="h-3 w-3" /> Edit
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby={`edit-${product.id}`}>
          <form onSubmit={save} className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1f1f1f] shadow-2xl">
            <div className="flex items-start justify-between border-b border-white/10 px-5 py-4">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-emerald-400">KAFS HUB / Product master</p>
                <h2 id={`edit-${product.id}`} className="mt-1 text-lg font-semibold text-zinc-100">Edit {product.productName}</h2>
              </div>
              <button type="button" onClick={close} className="rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-zinc-200" aria-label="Close editor"><X className="h-4 w-4" /></button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1.5">
                <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Base price / kg</span>
                <div className="flex rounded-lg border border-amber-500/25 bg-amber-500/[0.06] focus-within:border-amber-400/60">
                  <span className="border-r border-amber-500/20 px-3 py-2 text-sm text-amber-300">₹</span>
                  <input type="number" min="0" step="0.01" required value={form.basePricePerKg} onChange={(event) => updateField('basePricePerKg', event.target.value)} className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-zinc-100 outline-none" />
                </div>
              </label>
              <label className="space-y-1.5">
                <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Shelf life (months)</span>
                <input type="number" min="0" step="1" value={form.shelfLifeMonths} onChange={(event) => updateField('shelfLifeMonths', event.target.value)} className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500/40" />
              </label>
              <label className="flex items-end">
                <span className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 text-sm text-zinc-300">
                  Active product
                  <input type="checkbox" checked={form.isActive} onChange={(event) => updateField('isActive', event.target.checked)} className="h-4 w-4 accent-emerald-500" />
                </span>
              </label>

              {textFields.map((field) => (
                <label key={field.key} className={`space-y-1.5 ${field.multiline ? 'sm:col-span-2 lg:col-span-3' : ''}`}>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">{field.label}</span>
                  {field.multiline ? (
                    <textarea rows={3} required={field.required} value={String(form[field.key])} onChange={(event) => updateField(field.key, event.target.value)} className="w-full resize-y rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500/40" />
                  ) : (
                    <input required={field.required} value={String(form[field.key])} onChange={(event) => updateField(field.key, event.target.value)} className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500/40" />
                  )}
                </label>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-white/10 px-5 py-4">
              <p className="text-xs text-rose-400">{error}</p>
              <div className="flex gap-2">
                <button type="button" onClick={close} disabled={saving} className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-zinc-400 hover:bg-white/5 hover:text-white">Cancel</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-black transition hover:bg-emerald-400 disabled:opacity-60">
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                  {saving ? 'Updating…' : 'Update product'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
