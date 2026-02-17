'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Eye, Send, Loader2, ArrowLeft, Globe, BookmarkPlus, FileUp, ClipboardList, Sparkles, ChevronDown, ChevronRight, Check, AlertCircle, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import ContractRenderer from './ContractRenderer';
import type { ContractData, ContractRecord, ClientRecord, TemplateRecord } from '@/lib/types';
import { recordToContract, IP_OPTIONS, MAINTENANCE_TIERS } from '@/lib/types';
import { BRAND } from '@/config/brand';
import { pollJobUntilDone } from '@/lib/jobs';
import { useAutoSave } from '@/lib/hooks/useAutoSave';
import BootsChatPanel from './BootsChatPanel';

const TABS = ['Parties', 'Scope', 'Payment', 'IP & Ownership', 'Terms', 'Legal', 'Notes'] as const;
type Tab = (typeof TABS)[number];

const LOADING_STEPS = [
  'Reading your document...',
  'Extracting contract details...',
  'Building your agreement...',
  'Adding finishing touches...',
];

interface Props {
  initial?: ContractRecord;
}

function emptyContract(): ContractData {
  return {
    client_id: null,
    proposal_id: null,
    title: '',
    effective_date: new Date().toISOString().split('T')[0],
    project_name: '',
    client_name: '',
    provider_name: BRAND.contract.providerName,
    scope_description: '',
    scope_deliverables: [],
    payment_deposit: '50%',
    payment_prototype: '25%',
    payment_final: '25%',
    payment_methods: BRAND.contract.paymentMethods,
    late_fee_terms: BRAND.contract.lateFeeTerms,
    ip_option: 'A',
    ip_details: '',
    revision_rounds: BRAND.contract.revisionRounds,
    revision_rate: BRAND.contract.revisionRate,
    timeline_days: '',
    prototype_review_days: BRAND.contract.prototypeReviewDays,
    maintenance_tier: 'none',
    maintenance_rate: '',
    confidentiality_years: BRAND.contract.confidentialityYears,
    termination_notice_days: BRAND.contract.terminationNoticeDays,
    governing_state: BRAND.contract.governingState,
    total_value: '',
    notes: '',
    signed_date: null,
  };
}

export default function ContractEditor({ initial }: Props) {
  const router = useRouter();
  const [data, setData] = useState<ContractData>(initial ? recordToContract(initial) : emptyContract());
  const [contractId, setContractId] = useState<string | null>(initial?.id ?? null);
  const [tab, setTab] = useState<Tab>('Parties');
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [proposals, setProposals] = useState<{ id: string; project_name: string }[]>([]);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [showNewClient, setShowNewClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientLocation, setNewClientLocation] = useState('');
  const [creatingClient, setCreatingClient] = useState(false);

  // Hero UX state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showHero, setShowHero] = useState(!initial);
  const [heroInputMode, setHeroInputMode] = useState<'none' | 'notes' | 'chat'>('chat');
  const [dragActive, setDragActive] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [scopeNotes, setScopeNotes] = useState('');
  const [loadingStep, setLoadingStep] = useState(0);
  const [showAITools, setShowAITools] = useState(false);
  const isProcessing = uploading || generating;

  // Auto-save hook — activates once contract has an ID
  const { status: autoSaveStatus, lastSavedAt } = useAutoSave({
    id: contractId,
    data: data as unknown as Record<string, unknown>,
    endpoint: '/api/contracts',
    delay: 5000,
    createVersions: false, // No version history for contracts (yet)
  });

  function formatTimeAgo(date: Date): string {
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 5) return 'just now';
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
  }

  // Loading step animation
  useEffect(() => {
    if (!isProcessing) {
      setLoadingStep(0);
      return;
    }
    const interval = setInterval(() => {
      setLoadingStep((prev) => (prev < LOADING_STEPS.length - 1 ? prev + 1 : prev));
    }, 10000);
    return () => clearInterval(interval);
  }, [isProcessing]);

  useEffect(() => {
    fetch('/api/clients').then((r) => r.json()).then(setClients).catch(() => {});
    fetch('/api/proposals')
      .then((r) => r.json())
      .then((data) => setProposals(data.map((p: { id: string; project_name: string }) => ({ id: p.id, project_name: p.project_name }))))
      .catch(() => {});
    fetch('/api/templates?type=contract')
      .then((r) => r.json())
      .then(setTemplates)
      .catch(() => {});
  }, []);

  const update = useCallback(<K extends keyof ContractData>(key: K, value: ContractData[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
  }, []);

  function handleClientSelect(clientId: string) {
    if (clientId === '__new__') {
      setShowNewClient(true);
      return;
    }
    setShowNewClient(false);
    if (!clientId) {
      update('client_id', null);
      return;
    }
    const client = clients.find((c) => c.id === clientId);
    if (client) {
      setData((prev) => ({
        ...prev,
        client_id: client.id,
        client_name: client.name,
      }));
    }
  }

  async function handleCreateClient() {
    if (!newClientName.trim()) return;
    setCreatingClient(true);
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newClientName.trim(), location: newClientLocation.trim() }),
      });
      if (res.ok) {
        const created = await res.json();
        setClients((prev) => [...prev, created]);
        setData((prev) => ({
          ...prev,
          client_id: created.id,
          client_name: created.name,
        }));
        setNewClientName('');
        setNewClientLocation('');
        setShowNewClient(false);
      }
    } finally {
      setCreatingClient(false);
    }
  }

  function handleMaintenanceSelect(tier: ContractData['maintenance_tier']) {
    const rates: Record<string, string> = {
      none: '',
      basic: '$500/month',
      standard: '$1,000/month',
      premium: '$2,000/month',
    };
    setData((prev) => ({
      ...prev,
      maintenance_tier: tier,
      maintenance_rate: rates[tier],
    }));
  }

  async function handleSave(): Promise<string | null> {
    setSaving(true);
    try {
      if (contractId) {
        await fetch(`/api/contracts/${contractId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        return contractId;
      } else {
        const res = await fetch('/api/contracts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) return null;
        const created = await res.json();
        setContractId(created.id);
        window.history.replaceState(null, '', `/contracts/${created.id}`);
        return created.id;
      }
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    let id = contractId;
    if (!id) {
      id = await handleSave();
    }
    if (!id) return;
    setPublishing(true);
    try {
      const res = await fetch(`/api/contracts/${id}/publish`, { method: 'POST' });
      if (!res.ok) return;
      const result = await res.json();
      if (result.slug) {
        window.open(`/c/${result.slug}`, '_blank');
      }
      toast.success('Contract published!');
      router.push('/contracts');
    } finally {
      setPublishing(false);
    }
  }

  async function handleSaveAsTemplate() {
    const name = prompt('Template name:');
    if (!name) return;
    setSavingTemplate(true);
    try {
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: data.scope_description?.slice(0, 100) || '',
          type: 'contract',
          data: { ...data, title: '', project_name: '', client_name: '', client_id: null, proposal_id: null, effective_date: '', signed_date: null, total_value: '', notes: '' },
        }),
      });
      if (res.ok) {
        const tpl = await res.json();
        setTemplates((prev) => [...prev, tpl]);
        toast.success('Template saved!');
      }
    } finally {
      setSavingTemplate(false);
    }
  }

  async function handleLoadTemplate(templateId: string) {
    if (!templateId) return;
    const res = await fetch(`/api/templates/${templateId}`);
    if (!res.ok) return;
    const tpl = await res.json();
    const tplData = tpl.data as ContractData;
    setData((prev) => ({
      ...tplData,
      title: prev.title || tplData.title,
      project_name: prev.project_name || tplData.project_name,
      client_name: prev.client_name || tplData.client_name,
      client_id: prev.client_id || tplData.client_id,
      proposal_id: prev.proposal_id || tplData.proposal_id,
      effective_date: prev.effective_date || new Date().toISOString().split('T')[0],
    }));
    setShowHero(false);
    setTab('Parties');
  }

  async function processFile(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      // All file types go through the thin route — it extracts text server-side
      // then creates a generate_contract job for the worker
      const res = await fetch('/api/generate-contract', { method: 'POST', body: formData });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: 'Request failed' }));
        if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(errBody.error || 'Generation failed');
        return;
      }
      const { id } = await res.json();

      // Poll for completion
      setGenerating(true);
      const outcome = await pollJobUntilDone(id);
      if (outcome.error) {
        toast.error(outcome.error);
        return;
      }
      if (outcome.result) {
        applyGeneratedData(outcome.result as Partial<ContractData>);
      }
    } catch (err) {
      console.error('File upload failed:', err);
      toast.error('Failed to process file. Please try again.');
    } finally {
      setUploading(false);
      setGenerating(false);
    }
  }

  function applyGeneratedData(parsed: Partial<ContractData>) {
    setData((prev) => ({
      ...prev,
      title: parsed.title || prev.title,
      project_name: parsed.project_name || prev.project_name,
      client_name: parsed.client_name || prev.client_name,
      scope_description: parsed.scope_description || prev.scope_description,
      scope_deliverables: parsed.scope_deliverables || prev.scope_deliverables,
      total_value: parsed.total_value || prev.total_value,
      timeline_days: parsed.timeline_days || prev.timeline_days,
      payment_deposit: parsed.payment_deposit || prev.payment_deposit,
      payment_prototype: parsed.payment_prototype || prev.payment_prototype,
      payment_final: parsed.payment_final || prev.payment_final,
      ip_option: parsed.ip_option || prev.ip_option,
      revision_rounds: parsed.revision_rounds ?? prev.revision_rounds,
      maintenance_tier: parsed.maintenance_tier || prev.maintenance_tier,
      maintenance_rate: parsed.maintenance_rate || prev.maintenance_rate,
      notes: parsed.notes || prev.notes,
    }));
    setShowHero(false);
    setTab('Parties');
  }

  async function handleGenerateFromNotes() {
    if (!scopeNotes.trim()) return;
    setGenerating(true);
    try {
      // Create job via thin route
      const res = await fetch('/api/generate-contract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: scopeNotes }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: 'Request failed' }));
        if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(errBody.error || 'Generation failed');
        return;
      }
      const { id } = await res.json();

      // Poll for worker completion
      const outcome = await pollJobUntilDone(id);
      if (outcome.error) {
        toast.error(outcome.error);
        return;
      }
      if (outcome.result) {
        applyGeneratedData(outcome.result as Partial<ContractData>);
      }
    } finally {
      setGenerating(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFile(file);
    e.target.value = '';
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const name = file.name.toLowerCase();
    if (!name.endsWith('.pdf') && !name.endsWith('.docx') && !name.endsWith('.txt') && !name.endsWith('.md')) {
      toast.error('Please upload a PDF, DOCX, TXT, or MD file.');
      return;
    }
    await processFile(file);
  }

  const inputClass = 'w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30';
  const textareaClass = `${inputClass} min-h-[100px] resize-y`;
  const labelClass = 'block text-sm font-medium text-gray-900 mb-1';

  function renderTabContent() {
    switch (tab) {
      case 'Parties':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Contract Title</label>
              <input className={inputClass} value={data.title} onChange={(e) => update('title', e.target.value)} placeholder="AI Chatbot Services Agreement" />
            </div>
            <div>
              <label className={labelClass}>Client</label>
              <select className={inputClass} value={data.client_id || ''} onChange={(e) => handleClientSelect(e.target.value)}>
                <option value="">No client linked</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}{c.location ? ` - ${c.location}` : ''}</option>
                ))}
                <option value="__new__">+ New Client</option>
              </select>
              {showNewClient && (
                <div className="mt-2 p-3 bg-gray-50 border border-gray-200 rounded-lg space-y-2">
                  <input
                    className={inputClass}
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Client name"
                    autoFocus
                  />
                  <input
                    className={inputClass}
                    value={newClientLocation}
                    onChange={(e) => setNewClientLocation(e.target.value)}
                    placeholder="Location (optional)"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={handleCreateClient}
                      disabled={creatingClient || !newClientName.trim()}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-xs rounded-lg hover:bg-[var(--gold-dark)] disabled:opacity-50"
                    >
                      {creatingClient ? <Loader2 size={12} className="animate-spin" /> : null}
                      {creatingClient ? 'Creating...' : 'Create Client'}
                    </button>
                    <button
                      onClick={() => setShowNewClient(false)}
                      className="px-3 py-2 bg-gray-100 text-gray-500 text-xs rounded-lg hover:bg-gray-200"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div>
              <label className={labelClass}>Client Name</label>
              <input className={inputClass} value={data.client_name} onChange={(e) => update('client_name', e.target.value)} placeholder="Client name" />
            </div>
            <div>
              <label className={labelClass}>Provider Name</label>
              <input className={inputClass} value={data.provider_name} onChange={(e) => update('provider_name', e.target.value)} />
            </div>
            <div>
              <label className={labelClass}>Project Name</label>
              <input className={inputClass} value={data.project_name} onChange={(e) => update('project_name', e.target.value)} placeholder="Project name" />
            </div>
            <div>
              <label className={labelClass}>Linked Proposal (optional)</label>
              <select className={inputClass} value={data.proposal_id || ''} onChange={(e) => update('proposal_id', e.target.value || null)}>
                <option value="">No proposal linked</option>
                {proposals.map((p) => (
                  <option key={p.id} value={p.id}>{p.project_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Effective Date</label>
              <input type="date" className={inputClass} value={data.effective_date} onChange={(e) => update('effective_date', e.target.value)} />
            </div>
          </div>
        );

      case 'Scope':
        return (
          <div className="space-y-6">
            <div>
              <label className={labelClass}>Project Description</label>
              <textarea className={`${textareaClass} min-h-[120px]`} value={data.scope_description} onChange={(e) => update('scope_description', e.target.value)} placeholder="Brief description of the project and its goals..." />
            </div>
            <div>
              <label className={labelClass}>Deliverables</label>
              <p className="text-xs text-gray-500 mb-3">Add each deliverable as a separate item. These render as a clean checklist on the contract.</p>
              {data.scope_deliverables.map((item, i) => (
                <div key={i} className="flex gap-2 mb-2">
                  <span className="text-gray-400 text-sm pt-2 w-6 text-right flex-shrink-0">{i + 1}.</span>
                  <input
                    className={`${inputClass} flex-1`}
                    value={item}
                    placeholder="e.g. Custom AI chatbot with knowledge base integration"
                    onChange={(e) => {
                      const items = [...data.scope_deliverables];
                      items[i] = e.target.value;
                      update('scope_deliverables', items);
                    }}
                  />
                  <button
                    className="text-red-400 hover:text-red-600 text-xs px-2 flex-shrink-0"
                    onClick={() => update('scope_deliverables', data.scope_deliverables.filter((_, j) => j !== i))}
                  >
                    &times;
                  </button>
                </div>
              ))}
              <button
                className="text-xs text-[var(--gold)] hover:underline mt-1"
                onClick={() => update('scope_deliverables', [...data.scope_deliverables, ''])}
              >
                + Add deliverable
              </button>
            </div>
          </div>
        );

      case 'Payment':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Total Contract Value</label>
              <input className={inputClass} value={data.total_value} onChange={(e) => update('total_value', e.target.value)} placeholder="$5,000" />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>Deposit</label>
                <input className={inputClass} value={data.payment_deposit} onChange={(e) => update('payment_deposit', e.target.value)} />
              </div>
              <div>
                <label className={labelClass}>Prototype</label>
                <input className={inputClass} value={data.payment_prototype} onChange={(e) => update('payment_prototype', e.target.value)} />
              </div>
              <div>
                <label className={labelClass}>Final</label>
                <input className={inputClass} value={data.payment_final} onChange={(e) => update('payment_final', e.target.value)} />
              </div>
            </div>
            <div>
              <label className={labelClass}>Payment Methods</label>
              <input className={inputClass} value={data.payment_methods} onChange={(e) => update('payment_methods', e.target.value)} placeholder="Zelle, Venmo, ACH transfer, or check" />
            </div>
            <div>
              <label className={labelClass}>Late Fee Terms</label>
              <textarea className={textareaClass} value={data.late_fee_terms} onChange={(e) => update('late_fee_terms', e.target.value)} />
            </div>
          </div>
        );

      case 'IP & Ownership':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>IP Option</label>
              <div className="space-y-3 mt-2">
                {(Object.keys(IP_OPTIONS) as Array<keyof typeof IP_OPTIONS>).map((key) => (
                  <label key={key} className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${data.ip_option === key ? 'border-[var(--gold)]/50 bg-[var(--gold)]/5' : 'border-gray-200 bg-gray-50 hover:border-gray-300'}`}>
                    <input
                      type="radio"
                      name="ip_option"
                      value={key}
                      checked={data.ip_option === key}
                      onChange={() => update('ip_option', key)}
                      className="mt-1"
                    />
                    <div>
                      <span className="text-sm font-semibold text-gray-900">Option {key}</span>
                      <p className="text-xs text-gray-500 mt-0.5">{IP_OPTIONS[key]}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className={labelClass}>Additional IP Details</label>
              <textarea className={textareaClass} value={data.ip_details} onChange={(e) => update('ip_details', e.target.value)} placeholder="Any additional IP terms or clarifications..." />
            </div>
          </div>
        );

      case 'Terms':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Revision Rounds Included</label>
                <input type="number" className={inputClass} value={data.revision_rounds} onChange={(e) => update('revision_rounds', parseInt(e.target.value) || 0)} />
              </div>
              <div>
                <label className={labelClass}>Additional Revision Rate</label>
                <input className={inputClass} value={data.revision_rate} onChange={(e) => update('revision_rate', e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Estimated Timeline (days)</label>
                <input className={inputClass} value={data.timeline_days} onChange={(e) => update('timeline_days', e.target.value)} placeholder="30" />
              </div>
              <div>
                <label className={labelClass}>Prototype Review Window (days)</label>
                <input type="number" className={inputClass} value={data.prototype_review_days} onChange={(e) => update('prototype_review_days', parseInt(e.target.value) || 0)} />
              </div>
            </div>
            <div>
              <label className={labelClass}>Maintenance Tier</label>
              <div className="space-y-2 mt-2">
                {(Object.keys(MAINTENANCE_TIERS) as Array<keyof typeof MAINTENANCE_TIERS>).map((key) => (
                  <label key={key} className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${data.maintenance_tier === key ? 'border-[var(--gold)]/50 bg-[var(--gold)]/5' : 'border-gray-200 bg-gray-50 hover:border-gray-300'}`}>
                    <input
                      type="radio"
                      name="maintenance"
                      value={key}
                      checked={data.maintenance_tier === key}
                      onChange={() => handleMaintenanceSelect(key)}
                    />
                    <span className="text-sm text-gray-900">{MAINTENANCE_TIERS[key]}</span>
                  </label>
                ))}
              </div>
            </div>
            {data.maintenance_tier !== 'none' && (
              <div>
                <label className={labelClass}>Maintenance Rate (override)</label>
                <input className={inputClass} value={data.maintenance_rate} onChange={(e) => update('maintenance_rate', e.target.value)} />
              </div>
            )}
          </div>
        );

      case 'Legal':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Confidentiality Period (years)</label>
                <input type="number" className={inputClass} value={data.confidentiality_years} onChange={(e) => update('confidentiality_years', parseInt(e.target.value) || 0)} />
              </div>
              <div>
                <label className={labelClass}>Termination Notice (days)</label>
                <input type="number" className={inputClass} value={data.termination_notice_days} onChange={(e) => update('termination_notice_days', parseInt(e.target.value) || 0)} />
              </div>
            </div>
            <div>
              <label className={labelClass}>Governing State</label>
              <input className={inputClass} value={data.governing_state} onChange={(e) => update('governing_state', e.target.value)} />
            </div>
            <div>
              <label className={labelClass}>Signed Date</label>
              <input type="date" className={inputClass} value={data.signed_date || ''} onChange={(e) => update('signed_date', e.target.value || null)} />
            </div>
          </div>
        );

      case 'Notes':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Internal Notes</label>
              <textarea className={`${textareaClass} min-h-[200px]`} value={data.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Internal notes (not shown on contract)..." />
            </div>
          </div>
        );
    }
  }

  if (showPreview) {
    return (
      <div>
        <div className="fixed top-0 left-0 right-0 bg-white border-b border-gray-200 px-6 py-3 z-50 flex items-center justify-between print:hidden">
          <button onClick={() => setShowPreview(false)} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 text-sm">
            <ArrowLeft size={16} /> Back to Editor
          </button>
          <div className="flex gap-2">
            <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-900 text-sm rounded-lg hover:bg-gray-200">
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
            </button>
            <button onClick={handlePublish} disabled={publishing} className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)]">
              {publishing ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />} Publish
            </button>
          </div>
        </div>
        <div className="pt-14">
          <ContractRenderer data={data} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.md"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Loading Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 z-50 bg-white/90 backdrop-blur-xl flex flex-col items-center justify-center">
          <div className="mb-8">
            <div className="relative w-20 h-20">
              <div className="absolute inset-0 rounded-full border-4 border-gray-200 border-t-[var(--gold)] animate-spin" />
              <Sparkles size={24} className="absolute inset-0 m-auto text-[var(--gold)]" />
            </div>
          </div>
          <p className="text-gray-900 text-xl font-bold mb-2">{LOADING_STEPS[loadingStep]}</p>
          <p className="text-gray-500 text-sm">This usually takes 30-60 seconds</p>
          <div className="mt-8 flex gap-2">
            {LOADING_STEPS.map((_, i) => (
              <div key={i} className={`w-2 h-2 rounded-full transition-colors duration-500 ${i <= loadingStep ? 'bg-[var(--gold)]' : 'bg-gray-200'}`} />
            ))}
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push('/contracts')} className="text-gray-400 hover:text-gray-900">
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-gray-900 font-bold">{data.title || 'New Contract'}</h1>
            {/* Auto-save status indicator */}
            {contractId && !showHero && (
              <span className="flex items-center gap-1.5 text-xs text-gray-400">
                {autoSaveStatus === 'saving' && (
                  <><Loader2 size={12} className="animate-spin" /> Saving...</>
                )}
                {autoSaveStatus === 'saved' && lastSavedAt && (
                  <><Check size={12} className="text-green-400" /> Saved {formatTimeAgo(lastSavedAt)}</>
                )}
                {autoSaveStatus === 'error' && (
                  <><AlertCircle size={12} className="text-red-400" /> Save failed</>
                )}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {!showHero && (
              <>
                <button onClick={() => setShowPreview(true)} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-900 text-sm rounded-lg hover:bg-gray-200">
                  <Eye size={14} /> Preview
                </button>
                <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-900 text-sm rounded-lg hover:bg-gray-200">
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
                </button>
                <button onClick={handleSaveAsTemplate} disabled={savingTemplate} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-900 text-sm rounded-lg hover:bg-gray-200" title="Save as Template">
                  {savingTemplate ? <Loader2 size={14} className="animate-spin" /> : <BookmarkPlus size={14} />} Template
                </button>
                <button onClick={handlePublish} disabled={publishing} className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)]">
                  {publishing ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Publish
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {showHero ? (
        heroInputMode === 'chat' ? (
          <div className="px-6 pt-8 pb-20 max-w-2xl mx-auto">
            <BootsChatPanel
              mode="builder"
              documentType="contract"
              inline
              onGenerate={async (compiledNotes) => {
                setHeroInputMode('none');
                setGenerating(true);
                try {
                  const res = await fetch('/api/generate-contract', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ notes: compiledNotes }),
                  });
                  if (!res.ok) {
                    const err = await res.json().catch(() => ({ error: 'Generation failed' }));
                    if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
                    toast.error(err.error || 'Generation failed');
                    return;
                  }
                  const { id } = await res.json();
                  const outcome = await pollJobUntilDone(id);
                  if (outcome.error) { toast.error(outcome.error); return; }
                  if (outcome.result) {
                    applyGeneratedData(outcome.result as Partial<ContractData>);
                  }
                } finally {
                  setGenerating(false);
                }
              }}
              onSwitchToUpload={() => { setHeroInputMode('none'); fileInputRef.current?.click(); }}
              onSwitchToNotes={() => { setHeroInputMode('notes'); }}
            />
          </div>
        ) :
        /* ── HERO LANDING STATE ── */
        <div className="flex flex-col items-center px-6 pt-16 pb-20 max-w-2xl mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-[var(--gold)]/10 flex items-center justify-center mb-6">
            <Sparkles size={32} className="text-[var(--gold)]" />
          </div>
          <h2 className="text-gray-900 text-3xl font-bold mb-3 text-center">
            Create Your Contract
          </h2>
          <p className="text-gray-500 text-lg mb-10 text-center max-w-md">
            Upload a scope of work or RFP and your contract will be ready in{' '}
            <span className="text-[var(--gold)] font-semibold">60 seconds</span>
          </p>

          {/* Drop Zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`w-full border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-200 ${
              dragActive
                ? 'border-[var(--gold)] bg-[var(--gold)]/5 scale-[1.02]'
                : 'border-gray-300 hover:border-gray-400 hover:bg-gray-50'
            }`}
          >
            <FileUp size={40} className={`mx-auto mb-4 transition-colors ${dragActive ? 'text-[var(--gold)]' : 'text-gray-400'}`} />
            <p className={`text-lg font-semibold mb-1 transition-colors ${dragActive ? 'text-[var(--gold)]' : 'text-gray-700'}`}>
              {dragActive ? 'Drop your file here' : 'Drop PDF, DOCX, or TXT here'}
            </p>
            <p className="text-gray-500 text-sm">or click to browse</p>
          </div>

          {/* Divider */}
          <div className="flex items-center gap-4 my-8 w-full">
            <div className="flex-1 border-t border-gray-200" />
            <span className="text-gray-400 text-sm font-medium">or start from</span>
            <div className="flex-1 border-t border-gray-200" />
          </div>

          {/* Secondary Options */}
          <div className={`grid gap-3 w-full ${templates.length > 0 ? 'grid-cols-4' : 'grid-cols-3'}`}>
            <button
              onClick={() => setHeroInputMode('chat')}
              className="flex flex-col items-center gap-2 p-4 rounded-xl border border-gray-200 bg-white text-[var(--gold)] hover:bg-[var(--gold)]/5 hover:border-[var(--gold)]/40 transition-all"
            >
              <MessageSquare size={20} />
              <span className="text-xs font-semibold">Chat with Boots</span>
            </button>
            <button
              onClick={() => setHeroInputMode(heroInputMode === 'notes' ? 'none' : 'notes')}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all ${
                heroInputMode === 'notes'
                  ? 'border-[var(--gold)]/50 bg-[var(--gold)]/10 text-[var(--gold)]'
                  : 'border-gray-200 bg-white text-[var(--gold)] hover:bg-[var(--gold)]/5 hover:border-[var(--gold)]/40'
              }`}
            >
              <ClipboardList size={20} />
              <span className="text-xs font-semibold">Paste Scope Notes</span>
            </button>
            {templates.length > 0 && (
              <div className="relative">
                <select
                  defaultValue=""
                  onChange={(e) => handleLoadTemplate(e.target.value)}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                >
                  <option value="">Select template...</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
                <div className="flex flex-col items-center gap-2 p-4 rounded-xl border border-gray-200 bg-white text-[var(--gold)] hover:bg-[var(--gold)]/5 hover:border-[var(--gold)]/40 transition-all cursor-pointer h-full justify-center">
                  <BookmarkPlus size={20} />
                  <span className="text-xs font-semibold">Template</span>
                </div>
              </div>
            )}
            <button
              onClick={() => setShowHero(false)}
              className="flex flex-col items-center gap-2 p-4 rounded-xl border border-gray-200 bg-white text-[var(--gold)] hover:bg-[var(--gold)]/5 hover:border-[var(--gold)]/40 transition-all"
            >
              <Send size={20} />
              <span className="text-xs font-semibold">Start Blank</span>
            </button>
          </div>

          {/* Expandable: Scope Notes */}
          {heroInputMode === 'notes' && (
            <div className="w-full mt-6 space-y-3">
              <textarea
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30 min-h-[180px] resize-y"
                value={scopeNotes}
                onChange={(e) => setScopeNotes(e.target.value)}
                placeholder="Paste your scope of work, project requirements, RFP content, or meeting notes..."
                autoFocus
              />
              <button
                onClick={handleGenerateFromNotes}
                disabled={generating || !scopeNotes.trim()}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-xl hover:bg-[var(--gold-dark)] disabled:opacity-50 transition-all"
              >
                {generating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                Generate Contract
              </button>
            </div>
          )}
        </div>
      ) : (
        /* ── EDITOR STATE ── */
        <div className="max-w-3xl mx-auto px-6 py-8">
          {/* Collapsible AI Generation Tools */}
          <button
            onClick={() => setShowAITools(!showAITools)}
            className="flex items-center justify-between px-3 py-2.5 mb-4 bg-gray-50 hover:bg-gray-100 rounded-lg text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors w-full max-w-xs"
          >
            <span className="flex items-center gap-2">
              <Sparkles size={14} className="text-[var(--gold)]" />
              AI Generation Tools
            </span>
            {showAITools ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>

          {showAITools && (
            <div className="mb-6 pb-6 border-b border-gray-100 max-w-md space-y-4">
              {templates.length > 0 && (
                <div>
                  <label className={labelClass}>Load Template</label>
                  <select className={inputClass} defaultValue="" onChange={(e) => handleLoadTemplate(e.target.value)}>
                    <option value="">Select a template...</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className={labelClass}>Upload Document</label>
                <label className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 ${uploading ? 'opacity-50' : 'hover:opacity-90 cursor-pointer'} bg-gray-100 text-gray-900 font-bold text-sm rounded-lg transition-opacity`}>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    onChange={handleFileUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                  {uploading ? <Loader2 size={14} className="animate-spin" /> : <FileUp size={14} />}
                  {uploading ? 'Processing...' : 'Upload PDF, DOCX, or TXT'}
                </label>
              </div>
              <div>
                <label className={labelClass}>Scope Notes</label>
                <textarea
                  className={`${textareaClass} min-h-[120px] text-xs`}
                  value={scopeNotes}
                  onChange={(e) => setScopeNotes(e.target.value)}
                  placeholder="Paste scope notes or project requirements..."
                />
                <button
                  onClick={handleGenerateFromNotes}
                  disabled={generating || !scopeNotes.trim()}
                  className="w-full mt-2 flex items-center justify-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] disabled:opacity-50"
                >
                  {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  {generating ? 'Generating...' : 'Generate from Notes'}
                </button>
              </div>
            </div>
          )}

          <div className="flex gap-1 mb-6 flex-wrap">
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  tab === t
                    ? 'bg-[var(--gold)] text-[var(--navy)]'
                    : 'bg-gray-50 text-gray-700 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="max-w-2xl">{renderTabContent()}</div>
        </div>
      )}
    </div>
  );
}
