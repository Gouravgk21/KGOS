'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, FilePlus2, Pencil, Plus, Search } from 'lucide-react';
import NewFormulationModal, { type FormulationTemplate } from '@/components/science/NewFormulationModal';
import StandardFormulationLibrary, { type StandardFormulationDetail } from '@/components/science/StandardFormulationLibrary';

type FormulationOption = {
  id: string;
  code: string;
  name: string;
  status: string;
  version: string;
};
type SelectOption = { id: string; name: string; code?: string };
type ApplicationOption = SelectOption & { industry: string };

type MainChoice = 'library' | 'custom' | 'create' | null;
type CreateChoice = 'existing' | 'new' | null;

export default function FormulationEntryChooser({ formulations, templates, standardFormulations, customFormulations, ingredients, functions, applications, customers }: { formulations: FormulationOption[]; templates: FormulationTemplate[]; standardFormulations: StandardFormulationDetail[]; customFormulations: StandardFormulationDetail[]; ingredients: SelectOption[]; functions: SelectOption[]; applications: ApplicationOption[]; customers: SelectOption[] }) {
  const [choice, setChoice] = useState<MainChoice>(null);
  const [createChoice, setCreateChoice] = useState<CreateChoice>(null);
  const [selectedId, setSelectedId] = useState(formulations[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);

  const filtered = formulations.filter((row) => `${row.code} ${row.name}`.toLowerCase().includes(search.toLowerCase()));
  const selected = formulations.find((row) => row.id === selectedId);
  const selectedTemplate = templates.find((row) => row.id === selectedId);
  const editingTemplate = templates.find((row) => row.id === editingTemplateId);

  if (choice === 'library') {
    return <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#202020] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-[10px] font-medium uppercase tracking-[0.16em] text-emerald-400">Predefined / standard formulations</p><p className="mt-1 text-sm text-zinc-400">Read-only formulation cards with complete recipe and process details.</p></div>
        <button type="button" onClick={() => setChoice(null)} className="inline-flex items-center gap-2 self-start rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5"><ArrowLeft className="h-3.5 w-3.5" /> Change selection</button>
      </div>
      <StandardFormulationLibrary rows={standardFormulations} />
    </div>;
  }

  if (choice === 'custom') {
    return <div className="space-y-4"><div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#202020] p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[10px] font-medium uppercase tracking-[0.16em] text-blue-400">Custom formulations</p><p className="mt-1 text-sm text-zinc-400">Editable formulation cards with complete recipe and process details.</p></div><button type="button" onClick={() => setChoice(null)} className="inline-flex items-center gap-2 self-start rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5"><ArrowLeft className="h-3.5 w-3.5" /> Change selection</button></div><StandardFormulationLibrary rows={customFormulations} variant="custom" onEdit={(id) => { setEditingTemplateId(id); setNewModalOpen(true); }} /><NewFormulationModal open={newModalOpen} onClose={() => { setNewModalOpen(false); setEditingTemplateId(null); }} ingredients={ingredients} functions={functions} applications={applications} customers={customers} template={editingTemplate} mode="edit" /></div>;
  }

  return <section className="space-y-5 rounded-2xl border border-white/10 bg-[#202020] p-5 sm:p-6">
    <div className="max-w-2xl">
      <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-emerald-400">Choose a formulation workflow</p>
      <h2 className="mt-2 text-xl font-semibold text-zinc-100">What would you like to do?</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-400">Use an approved formulation, create a separate new formulation from an existing recipe, or begin completely from scratch.</p>
    </div>

    {!choice && <div className={`grid gap-4 ${customFormulations.length ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
      <button type="button" onClick={() => setChoice('library')} className="group rounded-xl border border-white/10 bg-black/10 p-5 text-left transition hover:border-emerald-500/35 hover:bg-emerald-500/[0.06]">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 text-emerald-400"><BookOpen className="h-5 w-5" /></span>
        <span className="mt-4 block text-base font-semibold text-zinc-100">Predefined / standard formulations</span>
        <span className="mt-2 block text-sm leading-6 text-zinc-500">View {standardFormulations.length} locked standard recipes as cards with read-only details.</span>
        <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">Open library <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></span>
      </button>
      {customFormulations.length > 0 && <button type="button" onClick={() => setChoice('custom')} className="group rounded-xl border border-white/10 bg-black/10 p-5 text-left transition hover:border-violet-500/35 hover:bg-violet-500/[0.06]"><span className="flex h-10 w-10 items-center justify-center rounded-lg border border-violet-500/20 bg-violet-500/10 text-violet-400"><Pencil className="h-5 w-5" /></span><span className="mt-4 block text-base font-semibold text-zinc-100">Custom formulations</span><span className="mt-2 block text-sm leading-6 text-zinc-500">Open and edit your {customFormulations.length} non-standard formulation records.</span><span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-violet-400">Open custom records <ArrowRight className="h-3.5 w-3.5" /></span></button>}
      <button type="button" onClick={() => setChoice('create')} className="group rounded-xl border border-white/10 bg-black/10 p-5 text-left transition hover:border-blue-500/35 hover:bg-blue-500/[0.06]">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-blue-500/20 bg-blue-500/10 text-blue-400"><FilePlus2 className="h-5 w-5" /></span>
        <span className="mt-4 block text-base font-semibold text-zinc-100">Create a formulation</span>
        <span className="mt-2 block text-sm leading-6 text-zinc-500">Create a new formulation from an existing recipe or start completely from scratch.</span>
        <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-blue-400">Continue <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" /></span>
      </button>
    </div>}

    {choice === 'create' && <div className="space-y-5">
      <button type="button" onClick={() => { setChoice(null); setCreateChoice(null); }} className="inline-flex items-center gap-2 text-xs font-medium text-zinc-500 hover:text-zinc-200"><ArrowLeft className="h-3.5 w-3.5" /> Back to workflow selection</button>
      <div className="grid gap-3 md:grid-cols-2">
        <button type="button" onClick={() => setCreateChoice('existing')} className={`rounded-xl border p-4 text-left transition ${createChoice === 'existing' ? 'border-emerald-500/40 bg-emerald-500/[0.08]' : 'border-white/10 bg-black/10 hover:bg-white/[0.03]'}`}>
          <Pencil className="h-4 w-4 text-emerald-400" /><span className="mt-3 block text-sm font-semibold text-zinc-100">Create from existing formulation</span><span className="mt-1 block text-xs leading-5 text-zinc-500">Copy a stored recipe, change any ingredients or values, and save it as a separate new formulation.</span>
        </button>
        <button type="button" onClick={() => setCreateChoice('new')} className={`rounded-xl border p-4 text-left transition ${createChoice === 'new' ? 'border-blue-500/40 bg-blue-500/[0.08]' : 'border-white/10 bg-black/10 hover:bg-white/[0.03]'}`}>
          <Plus className="h-4 w-4 text-blue-400" /><span className="mt-3 block text-sm font-semibold text-zinc-100">Create completely new</span><span className="mt-1 block text-xs leading-5 text-zinc-500">Start with an empty ingredient list and a new formulation code.</span>
        </button>
      </div>

      {createChoice === 'existing' && <div className="rounded-xl border border-white/10 bg-black/10 p-4">
        <label className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Choose formulation</label>
        <div className="relative mt-2"><Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-600" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by code or name" className="w-full rounded-lg border border-white/10 bg-[#181818] py-2 pl-9 pr-3 text-sm text-zinc-100 outline-none focus:border-emerald-500/40" /></div>
        <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} className="mt-3 w-full rounded-lg border border-white/10 bg-[#181818] px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-emerald-500/40">
          {filtered.map((row) => <option key={row.id} value={row.id}>{row.code} · {row.name} · v{row.version} · {row.status}</option>)}
        </select>
        {selected && selectedTemplate && <button type="button" onClick={() => { setEditingTemplateId(null); setNewModalOpen(true); }} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-black hover:bg-emerald-400"><Plus className="h-3.5 w-3.5" /> Create new from {selected.code}</button>}
        {!filtered.length && <p className="mt-3 text-xs text-amber-400">No formulation matches this search.</p>}
      </div>}

      {createChoice === 'new' && <div className="flex flex-col gap-3 rounded-xl border border-blue-500/20 bg-blue-500/[0.05] p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-medium text-zinc-100">Start a blank formulation</p><p className="mt-1 text-xs leading-5 text-zinc-500">Complete every formulation field and build its recipe from individual ingredients and quantities.</p></div><button type="button" onClick={() => { setEditingTemplateId(null); setNewModalOpen(true); }} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-500 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-400"><Plus className="h-3.5 w-3.5" /> Create new formulation</button></div>}
    </div>}
    <NewFormulationModal open={newModalOpen} onClose={() => { setNewModalOpen(false); setEditingTemplateId(null); }} ingredients={ingredients} functions={functions} applications={applications} customers={customers} template={createChoice === 'existing' ? selectedTemplate : undefined} />
  </section>;
}
