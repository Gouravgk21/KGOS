'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from '@/db/useLiveQueryMock';
import { db, type Lead } from '@/db/database';
import {
  Target, Plus, Search, Phone, Mail, UserCircle2, Trash2, X,
  MessageCircle, ChevronLeft, ChevronRight, Package, MessageSquare,
  Pencil, Save
} from 'lucide-react';
import { formatCurrency } from '@/utils/formatters';
import LeadOfferingEditor, { type LeadOfferingDraft } from '@/components/crm/LeadOfferingEditor';
import { replaceLeadOfferings } from '@/app/actions/prismaDb';

const PIPELINE_STAGES = ['Lead', 'Contacted', 'Qualified', 'Sample Sent', 'Trial', 'Proposal', 'Customer'] as const;
const ALL_STAGES = [...PIPELINE_STAGES, 'Lost'] as const;
const SAMPLE_STATUSES = [
  { value: 'PRODUCT_SENT', label: 'Product sent' },
  { value: 'IN_TESTING', label: 'Sample in testing' },
  { value: 'PASSED', label: 'Passed' },
  { value: 'FAILED', label: 'Failed' },
] as const;

interface LeadEditDraft {
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  productInterest: string;
  industryId: string;
  applicationId: string;
  status: Lead['status'];
  opportunityValue: string;
  probability: string;
  nextFollowUp: string;
  createdAt: string;
  source: string;
  notes: string;
}

interface NewLeadDraft {
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  productInterest: string;
  industryId: string;
  applicationId: string;
  status: Lead['status'];
  probability: string;
  nextFollowUp: string;
  source: string;
  notes: string;
}

const EMPTY_NEW_LEAD: NewLeadDraft = {
  companyName: '',
  contactPerson: '',
  phone: '',
  email: '',
  productInterest: '',
  industryId: '',
  applicationId: '',
  status: 'Lead',
  probability: '0',
  nextFollowUp: '',
  source: '',
  notes: '',
};

export default function CRMLeads() {
  const leads = useLiveQuery(() => db.leads.toArray()) || [];
  const products = useLiveQuery(() => db.products.toArray()) || [];
  const formulations = useLiveQuery(() => db.formulations.toArray()) || [];
  const industries = useLiveQuery(() => db.industries.toArray()) || [];
  const applications = useLiveQuery(() => db.applications.toArray()) || [];
  const [search, setSearch] = useState('');
  const [deletingLeadId, setDeletingLeadId] = useState<number | null>(null);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [updatingStage, setUpdatingStage] = useState(false);
  const [editingLead, setEditingLead] = useState(false);
  const [savingLead, setSavingLead] = useState(false);
  const [editDraft, setEditDraft] = useState<LeadEditDraft | null>(null);

  // Quick Add Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newLead, setNewLead] = useState<NewLeadDraft>(EMPTY_NEW_LEAD);
  const [newLeadProducts, setNewLeadProducts] = useState<LeadOfferingDraft[]>([]);
  const [editLeadOfferings, setEditLeadOfferings] = useState<LeadOfferingDraft[]>([]);
  const [savingNewLead, setSavingNewLead] = useState(false);
  const [sampleDraft, setSampleDraft] = useState({ productId: '', quantity: '', quantityUnit: 'g', dispatchDate: '' });
  const [savingSample, setSavingSample] = useState(false);
  const [sampleOutcomeDrafts, setSampleOutcomeDrafts] = useState<Record<number, string>>({});
  const modalPortalTarget = typeof document !== 'undefined' ? document.body : null;

  useEffect(() => {
    if (!selectedLead?.id) return;
    const refreshed = leads.find(lead => lead.id === selectedLead.id);
    if (refreshed) setSelectedLead(refreshed);
  }, [leads, selectedLead?.id]);

  const filtered = leads.filter(l =>
    l.companyName?.toLowerCase().includes(search.toLowerCase()) ||
    l.contactPerson?.toLowerCase().includes(search.toLowerCase())
  );
  const newLeadOpportunityValue = newLeadProducts.reduce(
    (total, line) => total + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0),
    0,
  );

  const getLeadsByStage = (stage: string) => {
    return filtered.filter(l => l.status === stage);
  };

  const getPhoneNumbers = (phone?: string) => {
    const seen = new Set<string>();
    return String(phone ?? '')
      .split(/[,;/\n]+/)
      .map(value => value.trim())
      .filter(Boolean)
      .map(label => ({ label, digits: label.replace(/\D/g, '') }))
      .filter(item => item.digits.length >= 7 && !seen.has(item.digits) && seen.add(item.digits));
  };

  const whatsappNumber = (digits: string) => digits.length === 10 ? `91${digits}` : digits;

  const noteValue = (lead: Lead, prefix: string) => lead.notes
    ?.split('\n')
    .find(line => line.toLowerCase().startsWith(prefix.toLowerCase()))
    ?.split(':')
    .slice(1)
    .join(':')
    .trim();

  const handleSaveLead = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!newLead.companyName.trim() || savingNewLead) return;
    if (newLeadProducts.some(line => line.customSolutionName !== undefined && !line.customSolutionName.trim())) {
      window.alert('Give every custom formulation or solution a name before saving.');
      return;
    }

    const probability = Math.min(100, Math.max(0, Number(newLead.probability) || 0));
    const notes = newLead.notes.trim();
    setSavingNewLead(true);
    try {
      const selectedProductNames = newLeadProducts.map(line => line.displayName).filter(Boolean);
      const leadId = await db.leads.add({
        companyName: newLead.companyName.trim(),
        company: newLead.companyName.trim(),
        contactPerson: newLead.contactPerson.trim(),
        contact: newLead.contactPerson.trim(),
        phone: newLead.phone.trim(),
        email: newLead.email.trim(),
        productInterest: selectedProductNames.join('\n'),
        industryId: newLead.industryId || undefined,
        applicationId: newLead.applicationId || undefined,
        status: newLead.status,
        opportunityValue: newLeadOpportunityValue,
        probability,
        nextFollowUp: newLead.nextFollowUp || undefined,
        source: newLead.source.trim(),
        notes,
        createdAt: new Date().toISOString(),
      });
      if (newLeadProducts.length) {
        await db.leadProducts.bulkAdd(newLeadProducts.map(line => ({
          leadId: Number(leadId),
          productId: line.productId,
          formulationId: line.formulationId,
          customSolutionName: line.customSolutionName,
          quantity: Math.max(0, Number(line.quantity) || 0),
          quantityUnit: line.quantityUnit,
          unitPrice: Math.max(0, Number(line.unitPrice) || 0),
          currency: 'INR',
          notes: line.notes,
        })));
      }
      setIsModalOpen(false);
      setNewLead(EMPTY_NEW_LEAD);
      setNewLeadProducts([]);
    } catch (error) {
      console.error('Failed to create lead:', error);
      window.alert('The lead could not be created. Please review the details and try again.');
    } finally {
      setSavingNewLead(false);
    }
  };

  const handleDeleteLead = async (lead: Lead) => {
    if (!lead.id || deletingLeadId !== null) return;
    const confirmed = window.confirm(
      `Delete ${lead.companyName}? This permanently removes the lead from the CRM pipeline.`,
    );
    if (!confirmed) return;

    setDeletingLeadId(lead.id);
    try {
      await db.leads.delete(lead.id);
      if (selectedLead?.id === lead.id) setSelectedLead(null);
    } catch (error) {
      console.error('Failed to delete lead:', error);
      window.alert('This lead could not be deleted. Remove any linked records and try again.');
    } finally {
      setDeletingLeadId(null);
    }
  };

  const handleAddSample = async () => {
    if (!selectedLead?.id || !sampleDraft.productId || !sampleDraft.dispatchDate || savingSample) return;
    setSavingSample(true);
    try {
      await db.sampleRequests.add({
        leadId: selectedLead.id,
        productId: sampleDraft.productId,
        clientName: selectedLead.companyName,
        applicationCategory: selectedLead.applicationName || 'General',
        quantity: Math.max(0, Number(sampleDraft.quantity) || 0),
        quantityUnit: sampleDraft.quantityUnit,
        dispatchDate: sampleDraft.dispatchDate,
        status: 'PRODUCT_SENT',
        createdAt: new Date().toISOString(),
      });
      setSampleDraft({ productId: '', quantity: '', quantityUnit: 'g', dispatchDate: '' });
    } catch (error) {
      console.error('Failed to log product sample:', error);
      window.alert('The product sample could not be logged. Please try again.');
    } finally {
      setSavingSample(false);
    }
  };

  const handleSampleStatusChange = async (sampleId: number, status: string) => {
    const now = new Date().toISOString();
    try {
      await db.sampleRequests.update(sampleId, {
        status: status as any,
        ...(status === 'IN_TESTING' ? { testingStartedAt: now } : {}),
        ...(status === 'PASSED' || status === 'FAILED' ? { resultRecordedAt: now } : {}),
      });
    } catch (error) {
      console.error('Failed to update sample status:', error);
      window.alert('The sample status could not be updated.');
    }
  };

  const handleSaveSampleOutcome = async (sampleId: number, currentOutcome?: string) => {
    try {
      await db.sampleRequests.update(sampleId, {
        trialOutcome: (sampleOutcomeDrafts[sampleId] ?? currentOutcome ?? '').trim(),
      });
    } catch (error) {
      console.error('Failed to save sample outcome:', error);
      window.alert('The sample result notes could not be saved.');
    }
  };

  const handleStageChange = async (stage: typeof ALL_STAGES[number]) => {
    if (!selectedLead?.id || selectedLead.status === stage || updatingStage) return;
    setUpdatingStage(true);
    try {
      await db.leads.update(selectedLead.id, { status: stage });
      setSelectedLead(current => current ? {
        ...current,
        status: stage,
        stage: stage.toUpperCase().replaceAll(' ', '_'),
      } : current);
    } catch (error) {
      console.error('Failed to update lead stage:', error);
      window.alert('The lead stage could not be updated. Please try again.');
    } finally {
      setUpdatingStage(false);
    }
  };

  const moveSelectedLead = (direction: -1 | 1) => {
    if (!selectedLead) return;
    const index = PIPELINE_STAGES.indexOf(selectedLead.status as typeof PIPELINE_STAGES[number]);
    if (index < 0) return;
    const target = PIPELINE_STAGES[index + direction];
    if (target) void handleStageChange(target);
  };

  const startEditingLead = () => {
    if (!selectedLead) return;
    setEditDraft({
      companyName: selectedLead.companyName ?? '',
      contactPerson: selectedLead.contactPerson ?? '',
      phone: selectedLead.phone ?? '',
      email: selectedLead.email ?? '',
      productInterest: selectedLead.productInterest ?? '',
      industryId: selectedLead.industryId ?? '',
      applicationId: selectedLead.applicationId ?? '',
      status: selectedLead.status,
      opportunityValue: String(selectedLead.opportunityValue ?? 0),
      probability: String(selectedLead.probability ?? 0),
      nextFollowUp: selectedLead.nextFollowUp ? String(selectedLead.nextFollowUp).slice(0, 10) : '',
      createdAt: selectedLead.createdAt ? String(selectedLead.createdAt).slice(0, 10) : '',
      source: selectedLead.source ?? '',
      notes: selectedLead.notes ?? '',
    });
    setEditLeadOfferings((selectedLead.products ?? []).map((line, index) => {
      const proposalPrice = Number(line.unitPrice ?? 0);
      const knownBaseCost = Number(line.product?.basePricePerKg ?? line.formulation?.costPerKg ?? 0);
      const baseCostPerUnit = knownBaseCost > 0 ? knownBaseCost : proposalPrice / 1.25;
      const needsDefaultMarkup = knownBaseCost > 0 && proposalPrice <= knownBaseCost;
      const effectiveProposalPrice = needsDefaultMarkup ? knownBaseCost * 1.25 : proposalPrice;
      const markupPercent = needsDefaultMarkup ? 25 : baseCostPerUnit > 0 ? Math.max(0, ((effectiveProposalPrice / baseCostPerUnit) - 1) * 100) : 25;
      return {
        key: line.id ?? `offering-${index}`,
        productId: line.productId,
        formulationId: line.formulationId,
        customSolutionName: line.customSolutionName ?? undefined,
        displayName: line.product?.productName ?? line.formulation?.name ?? line.customSolutionName ?? 'Offering',
        displayCode: line.product?.productCode ?? line.formulation?.formulationCode ?? 'CUSTOM',
        quantity: String(line.quantity ?? ''),
        quantityUnit: line.quantityUnit ?? 'kg',
        baseCostPerUnit: String(baseCostPerUnit || ''),
        markupPercent: String(Number(markupPercent.toFixed(2))),
        unitPrice: String(effectiveProposalPrice || ''),
        notes: line.notes ?? '',
      };
    }));
    setEditingLead(true);
  };

  const handleSaveLeadEdits = async () => {
    if (!selectedLead?.id || !editDraft || savingLead) return;
    if (!editDraft.companyName.trim()) {
      window.alert('Company name is required.');
      return;
    }
    if (editLeadOfferings.some(line => line.customSolutionName !== undefined && !line.customSolutionName.trim())) {
      window.alert('Give every custom formulation or solution a name before saving.');
      return;
    }
    const probability = Math.min(100, Math.max(0, Number(editDraft.probability) || 0));
    const offeringOpportunityValue = editLeadOfferings.reduce((total, line) => total + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), 0);
    const updated: Partial<Lead> = {
      companyName: editDraft.companyName.trim(),
      contactPerson: editDraft.contactPerson.trim(),
      phone: editDraft.phone.trim(),
      email: editDraft.email.trim(),
      productInterest: editLeadOfferings.map(line => line.displayName).filter(Boolean).join('\n'),
      industryId: editDraft.industryId || undefined,
      applicationId: editDraft.applicationId || undefined,
      status: editDraft.status,
      opportunityValue: offeringOpportunityValue,
      probability,
      nextFollowUp: editDraft.nextFollowUp || undefined,
      createdAt: editDraft.createdAt || selectedLead.createdAt,
      source: editDraft.source.trim(),
      notes: editDraft.notes.trim(),
    };

    setSavingLead(true);
    try {
      await db.leads.update(selectedLead.id, {
        ...updated,
        industryId: editDraft.industryId || null,
        applicationId: editDraft.applicationId || null,
        nextFollowUp: editDraft.nextFollowUp || null,
      } as Partial<Lead>);
      await replaceLeadOfferings(selectedLead.id, editLeadOfferings.map(line => ({ productId: line.productId, formulationId: line.formulationId, customSolutionName: line.customSolutionName, quantity: Math.max(0, Number(line.quantity) || 0), quantityUnit: line.quantityUnit, unitPrice: Math.max(0, Number(line.unitPrice) || 0), notes: line.notes })));
      setSelectedLead(current => current ? {
        ...current,
        ...updated,
        stage: editDraft.status.toUpperCase().replaceAll(' ', '_'),
      } : current);
      setEditingLead(false);
    } catch (error) {
      console.error('Failed to update lead:', error);
      window.alert('The lead could not be saved. Please try again.');
    } finally {
      setSavingLead(false);
    }
  };

  const updateEditDraft = <K extends keyof LeadEditDraft>(field: K, value: LeadEditDraft[K]) => {
    setEditDraft(current => current ? { ...current, [field]: value } : current);
  };

  const updateDraftNoteValue = (prefix: string, value: string) => {
    if (!editDraft) return;
    const lines = editDraft.notes ? editDraft.notes.split('\n') : [];
    const index = lines.findIndex(line => line.toLowerCase().startsWith(prefix.toLowerCase()));
    if (index >= 0) {
      const label = lines[index].split(':')[0];
      lines[index] = `${label}: ${value}`;
    } else if (value.trim()) {
      lines.unshift(`${prefix}: ${value}`);
    }
    updateEditDraft('notes', lines.join('\n'));
  };

  return (
    <div className="flex flex-col gap-6 h-full animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[rgba(0,180,216,0.1)] pb-6 shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Target className="w-5 h-5 text-[#66d9bd]" />
            <span className="font-mono text-sm text-[#66d9bd] tracking-widest uppercase">CRM Pipeline</span>
          </div>
          <h1 className="text-3xl font-display font-bold text-white tracking-tight">
            Lead Management
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative w-64">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search leads..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg pl-9 pr-4 py-2 text-white placeholder-zinc-500 focus:outline-none focus:border-[#66d9bd] text-sm transition-colors"
            />
          </div>
          <button className="btn-primary" onClick={() => setIsModalOpen(true)}>
            <Plus className="w-4 h-4" /> New Lead
          </button>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden pb-4 flex gap-4 scrollbar-thin">
        {ALL_STAGES.map(stage => {
          const stageLeads = getLeadsByStage(stage);
          const stageValue = stageLeads.reduce((acc, l) => acc + (Number(l.opportunityValue) || 0), 0);

          return (
            <div key={stage} className="min-w-[280px] w-[280px] flex flex-col gap-3 h-full bg-[rgba(15,23,42,0.3)] rounded-xl border border-[rgba(255,255,255,0.02)] p-2">
              <div className="flex items-center justify-between p-2">
                <h3 className="font-bold text-zinc-200 text-sm tracking-wide">{stage}</h3>
                <span className="text-xs font-mono bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded-full border border-zinc-700">{stageLeads.length}</span>
              </div>
              <div className="px-2 text-[10px] font-mono text-[#D4A017] uppercase font-bold tracking-wider mb-2">
                {formatCurrency(stageValue)}
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 scrollbar-thin pr-1">
                {stageLeads.map(lead => (
                  <div
                    key={lead.id}
                    onClick={() => {
                      setSelectedLead(lead);
                      setEditingLead(false);
                    }}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setSelectedLead(lead);
                        setEditingLead(false);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    className="w-full text-left bg-[rgba(15,23,42,0.8)] border border-[rgba(255,255,255,0.05)] hover:border-[rgba(0,180,216,0.3)] p-3 rounded-lg cursor-pointer transition-colors group shadow-sm"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div className="font-bold text-sm text-white group-hover:text-[#66d9bd] transition-colors line-clamp-1">{lead.companyName}</div>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          void handleDeleteLead(lead);
                        }}
                        disabled={deletingLeadId !== null}
                        aria-label={`Delete ${lead.companyName}`}
                        title={`Delete ${lead.companyName}`}
                        className="p-1 rounded text-zinc-600 hover:text-rose-400 hover:bg-rose-500/10 opacity-60 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition-all disabled:cursor-wait"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-zinc-400 mb-3">
                      <UserCircle2 className="w-3.5 h-3.5" />
                      <span className="truncate">{lead.contactPerson || 'Unknown Contact'}</span>
                    </div>

                    <div className="flex items-center justify-between mt-auto border-t border-zinc-800 pt-2">
                      <span className="text-xs font-mono font-bold text-[#D4A017]">{formatCurrency(lead.opportunityValue || 0)}</span>
                      <div className="flex gap-1">
                        {lead.phone && <Phone className="w-3.5 h-3.5 text-zinc-500 hover:text-green-500" />}
                        {lead.email && <Mail className="w-3.5 h-3.5 text-zinc-500 hover:text-blue-500" />}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Add Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => !savingNewLead && setIsModalOpen(false)}>
          <form onSubmit={handleSaveLead} onClick={event => event.stopPropagation()} className="bg-[#202020] border border-zinc-700/70 rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto animate-slide-up">
            <div className="sticky top-0 z-10 bg-[#202020]/95 backdrop-blur p-5 border-b border-zinc-800 flex justify-between items-center">
              <div><div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#66d9bd]">CRM Pipeline</div><h2 className="text-lg font-semibold text-white mt-1">Create new lead</h2></div>
              <button type="button" onClick={() => setIsModalOpen(false)} disabled={savingNewLead} aria-label="Close new lead form" className="p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800 disabled:opacity-40"><X className="w-4 h-4" /></button>
            </div>

            <div className="p-5 space-y-5">
              <section>
                <h3 className="text-xs font-semibold text-zinc-200 mb-3">Company and contact</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="space-y-1.5"><span className="text-[10px] text-zinc-500 font-mono uppercase">Company name <b className="text-rose-400">*</b></span><input required autoFocus type="text" value={newLead.companyName} onChange={e => setNewLead({...newLead, companyName: e.target.value})} placeholder="Company or customer name" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-[#66d9bd]" /></label>
                  <label className="space-y-1.5"><span className="text-[10px] text-zinc-500 font-mono uppercase">Contact person</span><input type="text" value={newLead.contactPerson} onChange={e => setNewLead({...newLead, contactPerson: e.target.value})} placeholder="Full name" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-[#66d9bd]" /></label>
                  <label className="space-y-1.5"><span className="text-[10px] text-zinc-500 font-mono uppercase">Phone numbers</span><input type="tel" value={newLead.phone} onChange={e => setNewLead({...newLead, phone: e.target.value})} placeholder="Separate multiple numbers with commas" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-[#66d9bd]" /></label>
                  <label className="space-y-1.5"><span className="text-[10px] text-zinc-500 font-mono uppercase">Email</span><input type="email" value={newLead.email} onChange={e => setNewLead({...newLead, email: e.target.value})} placeholder="contact@company.com" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-[#66d9bd]" /></label>
                </div>
              </section>

              <section className="border-t border-zinc-800 pt-5">
                <h3 className="text-xs font-semibold text-zinc-200 mb-3">Product enquiry</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="space-y-1.5">
                    <span className="text-[10px] text-zinc-500 font-mono uppercase">Industry</span>
                    <select
                      value={newLead.industryId}
                      onChange={e => setNewLead({...newLead, industryId: e.target.value, applicationId: ''})}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-[#66d9bd]"
                    >
                      <option value="">Select an industry</option>
                      {industries.filter(industry => industry.isActive !== false).sort((a, b) => a.industryName.localeCompare(b.industryName)).map(industry => <option key={industry.id} value={industry.id}>{industry.industryName}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-[10px] text-zinc-500 font-mono uppercase">Application</span>
                    <select
                      value={newLead.applicationId}
                      onChange={e => setNewLead({...newLead, applicationId: e.target.value})}
                      disabled={!newLead.industryId}
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-[#66d9bd] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="">{newLead.industryId ? 'Select an application' : 'Select industry first'}</option>
                      {applications.filter(application => application.isActive !== false && application.industryId === newLead.industryId).sort((a, b) => a.applicationName.localeCompare(b.applicationName)).map(application => <option key={application.id} value={application.id}>{application.applicationName}</option>)}
                    </select>
                  </label>
                  <div className="space-y-2 md:col-span-2">
                    <span className="text-[10px] text-zinc-500 font-mono uppercase">Products, formulations and custom solutions queried</span>
                    <LeadOfferingEditor offerings={newLeadProducts} onChange={setNewLeadProducts} products={products} formulations={formulations} />
                  </div>
                  <label className="space-y-1.5 md:col-span-2"><span className="text-[10px] text-zinc-500 font-mono uppercase">Lead source</span><input type="text" list="lead-source-options" value={newLead.source} onChange={e => setNewLead({...newLead, source: e.target.value})} placeholder="Referral, IndiaMART, website…" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-[#66d9bd]" /><datalist id="lead-source-options"><option value="Referral"/><option value="IndiaMART"/><option value="Website"/><option value="LinkedIn"/><option value="Trade show"/><option value="Direct enquiry"/></datalist></label>
                </div>
              </section>

              <section className="border-t border-zinc-800 pt-5">
                <h3 className="text-xs font-semibold text-zinc-200 mb-3">Pipeline details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <label className="space-y-1.5"><span className="text-[10px] text-zinc-500 font-mono uppercase">Stage</span><select value={newLead.status} onChange={e => setNewLead({...newLead, status: e.target.value as Lead['status']})} className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-[#66d9bd]">{PIPELINE_STAGES.map(s => <option key={s} value={s}>{s}</option>)}</select></label>
                  <div className="space-y-1.5"><span className="text-[10px] text-zinc-500 font-mono uppercase">Total opportunity</span><div className="w-full rounded-lg border border-[#D4A017]/25 bg-[#D4A017]/10 p-2.5 text-sm font-semibold text-[#D4A017]">{formatCurrency(newLeadOpportunityValue)}</div></div>
                  <label className="space-y-1.5"><span className="text-[10px] text-zinc-500 font-mono uppercase">Probability (%)</span><input type="number" min="0" max="100" value={newLead.probability} onChange={e => setNewLead({...newLead, probability: e.target.value})} className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-white outline-none focus:border-[#66d9bd]" /></label>
                  <label className="space-y-1.5"><span className="text-[10px] text-zinc-500 font-mono uppercase">Next follow-up</span><input type="date" value={newLead.nextFollowUp} onChange={e => setNewLead({...newLead, nextFollowUp: e.target.value})} className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-sm text-zinc-300 outline-none focus:border-[#66d9bd]" /></label>
                </div>
              </section>

              <label className="block border-t border-zinc-800 pt-5 space-y-1.5"><span className="text-[10px] text-zinc-500 font-mono uppercase">Notes and enquiry details</span><textarea rows={4} value={newLead.notes} onChange={e => setNewLead({...newLead, notes: e.target.value})} placeholder="Requirements, application, requested quantity, latest feedback or next action…" className="w-full resize-y bg-zinc-950 border border-zinc-700 rounded-lg p-3 text-sm text-white leading-6 outline-none focus:border-[#66d9bd]" /></label>
            </div>

            <div className="sticky bottom-0 p-4 border-t border-zinc-800 flex justify-end gap-2 bg-[#202020]/95 backdrop-blur">
              <button type="button" className="btn-ghost" disabled={savingNewLead} onClick={() => setIsModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-primary min-w-28" disabled={savingNewLead || !newLead.companyName.trim()}>{savingNewLead ? 'Creating…' : 'Create Lead'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Complete lead information modal */}
      {selectedLead && modalPortalTarget && createPortal((() => {
        const phoneNumbers = getPhoneNumbers(selectedLead.phone);
        const activeStageIndex = PIPELINE_STAGES.indexOf(selectedLead.status as typeof PIPELINE_STAGES[number]);
        const latestFeedback = noteValue(selectedLead, 'Latest feedback');
        const additionalFeedback = noteValue(selectedLead, 'Additional feedback');
        const editOpportunityValue = editLeadOfferings.reduce((total, line) => total + (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0), 0);

        return (
          <div
            className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
            onClick={() => setSelectedLead(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="lead-modal-title"
              onClick={event => event.stopPropagation()}
              className="bg-[#202020] border border-zinc-700/70 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[calc(100vh-1.5rem)] sm:max-h-[calc(100vh-2.5rem)] overflow-y-auto"
            >
              <div className="sticky top-0 z-10 bg-[#202020]/95 backdrop-blur border-b border-zinc-800 p-5 flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#66d9bd] mb-1">CRM Lead</div>
                  {editingLead && editDraft ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl">
                      <input
                        id="lead-modal-title"
                        value={editDraft.companyName}
                        onChange={event => updateEditDraft('companyName', event.target.value)}
                        aria-label="Company name"
                        className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm font-semibold text-white outline-none focus:border-[#66d9bd]"
                      />
                      <input
                        value={editDraft.contactPerson}
                        onChange={event => updateEditDraft('contactPerson', event.target.value)}
                        aria-label="Contact person"
                        placeholder="Contact person"
                        className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-zinc-300 outline-none focus:border-[#66d9bd]"
                      />
                    </div>
                  ) : (
                    <>
                      <h2 id="lead-modal-title" className="text-xl font-semibold text-white">{selectedLead.companyName}</h2>
                      <p className="text-xs text-zinc-500 mt-1">{selectedLead.contactPerson || 'No contact person recorded'}</p>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {editingLead ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditingLead(false)}
                        disabled={savingLead}
                        className="px-3 py-2 rounded-lg border border-zinc-700 text-xs text-zinc-400 hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveLeadEdits()}
                        disabled={savingLead}
                        className="px-3 py-2 rounded-lg bg-[#10a37f] hover:bg-[#0d8c6d] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" /> {savingLead ? 'Updating…' : 'Update Lead'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={startEditingLead}
                      className="px-3 py-2 rounded-lg border border-zinc-700 text-xs text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center gap-1.5"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit lead
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedLead(null)}
                    aria-label="Close lead details"
                    className="p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-zinc-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3">
                    <span className="text-[9px] uppercase font-mono text-zinc-600">Stage</span>
                    {editingLead && editDraft ? (
                      <select value={editDraft.status} onChange={event => updateEditDraft('status', event.target.value as Lead['status'])} className="w-full mt-1 bg-zinc-950 border border-zinc-700 rounded p-1.5 text-xs text-[#66d9bd] outline-none">
                        {ALL_STAGES.map(stage => <option key={stage} value={stage}>{stage}</option>)}
                      </select>
                    ) : <div className="text-sm text-[#66d9bd] font-semibold mt-1">{selectedLead.status}</div>}
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3">
                    <span className="text-[9px] uppercase font-mono text-zinc-600">Opportunity</span>
                    {editingLead && editDraft ? (
                      <div className="mt-1 text-sm font-semibold text-[#D4A017]">{formatCurrency(editOpportunityValue)}</div>
                    ) : <div className="text-sm text-[#D4A017] font-semibold mt-1">{formatCurrency(Number(selectedLead.opportunityValue) || 0)}</div>}
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3">
                    <span className="text-[9px] uppercase font-mono text-zinc-600">Probability</span>
                    {editingLead && editDraft ? (
                      <input aria-label="Win probability" type="number" min="0" max="100" value={editDraft.probability} onChange={event => updateEditDraft('probability', event.target.value)} className="w-full mt-1 bg-zinc-950 border border-zinc-700 rounded p-1.5 text-xs text-zinc-200 outline-none" />
                    ) : <div className="text-sm text-zinc-200 font-semibold mt-1">{selectedLead.probability ?? 0}%</div>}
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3">
                    <span className="text-[9px] uppercase font-mono text-zinc-600">Created</span>
                    {editingLead && editDraft ? (
                      <input aria-label="Created date" type="date" value={editDraft.createdAt} onChange={event => updateEditDraft('createdAt', event.target.value)} className="w-full mt-1 bg-zinc-950 border border-zinc-700 rounded p-1.5 text-[10px] text-zinc-200 outline-none" />
                    ) : <div className="text-sm text-zinc-200 font-semibold mt-1">{new Date(selectedLead.createdAt).toLocaleDateString('en-IN')}</div>}
                  </div>
                  <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3">
                    <span className="text-[9px] uppercase font-mono text-zinc-600">Next follow-up</span>
                    {editingLead && editDraft ? (
                      <input aria-label="Next follow-up date" type="date" value={editDraft.nextFollowUp} onChange={event => updateEditDraft('nextFollowUp', event.target.value)} className="w-full mt-1 bg-zinc-950 border border-zinc-700 rounded p-1.5 text-[10px] text-zinc-200 outline-none" />
                    ) : <div className="text-sm text-zinc-200 font-semibold mt-1">{selectedLead.nextFollowUp ? new Date(selectedLead.nextFollowUp).toLocaleDateString('en-IN') : 'Not set'}</div>}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <section className="rounded-xl border border-zinc-800 bg-zinc-950/30 p-4 md:col-span-2">
                    <h3 className="text-xs font-semibold text-zinc-200 mb-3">Industry and application</h3>
                    {editingLead && editDraft ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <label className="space-y-1.5">
                          <span className="text-[10px] uppercase font-mono text-zinc-600">Industry</span>
                          <select value={editDraft.industryId} onChange={event => setEditDraft(current => current ? {...current, industryId: event.target.value, applicationId: ''} : current)} className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-xs text-zinc-300 outline-none focus:border-[#66d9bd]">
                            <option value="">Select an industry</option>
                            {industries.filter(industry => industry.isActive !== false).sort((a, b) => a.industryName.localeCompare(b.industryName)).map(industry => <option key={industry.id} value={industry.id}>{industry.industryName}</option>)}
                          </select>
                        </label>
                        <label className="space-y-1.5">
                          <span className="text-[10px] uppercase font-mono text-zinc-600">Application</span>
                          <select value={editDraft.applicationId} onChange={event => updateEditDraft('applicationId', event.target.value)} disabled={!editDraft.industryId} className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-xs text-zinc-300 outline-none focus:border-[#66d9bd] disabled:opacity-50">
                            <option value="">{editDraft.industryId ? 'Select an application' : 'Select industry first'}</option>
                            {applications.filter(application => application.isActive !== false && application.industryId === editDraft.industryId).sort((a, b) => a.applicationName.localeCompare(b.applicationName)).map(application => <option key={application.id} value={application.id}>{application.applicationName}</option>)}
                          </select>
                        </label>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm"><div><span className="block text-[9px] uppercase font-mono text-zinc-600">Industry</span><span className="text-zinc-300">{selectedLead.industryName || 'Not selected'}</span></div><div><span className="block text-[9px] uppercase font-mono text-zinc-600">Application</span><span className="text-zinc-300">{selectedLead.applicationName || 'Not selected'}</span></div></div>
                    )}
                  </section>
                  <section className="rounded-xl border border-zinc-800 bg-zinc-950/30 p-4 md:col-span-2">
                    <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-2 mb-3"><Package className="w-4 h-4 text-[#66d9bd]" /> Products, formulations and solutions</h3>
                    {editingLead && editDraft ? (
                      <div className="space-y-3">
                        {!editLeadOfferings.length && selectedLead.productInterest && <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.05] p-3"><p className="text-[10px] font-medium uppercase tracking-wider text-amber-300">Previously recorded product interest</p><p className="mt-1 whitespace-pre-line text-xs leading-5 text-zinc-400">{selectedLead.productInterest}</p><p className="mt-2 text-[10px] text-zinc-600">This is legacy text. Select the matching products or formulations below to attach editable quantities and prices.</p></div>}
                        <LeadOfferingEditor offerings={editLeadOfferings} onChange={setEditLeadOfferings} products={products} formulations={formulations} />
                      </div>
                    ) : selectedLead.products?.length ? (
                      <div className="space-y-2">
                        {selectedLead.products.map(line => (
                          <div key={line.id ?? line.productId ?? line.formulationId ?? line.customSolutionName} className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-2.5 text-xs">
                            <div className="flex items-start justify-between gap-3"><span className="font-medium text-zinc-200">{line.product?.productName ?? line.formulation?.name ?? line.customSolutionName ?? 'Offering'}</span><span className="font-medium text-[#D4A017]">{formatCurrency(Number(line.quantity) * Number(line.unitPrice))}</span></div>
                            <div className="mt-1 text-zinc-500">{Number(line.quantity)} {line.quantityUnit} × {formatCurrency(Number(line.unitPrice))} per {line.quantityUnit}</div>
                            {line.notes && <div className="mt-1 text-zinc-600">{line.notes}</div>}
                          </div>
                        ))}
                      </div>
                    ) : <p className="text-sm text-zinc-300 whitespace-pre-line">{selectedLead.productInterest || 'No product recorded as sent.'}</p>}
                  </section>

                  <section className="rounded-xl border border-zinc-800 bg-zinc-950/30 p-4">
                    <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-2 mb-3"><MessageSquare className="w-4 h-4 text-[#D4A017]" /> Latest feedback</h3>
                    {editingLead && editDraft ? (
                      <textarea
                        rows={3}
                        value={noteValue({ ...selectedLead, notes: editDraft.notes }, 'Latest feedback') ?? ''}
                        onChange={event => updateDraftNoteValue('Latest feedback', event.target.value)}
                        placeholder="Latest client feedback"
                        className="w-full resize-y bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-xs text-zinc-300 outline-none focus:border-[#66d9bd]"
                      />
                    ) : (
                      <>
                        <p className="text-sm text-zinc-300 leading-relaxed">{latestFeedback || additionalFeedback || 'No feedback recorded.'}</p>
                        {latestFeedback && additionalFeedback && <p className="text-xs text-zinc-500 mt-3 leading-relaxed">{additionalFeedback}</p>}
                      </>
                    )}
                  </section>
                </div>

                <section className="rounded-xl border border-zinc-800 bg-zinc-950/20 p-4">
                  <div className="mb-4">
                    <h3 className="text-xs font-semibold text-zinc-200">Sample performance</h3>
                    <p className="mt-1 text-[10px] text-zinc-600">Track product samples independently from the commercial enquiry.</p>
                  </div>

                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-800 bg-zinc-950/40 p-3 sm:grid-cols-6">
                    <select value={sampleDraft.productId} onChange={event => setSampleDraft(current => ({...current, productId: event.target.value}))} className="sm:col-span-2 rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-zinc-300 outline-none focus:border-[#66d9bd]">
                      <option value="">Select sample product</option>
                      {products.filter(product => product.id && product.isActive !== false).sort((a, b) => a.productName.localeCompare(b.productName)).map(product => <option key={product.id} value={product.id}>{product.productName} · {product.productCode}</option>)}
                    </select>
                    <input type="text" inputMode="decimal" value={sampleDraft.quantity} onChange={event => { const value = event.target.value; if (/^\d*\.?\d{0,3}$/.test(value)) setSampleDraft(current => ({...current, quantity: value})); }} placeholder="Sample quantity" aria-label="Sample quantity" className="w-full min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-300 outline-none focus:border-[#66d9bd]" />
                    <select aria-label="Sample quantity unit" value={sampleDraft.quantityUnit} onChange={event => setSampleDraft(current => ({...current, quantityUnit: event.target.value}))} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-300"><option value="g">grams</option><option value="kg">kilograms</option><option value="units">units</option></select>
                    <input type="date" aria-label="Sample sent date" value={sampleDraft.dispatchDate} onChange={event => setSampleDraft(current => ({...current, dispatchDate: event.target.value}))} className="rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-zinc-300 outline-none focus:border-[#66d9bd]" />
                    <button type="button" onClick={() => void handleAddSample()} disabled={savingSample || !sampleDraft.productId || !sampleDraft.dispatchDate} className="rounded-lg bg-[#10a37f] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0d8c6d] disabled:opacity-40">{savingSample ? 'Logging…' : 'Log sample sent'}</button>
                  </div>

                  <div className="mt-4 space-y-3">
                    {selectedLead.sampleRequests?.map(sample => {
                      const sampleId = Number(sample.id);
                      const isCanonicalStatus = SAMPLE_STATUSES.some(option => option.value === sample.status);
                      return <div key={sample.id} className="rounded-xl border border-zinc-800 bg-zinc-950/35 p-3">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                          <div>
                            <p className="text-xs font-medium text-zinc-200">{sample.product?.productName ?? 'Unlinked product sample'}</p>
                            <p className="mt-1 text-[10px] text-zinc-500">Sent {sample.dispatchDate ? new Date(sample.dispatchDate).toLocaleDateString('en-IN') : 'date not recorded'} · {Number(sample.quantity ?? 0)} {sample.quantityUnit ?? 'g'}</p>
                          </div>
                          <select value={sample.status} onChange={event => void handleSampleStatusChange(sampleId, event.target.value)} className={`rounded-lg border px-2.5 py-1.5 text-xs outline-none ${sample.status === 'PASSED' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : sample.status === 'FAILED' ? 'border-rose-500/30 bg-rose-500/10 text-rose-400' : sample.status === 'IN_TESTING' ? 'border-amber-500/30 bg-amber-500/10 text-amber-400' : 'border-blue-500/30 bg-blue-500/10 text-blue-400'}`}>
                            {!isCanonicalStatus && <option value={sample.status}>{sample.status}</option>}
                            {SAMPLE_STATUSES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                          </select>
                        </div>
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                          <input value={sampleOutcomeDrafts[sampleId] ?? sample.trialOutcome ?? ''} onChange={event => setSampleOutcomeDrafts(current => ({...current, [sampleId]: event.target.value}))} placeholder="Testing observations, pass/fail reason, customer feedback…" className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 p-2 text-xs text-zinc-300 outline-none focus:border-[#66d9bd]" />
                          <button type="button" onClick={() => void handleSaveSampleOutcome(sampleId, sample.trialOutcome)} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300 hover:bg-zinc-800">Save result notes</button>
                        </div>
                        {(sample.testingStartedAt || sample.resultRecordedAt) && <p className="mt-2 text-[9px] font-mono text-zinc-600">{sample.testingStartedAt ? `Testing started ${new Date(sample.testingStartedAt).toLocaleDateString('en-IN')}` : ''}{sample.testingStartedAt && sample.resultRecordedAt ? ' · ' : ''}{sample.resultRecordedAt ? `Result recorded ${new Date(sample.resultRecordedAt).toLocaleDateString('en-IN')}` : ''}</p>}
                      </div>;
                    })}
                    {!selectedLead.sampleRequests?.length && <p className="py-3 text-center text-xs text-zinc-600">No product samples logged for this lead.</p>}
                  </div>
                </section>

                <section className="rounded-xl border border-zinc-800 p-4">
                  <h3 className="text-xs font-semibold text-zinc-200 mb-3">Contact information</h3>
                  <div className="space-y-3">
                    {editingLead && editDraft ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <label className="space-y-1.5">
                          <span className="text-[10px] uppercase font-mono text-zinc-600">Email</span>
                          <input type="email" value={editDraft.email} onChange={event => updateEditDraft('email', event.target.value)} className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-xs text-zinc-300 outline-none focus:border-[#66d9bd]" />
                        </label>
                        <label className="space-y-1.5">
                          <span className="text-[10px] uppercase font-mono text-zinc-600">Phone numbers</span>
                          <input value={editDraft.phone} onChange={event => updateEditDraft('phone', event.target.value)} placeholder="Separate multiple numbers with commas" className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-xs text-zinc-300 outline-none focus:border-[#66d9bd]" />
                        </label>
                      </div>
                    ) : (
                      <>
                        {selectedLead.email && (
                          <a href={`mailto:${selectedLead.email}`} className="flex items-center gap-2 text-xs text-zinc-300 hover:text-[#66d9bd]">
                            <Mail className="w-4 h-4" /> {selectedLead.email}
                          </a>
                        )}
                        {phoneNumbers.length ? phoneNumbers.map(number => (
                          <div key={number.digits} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-zinc-950/40 border border-zinc-800 px-3 py-2">
                            <span className="text-xs font-mono text-zinc-300">{number.label}</span>
                            <div className="flex gap-2">
                              <a href={`https://wa.me/${whatsappNumber(number.digits)}`} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs flex items-center gap-1.5 hover:bg-emerald-500/20">
                                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                              </a>
                              <a href={`tel:+${whatsappNumber(number.digits)}`} className="px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/25 text-blue-400 text-xs flex items-center gap-1.5 hover:bg-blue-500/20">
                                <Phone className="w-3.5 h-3.5" /> Call
                              </a>
                            </div>
                          </div>
                        )) : <p className="text-xs text-zinc-600">No phone number recorded.</p>}
                      </>
                    )}
                  </div>
                </section>

                {!editingLead && <section className="rounded-xl border border-zinc-800 p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-semibold text-zinc-200">Move pipeline stage</h3>
                      <p className="text-[10px] text-zinc-600 mt-1">Promote, demote, or select any stage.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => moveSelectedLead(-1)}
                        disabled={updatingStage || activeStageIndex <= 0}
                        className="px-3 py-2 rounded-lg border border-zinc-700 text-xs text-zinc-300 flex items-center gap-1 disabled:opacity-35"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" /> Previous
                      </button>
                      <select
                        value={selectedLead.status}
                        onChange={event => void handleStageChange(event.target.value as typeof ALL_STAGES[number])}
                        disabled={updatingStage}
                        className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-zinc-200"
                      >
                        {ALL_STAGES.map(stage => <option key={stage} value={stage}>{stage}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => moveSelectedLead(1)}
                        disabled={updatingStage || activeStageIndex < 0 || activeStageIndex >= PIPELINE_STAGES.length - 1}
                        className="px-3 py-2 rounded-lg border border-[#66d9bd]/30 text-xs text-[#66d9bd] flex items-center gap-1 disabled:opacity-35"
                      >
                        Next <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </section>}

                <section className="rounded-xl border border-zinc-800 bg-zinc-950/20 p-4">
                  <h3 className="text-xs font-semibold text-zinc-200 mb-3">Complete notes</h3>
                  {editingLead && editDraft ? (
                    <div className="space-y-3">
                      <textarea aria-label="Complete notes" rows={9} value={editDraft.notes} onChange={event => updateEditDraft('notes', event.target.value)} className="w-full resize-y bg-zinc-950 border border-zinc-700 rounded-lg p-3 text-xs text-zinc-300 leading-relaxed outline-none focus:border-[#66d9bd]" />
                      <label className="space-y-1.5 block">
                        <span className="text-[10px] uppercase font-mono text-zinc-600">Source</span>
                        <input value={editDraft.source} onChange={event => updateEditDraft('source', event.target.value)} className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-2.5 text-xs text-zinc-300 outline-none focus:border-[#66d9bd]" />
                      </label>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs text-zinc-500 whitespace-pre-line leading-relaxed">{selectedLead.notes || 'No notes recorded.'}</p>
                      {selectedLead.source && <p className="text-[10px] text-zinc-700 mt-3 font-mono">Source: {selectedLead.source}</p>}
                    </>
                  )}
                </section>

                <div className="flex justify-end border-t border-zinc-800 pt-4">
                  <button
                    type="button"
                    onClick={() => void handleDeleteLead(selectedLead)}
                    disabled={deletingLeadId !== null}
                    className="px-3 py-2 rounded-lg text-xs text-rose-400 border border-rose-500/25 hover:bg-rose-500/10 flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete lead
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })(), modalPortalTarget)}
    </div>
  );
}
