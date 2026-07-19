'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Pencil, X } from 'lucide-react';
import { updateKafsRecord, type KafsEntity } from '@/app/actions/kafsHub';

export type KafsEditField = {
  name: string;
  label: string;
  type?: 'text' | 'number' | 'textarea' | 'checkbox' | 'date' | 'url';
  required?: boolean;
  step?: string;
  wide?: boolean;
};

type EditorValue = string | boolean | null;

export default function KafsRecordEditor({
  entity,
  recordId,
  title,
  fields,
  values,
}: {
  entity: KafsEntity;
  recordId: string | Record<string, string>;
  title: string;
  fields: KafsEditField[];
  values: Record<string, EditorValue>;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState(values);

  const close = () => {
    if (saving) return;
    setForm(values);
    setError('');
    setOpen(false);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await updateKafsRecord(entity, recordId, form);
      setOpen(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to update this record.');
    } finally {
      setSaving(false);
    }
  };

  return <>
    <button type="button" onClick={() => setOpen(true)} aria-label={`Edit ${title}`} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:border-emerald-500/30 hover:bg-emerald-500/10 hover:text-emerald-300"><Pencil className="h-3 w-3" /> Edit</button>
    {open && <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Edit ${title}`}>
      <form onSubmit={submit} className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1f1f1f] shadow-2xl">
        <div className="flex items-start justify-between border-b border-white/10 px-5 py-4"><div><p className="text-[10px] font-medium uppercase tracking-[0.16em] text-emerald-400">KAFS HUB / Edit record</p><h2 className="mt-1 text-lg font-semibold text-zinc-100">{title}</h2></div><button type="button" onClick={close} aria-label="Close editor" className="rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-zinc-200"><X className="h-4 w-4" /></button></div>
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2">
          {fields.map((field) => <label key={field.name} className={`space-y-1.5 ${field.wide || field.type === 'textarea' ? 'sm:col-span-2' : ''}`}><span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">{field.label}</span>
            {field.type === 'checkbox' ? <span className="flex items-center justify-between rounded-lg border border-white/10 bg-black/20 px-3 py-2.5 text-sm text-zinc-300">Enabled<input type="checkbox" checked={Boolean(form[field.name])} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.checked }))} className="h-4 w-4 accent-emerald-500" /></span>
            : field.type === 'textarea' ? <textarea rows={3} required={field.required} value={String(form[field.name] ?? '')} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))} className="w-full resize-y rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500/40" />
            : <input type={field.type ?? 'text'} step={field.step} required={field.required} value={String(form[field.name] ?? '')} onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))} className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500/40" />}
          </label>)}
        </div>
        <div className="flex items-center justify-between border-t border-white/10 px-5 py-4"><p className="pr-4 text-xs text-rose-400">{error}</p><div className="flex shrink-0 gap-2"><button type="button" onClick={close} disabled={saving} className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-zinc-400 hover:bg-white/5 hover:text-white">Cancel</button><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-black hover:bg-emerald-400 disabled:opacity-60">{saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}{saving ? 'Updating…' : 'Update record'}</button></div></div>
      </form>
    </div>}
  </>;
}
