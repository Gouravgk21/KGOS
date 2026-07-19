'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2, Download, FileCheck2, FileText, FlaskConical, Loader2, ShieldAlert, Sparkles } from 'lucide-react';

type SourceOption = {
  id: string;
  entityType: 'product' | 'formulation';
  group: 'product' | 'standard-formulation' | 'custom-formulation';
  code: string;
  name: string;
  category: string;
  productType: string;
  specifications: number;
  regulatoryRecords: number;
  ingredients: number;
};

type DocumentType = 'predictive-coa' | 'predictive-pds';
type PredictionMode = 'conservative' | 'balanced' | 'optimistic';
type GenerationDetails = {
  reportReference: string;
  modelVersion: string;
  predictionMode: PredictionMode;
  seedBasis: string;
  sourceGroups: Array<{ source: string; parameters: string[] }>;
  parameterDetails: Array<{
    parameter: string;
    predictedResult: string;
    proposedSpecification: string;
    calculationExplanation: string;
    confidence: number;
    source: string;
    referenceUrl: string;
  }>;
  rules: string[];
};

const documentOptions: Array<{
  id: DocumentType;
  shortName: string;
  title: string;
  description: string;
  output: string;
}> = [
  {
    id: 'predictive-coa',
    shortName: 'COA',
    title: 'Predictive Quality Analysis',
    description: 'COA-style forecast with predicted results, simulation basis and confidence - never presented as laboratory evidence.',
    output: 'Landscape PDF',
  },
  {
    id: 'predictive-pds',
    shortName: 'PDS',
    title: 'Predictive Product Data Sheet',
    description: 'Draft technical data sheet with proposed specifications, expected values, regulatory targets and model disclosure.',
    output: 'Portrait PDF',
  },
];

const sourceGroupLabels: Record<SourceOption['group'], string> = {
  product: 'Products',
  'standard-formulation': 'Standard formulations',
  'custom-formulation': 'Custom formulations',
};

export default function PredictiveDocumentStudio({ sources }: { sources: SourceOption[] }) {
  const [documentType, setDocumentType] = useState<DocumentType>('predictive-coa');
  const [sourceKey, setSourceKey] = useState(sources[0] ? `${sources[0].entityType}:${sources[0].id}` : '');
  const [predictionMode, setPredictionMode] = useState<PredictionMode>('balanced');
  const [intendedManufactureDate, setIntendedManufactureDate] = useState('');
  const [modeledQuantity, setModeledQuantity] = useState('');
  const [projectedBatch, setProjectedBatch] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [generated, setGenerated] = useState('');
  const [generationDetails, setGenerationDetails] = useState<GenerationDetails | null>(null);

  const selectedSource = useMemo(() => sources.find((source) => `${source.entityType}:${source.id}` === sourceKey), [sourceKey, sources]);
  const selectedDocument = documentOptions.find((option) => option.id === documentType)!;

  const generate = async () => {
    if (!selectedSource || !acknowledged || generating) return;
    setGenerating(true);
    setError('');
    setGenerated('');
    setGenerationDetails(null);
    try {
      const response = await fetch('/api/documents/predictive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentType, entityType: selectedSource.entityType, entityId: selectedSource.id, predictionMode, intendedManufactureDate, modeledQuantity, projectedBatch }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(payload?.error || 'The predictive PDF could not be generated.');
      }
      const blob = await response.blob();
      const disposition = response.headers.get('content-disposition') ?? '';
      const filename = disposition.match(/filename="([^"]+)"/)?.[1] ?? `${selectedSource.code}-${documentType}.pdf`;
      const detailsHeader = response.headers.get('x-prediction-details');
      if (detailsHeader) {
        try {
          setGenerationDetails(JSON.parse(decodeURIComponent(detailsHeader)) as GenerationDetails);
        } catch {
          setGenerationDetails(null);
        }
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setGenerated(filename);
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : 'The predictive PDF could not be generated.');
    } finally {
      setGenerating(false);
    }
  };

  return <div className="space-y-5">
    <section className="grid gap-3 md:grid-cols-2">
      {documentOptions.map((option) => {
        const active = option.id === documentType;
        const Icon = option.id === 'predictive-coa' ? FileCheck2 : FileText;
        return <button key={option.id} type="button" onClick={() => setDocumentType(option.id)} className={`rounded-xl border p-4 text-left transition ${active ? 'border-emerald-400/50 bg-emerald-400/[0.07]' : 'border-white/10 bg-[#202020] hover:border-white/20'}`}>
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3"><span className={`rounded-lg p-2 ${active ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/[0.04] text-zinc-500'}`}><Icon className="h-4 w-4" /></span><div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">{option.shortName}</p><h2 className="mt-1 text-sm font-semibold text-zinc-100">{option.title}</h2></div></div>
            <span className={`mt-1 h-3 w-3 rounded-full border ${active ? 'border-emerald-300 bg-emerald-400' : 'border-zinc-600'}`} />
          </div>
          <p className="mt-3 text-xs leading-5 text-zinc-400">{option.description}</p>
          <p className="mt-3 font-mono text-[9px] uppercase tracking-wider text-zinc-600">{option.output}</p>
        </button>;
      })}
    </section>

    <section className="overflow-hidden rounded-xl border border-white/10 bg-[#202020]">
      <div className="flex flex-col gap-3 border-b border-white/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-sm font-medium text-zinc-100">{selectedDocument.title}</h2><p className="mt-1 text-xs text-zinc-500">KAFS-PQM 1.0 uses database specifications first and bounded regulatory fallbacks second.</p></div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-violet-400/20 bg-violet-400/[0.06] px-2.5 py-1 text-[10px] font-medium text-violet-300"><Sparkles className="h-3 w-3" /> Predictive model</span>
      </div>

      <div className="grid gap-5 p-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <label className="block space-y-1.5"><span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Product or formulation</span><select value={sourceKey} onChange={(event) => setSourceKey(event.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-xs text-zinc-100 outline-none focus:border-emerald-400"><option value="">Select a source record</option>{(['product', 'standard-formulation', 'custom-formulation'] as const).map((group) => <optgroup key={group} label={sourceGroupLabels[group]}>{sources.filter((source) => source.group === group).map((source) => <option key={`${source.entityType}:${source.id}`} value={`${source.entityType}:${source.id}`}>{source.name} · {source.code}</option>)}</optgroup>)}</select></label>

          <div className="grid gap-3 sm:grid-cols-3">
            {(['conservative', 'balanced', 'optimistic'] as PredictionMode[]).map((mode) => <button key={mode} type="button" onClick={() => setPredictionMode(mode)} className={`rounded-lg border px-3 py-2 text-xs capitalize ${predictionMode === mode ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' : 'border-zinc-800 bg-zinc-950/50 text-zinc-500 hover:text-zinc-300'}`}>{mode}</button>)}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1.5"><span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Projected batch reference</span><input value={projectedBatch} onChange={(event) => setProjectedBatch(event.target.value)} placeholder="Auto-generated" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-xs text-zinc-100 outline-none focus:border-emerald-400" /></label>
            <label className="space-y-1.5"><span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Modeled quantity</span><input value={modeledQuantity} onChange={(event) => setModeledQuantity(event.target.value)} placeholder="e.g. 200 kg" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-xs text-zinc-100 outline-none focus:border-emerald-400" /></label>
            <label className="space-y-1.5"><span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Intended manufacture date</span><input type="date" value={intendedManufactureDate} onChange={(event) => setIntendedManufactureDate(event.target.value)} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-xs text-zinc-100 outline-none focus:border-emerald-400" /></label>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] p-3"><input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-500" /><span><span className="block text-xs font-medium text-amber-200">Predictive-use acknowledgement</span><span className="mt-1 block text-[11px] leading-5 text-zinc-500">I understand that expected values are modeled estimates, not laboratory results, and this PDF cannot release or certify a production batch.</span></span></label>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-h-5 text-xs">{error && <span className="text-rose-400">{error}</span>}{generated && <span className="inline-flex items-center gap-1.5 text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" /> Downloaded {generated}</span>}</div>
            <button type="button" onClick={generate} disabled={!selectedSource || !acknowledged || generating} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#10a37f] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#159b7d] disabled:cursor-not-allowed disabled:opacity-40">{generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{generating ? 'Running prediction…' : `Generate ${selectedDocument.shortName} PDF`}</button>
          </div>
        </div>

        <aside className="space-y-3">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/45 p-3"><div className="flex items-center gap-2 text-xs font-medium text-zinc-200"><FlaskConical className="h-3.5 w-3.5 text-violet-300" /> Model inputs</div>{selectedSource ? <div className="mt-3 space-y-2 text-[11px] text-zinc-500"><div className="flex justify-between gap-3"><span>Source type</span><span className="capitalize text-zinc-300">{selectedSource.group.replace('-', ' ')}</span></div><div className="flex justify-between gap-3"><span>Source record</span><span className="text-zinc-300">{selectedSource.code}</span></div>{selectedSource.entityType === 'formulation' && <div className="flex justify-between gap-3"><span>Ingredients</span><span className="text-zinc-300">{selectedSource.ingredients}</span></div>}<div className="flex justify-between gap-3"><span>Linked specifications</span><span className="text-zinc-300">{selectedSource.specifications}</span></div><div className="flex justify-between gap-3"><span>Regulatory records</span><span className="text-zinc-300">{selectedSource.regulatoryRecords}</span></div><div className="flex justify-between gap-3"><span>Scenario</span><span className="capitalize text-zinc-300">{predictionMode}</span></div></div> : <p className="mt-3 text-[11px] text-zinc-600">Select a product or formulation.</p>}</div>
          <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.04] p-3"><div className="flex items-center gap-2 text-xs font-medium text-amber-200"><ShieldAlert className="h-3.5 w-3.5" /> Renamed fields</div><dl className="mt-3 space-y-2 text-[10px] leading-4 text-zinc-500"><div><dt className="text-zinc-400">Certificate number</dt><dd>Prediction report number</dd></div><div><dt className="text-zinc-400">Batch number</dt><dd>Projected batch reference</dd></div><div><dt className="text-zinc-400">Test results</dt><dd>Predicted results</dd></div><div><dt className="text-zinc-400">Test method</dt><dd>Simulation basis / proposed method</dd></div><div><dt className="text-zinc-400">Specifications</dt><dd>Proposed specifications</dd></div><div><dt className="text-zinc-400">Approved by</dt><dd>Validation status</dd></div></dl></div>
        </aside>
      </div>

      {generationDetails && <div className="border-t border-white/10 bg-zinc-950/25 p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-400">Generation explanation</p><h3 className="mt-1 text-sm font-semibold text-zinc-100">How this PDF calculated its expected values</h3><p className="mt-1 max-w-3xl text-xs leading-5 text-zinc-500">The variation is deterministic and bounded, not unrestricted randomness. The same source record, date and scenario produces the same estimates. Changing the scenario or generation date creates a new modeled case.</p></div><span className="shrink-0 rounded-full border border-zinc-700 px-2.5 py-1 font-mono text-[9px] text-zinc-400">{generationDetails.reportReference}</span></div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-3"><p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Repeatable seed</p><p className="mt-2 text-xs leading-5 text-zinc-300">{generationDetails.seedBasis}</p></div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-3"><p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Selected scenario</p><p className="mt-2 text-xs capitalize text-zinc-300">{generationDetails.predictionMode}</p><p className="mt-1 text-[10px] leading-4 text-zinc-600">Conservative moves estimates toward the less favourable compliant side; optimistic moves them toward the stronger compliant side.</p></div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-3"><p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">Model</p><p className="mt-2 text-xs text-zinc-300">{generationDetails.modelVersion}</p><p className="mt-1 text-[10px] leading-4 text-zinc-600">Specification-centred bounded estimation. No laboratory measurement is inferred.</p></div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div><h4 className="text-xs font-medium text-zinc-200">Calculation rules used</h4><ol className="mt-2 space-y-2">{generationDetails.rules.map((rule, index) => <li key={rule} className="flex gap-2 text-[11px] leading-5 text-zinc-500"><span className="mt-0.5 font-mono text-emerald-400">{index + 1}.</span><span>{rule}</span></li>)}</ol></div>
          <div><h4 className="text-xs font-medium text-zinc-200">Information sources used in this PDF</h4><div className="mt-2 space-y-2">{generationDetails.sourceGroups.map((group) => <div key={group.source} className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-2.5"><p className="text-[10px] font-medium leading-4 text-zinc-300">{group.source}</p><p className="mt-1 text-[10px] leading-4 text-zinc-600">{group.parameters.join(' · ')}</p></div>)}</div></div>
        </div>

        <div className="mt-5"><h4 className="text-xs font-medium text-zinc-200">Value-by-value explanation</h4><p className="mt-1 text-[10px] leading-4 text-zinc-600">Open any parameter to see its exact bounded calculation and primary reference.</p><div className="mt-2 grid gap-2 lg:grid-cols-2">{generationDetails.parameterDetails.map((detail) => <details key={detail.parameter} className="group rounded-lg border border-zinc-800 bg-zinc-950/40 open:border-emerald-400/20"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5"><span className="min-w-0"><span className="block truncate text-[11px] font-medium text-zinc-300">{detail.parameter}</span><span className="mt-0.5 block text-[10px] text-emerald-400">{detail.predictedResult}</span></span><span className="shrink-0 font-mono text-[9px] text-zinc-600">{detail.confidence}%</span></summary><div className="space-y-2 border-t border-zinc-800 px-3 py-2.5 text-[10px] leading-4"><p className="text-zinc-500"><span className="text-zinc-300">Proposed specification:</span> {detail.proposedSpecification}</p><p className="text-zinc-500"><span className="text-zinc-300">How it was calculated:</span> {detail.calculationExplanation}</p><p className="text-zinc-500"><span className="text-zinc-300">Source:</span> {detail.source}</p><a href={detail.referenceUrl} target={detail.referenceUrl.startsWith('http') ? '_blank' : undefined} rel={detail.referenceUrl.startsWith('http') ? 'noreferrer' : undefined} className="inline-flex text-emerald-400 hover:underline">Open article or reference ↗</a></div></details>)}</div></div>
      </div>}
    </section>
  </div>;
}
