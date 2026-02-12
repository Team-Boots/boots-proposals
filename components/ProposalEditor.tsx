'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Eye, Send, Upload, Loader2, ArrowLeft, Globe, ImageIcon, BookmarkPlus, FileUp, FileText, ClipboardList, ChevronDown, ChevronRight, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { createBrowserClient } from '@supabase/ssr';
import ProposalRenderer from './ProposalRenderer';
import type { ProposalData, ProposalRecord, ClientRecord, ProposalImages, TemplateRecord } from '@/lib/types';
import { recordToProposal } from '@/lib/types';
import { BRAND } from '@/config/brand';
import { pollJobUntilDone } from '@/lib/jobs';

const MAX_FILE_SIZE_MB = 25;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const TABS = [
  'Cover',
  'Summary',
  'Problem',
  'Features',
  'Architecture',
  'Tech Stack',
  'Timeline',
  'Pricing',
  'About',
  'Next Steps',
] as const;

type Tab = (typeof TABS)[number];

const LOADING_STEPS = [
  'Uploading document...',
  'Reading your document...',
  'Extracting key details...',
  'Crafting your proposal...',
  'Adding finishing touches...',
];

interface Props {
  initial?: ProposalRecord;
}

function emptyProposal(): ProposalData {
  return {
    project_name: '',
    client_name: '',
    subtitle: '',
    prepared_for: '',
    cover_footer_text: BRAND.proposal.coverFooter,
    date: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    version: '1.0',
    client_id: undefined,
    images: {},
    executive_summary: { overview_paragraphs: [''], cards: [] },
    problem_section: { title: 'Why This Matters', paragraphs: [''] },
    features: { intro: '', items: [] },
    architecture: { intro: '', rows: [], note: 'Full interactive architecture diagram available in supplementary materials' },
    tech_stack: [],
    timeline: [],
    pricing: { intro: '', rows: [], total_label: 'Total Project Investment', total_amount: '', notes: [] },
    about_section: {
      paragraphs: [...BRAND.proposal.aboutParagraphs],
      stats: [...BRAND.proposal.aboutStats],
    },
    next_steps: {
      steps: [...BRAND.proposal.nextSteps],
      footer: BRAND.proposal.nextStepsFooter,
    },
  };
}

function ImagePreview({ url, label }: { url: string; label: string }) {
  if (!url) return null;
  return (
    <div className="mt-2 rounded-lg overflow-hidden border border-white/10">
      <img
        src={url}
        alt={label}
        className="w-full h-32 object-cover"
        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
      />
    </div>
  );
}

export default function ProposalEditor({ initial }: Props) {
  const router = useRouter();
  const [data, setData] = useState<ProposalData>(initial ? recordToProposal(initial) : emptyProposal());
  const [proposalId, setProposalId] = useState<string | null>(initial?.id ?? null);
  const [tab, setTab] = useState<Tab>('Cover');
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notes, setNotes] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [readme, setReadme] = useState('');
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [documentUrl, setDocumentUrl] = useState<string | null>(initial?.document_url ?? null);
  const [showNewClient, setShowNewClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientLocation, setNewClientLocation] = useState('');
  const [creatingClient, setCreatingClient] = useState(false);

  // Hero UX state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showHero, setShowHero] = useState(() => !initial && !data.project_name?.trim());
  const [heroInputMode, setHeroInputMode] = useState<'none' | 'notes' | 'readme'>('none');
  const [dragActive, setDragActive] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [showAITools, setShowAITools] = useState(false);
  const isProcessing = uploading || generating || parsing;

  useEffect(() => {
    fetch('/api/clients')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setClients(data))
      .catch(() => {});
    fetch('/api/templates?type=proposal')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setTemplates(data);
      })
      .catch((err) => console.error('Failed to fetch templates:', err));
  }, []);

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

  const update = useCallback(<K extends keyof ProposalData>(key: K, value: ProposalData[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
  }, []);

  const updateImage = useCallback((key: keyof ProposalImages, value: string) => {
    setData((prev) => ({
      ...prev,
      images: { ...prev.images, [key]: value },
    }));
  }, []);

  function handleClientSelect(clientId: string) {
    if (clientId === '__new__') {
      setShowNewClient(true);
      return;
    }
    setShowNewClient(false);
    if (!clientId) {
      update('client_id', undefined);
      return;
    }
    const client = clients.find((c) => c.id === clientId);
    if (client) {
      setData((prev) => ({
        ...prev,
        client_id: client.id,
        client_name: client.name,
        prepared_for: client.name,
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
          prepared_for: created.name,
        }));
        setNewClientName('');
        setNewClientLocation('');
        setShowNewClient(false);
      }
    } finally {
      setCreatingClient(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    const payload = { ...data, document_url: documentUrl };
    try {
      if (proposalId) {
        await fetch(`/api/proposals/${proposalId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        const res = await fetch('/api/proposals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) return;
        const created = await res.json();
        setProposalId(created.id);
        window.history.replaceState(null, '', `/edit/${created.id}`);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    if (!proposalId) {
      await handleSave();
    }
    if (!proposalId) return;

    setPublishing(true);
    try {
      const res = await fetch(`/api/proposals/${proposalId}/publish`, { method: 'POST' });
      if (!res.ok) return;
      const result = await res.json();
      if (result.slug) {
        window.open(`/p/${result.slug}`, '_blank');
      }
    } finally {
      setPublishing(false);
    }
  }

  async function handleParseReadme() {
    if (!readme.trim()) return;
    setParsing(true);
    try {
      const res = await fetch('/api/parse-readme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ readme }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: 'Request failed' }));
        if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(errBody.error || 'Parse failed');
        return;
      }
      const { id } = await res.json();
      const { result: parsed, error } = await pollJobUntilDone(id);
      if (error) { toast.error(error); return; }
      if (!parsed) return;
      // Merge parsed data, keeping defaults for about/next_steps if not provided
      setData((prev) => ({
        ...prev,
        ...parsed,
        about_section: (parsed.about_section as typeof prev.about_section) || prev.about_section,
        next_steps: (parsed.next_steps as typeof prev.next_steps) || prev.next_steps,
        client_id: prev.client_id,
        images: prev.images,
      }));
      setShowHero(false);
      setTab('Cover');
    } finally {
      setParsing(false);
    }
  }

  async function fetchGenerateProposal(inputNotes: string): Promise<Record<string, unknown> | null> {
    const createRes = await fetch('/api/generate-proposal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: inputNotes }),
    });
    if (!createRes.ok) {
      const err = await createRes.json().catch(() => ({ error: 'Request failed' }));
      if (createRes.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return null; }
      toast.error(err.error || 'Generation failed');
      return null;
    }
    const { id } = await createRes.json();
    const { result, error } = await pollJobUntilDone(id);
    if (error) { toast.error(error); return null; }
    return result ?? null;
  }

  async function handleGenerateFromNotes() {
    if (!notes.trim()) return;
    setGenerating(true);
    try {
      const parsed = await fetchGenerateProposal(notes);
      if (!parsed) return;
      setData((prev) => ({
        ...prev,
        ...parsed,
        about_section: (parsed.about_section as typeof prev.about_section) || prev.about_section,
        next_steps: (parsed.next_steps as typeof prev.next_steps) || prev.next_steps,
        client_id: prev.client_id,
        images: prev.images,
      }));
      setShowHero(false);
      setTab('Cover');
    } finally {
      setGenerating(false);
    }
  }

  async function processFile(file: File) {
    // Client-side file size validation
    if (file.size > MAX_FILE_SIZE_BYTES) {
      toast.error(`File is too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum size is ${MAX_FILE_SIZE_MB}MB.`);
      return;
    }

    const isPdf = file.name.toLowerCase().endsWith('.pdf');
    setUploading(true);
    try {
      // Step 1: Upload file to Supabase Storage from browser
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      );
      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `uploads/${timestamp}_${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(storagePath, file, {
          contentType: file.type || 'application/octet-stream',
          upsert: false,
        });

      if (uploadError) {
        toast.error(uploadError.message || 'Upload failed');
        return;
      }

      setDocumentUrl(storagePath);

      // Step 2: Create extract_text job via API
      const extractRes = await fetch('/api/extract-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storage_path: storagePath, filename: file.name }),
      });
      if (!extractRes.ok) {
        const errBody = await extractRes.json().catch(() => ({ error: 'Request failed' }));
        if (extractRes.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(errBody.error || 'Text extraction failed');
        return;
      }

      // Step 3: Poll for extracted text
      const { id: extractJobId } = await extractRes.json();
      const { result: extracted, error: extractError } = await pollJobUntilDone(extractJobId);
      if (extractError) { toast.error(extractError); return; }
      if (!extracted) return;

      const extractedText = extracted.text as string;

      if (isPdf) {
        // Step 4a: PDF → generate proposal from extracted text
        setUploading(false);
        setGenerating(true);
        const parsed = await fetchGenerateProposal(extractedText);
        if (!parsed) return;
        setData((prev) => ({
          ...prev,
          ...parsed,
          about_section: (parsed.about_section as typeof prev.about_section) || prev.about_section,
          next_steps: (parsed.next_steps as typeof prev.next_steps) || prev.next_steps,
          client_id: prev.client_id,
          images: prev.images,
        }));
        setShowHero(false);
        setTab('Cover');
      } else {
        // Step 4b: DOCX/TXT → populate notes textarea
        setNotes(extractedText);
        if (showHero) setHeroInputMode('notes');
      }
    } catch (err) {
      console.error('File upload failed:', err);
      toast.error('Failed to process file. Please try again.');
    } finally {
      setUploading(false);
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
          description: data.subtitle || '',
          type: 'proposal',
          data: { ...data, project_name: '', client_name: '', prepared_for: '', client_id: undefined, date: '', subtitle: '' },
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
    const tplData = tpl.data as ProposalData;
    setData((prev) => ({
      ...tplData,
      project_name: prev.project_name || tplData.project_name,
      client_name: prev.client_name || tplData.client_name,
      prepared_for: prev.prepared_for || tplData.prepared_for,
      client_id: prev.client_id || tplData.client_id,
      date: prev.date || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      images: prev.images || {},
    }));
    setShowHero(false);
    setTab('Cover');
  }

  const inputClass = 'w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm placeholder:text-white/20 focus:outline-none focus:border-[var(--gold)]/50';
  const textareaClass = `${inputClass} min-h-[100px] resize-y`;
  const labelClass = 'block text-xs font-semibold text-white/50 uppercase tracking-wider mb-1';

  function renderTabContent() {
    switch (tab) {
      case 'Cover':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Client</label>
              <select
                className={inputClass}
                value={data.client_id || ''}
                onChange={(e) => handleClientSelect(e.target.value)}
              >
                <option value="">No client linked</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}{c.location ? ` - ${c.location}` : ''}</option>
                ))}
                <option value="__new__">+ New Client</option>
              </select>
              {showNewClient && (
                <div className="mt-2 p-3 bg-white/5 border border-[var(--gold)]/20 rounded-lg space-y-2">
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
                      className="px-3 py-2 bg-white/10 text-white/60 text-xs rounded-lg hover:bg-white/20"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div>
              <label className={labelClass}>Project Name</label>
              <input className={inputClass} value={data.project_name} onChange={(e) => update('project_name', e.target.value)} placeholder="ASK Buddy" />
            </div>
            <div>
              <label className={labelClass}>Client Name</label>
              <input className={inputClass} value={data.client_name} onChange={(e) => update('client_name', e.target.value)} placeholder="Client Corp" />
            </div>
            <div>
              <label className={labelClass}>Subtitle</label>
              <textarea className={textareaClass} value={data.subtitle} onChange={(e) => update('subtitle', e.target.value)} placeholder="One-sentence project description" />
            </div>
            <div>
              <label className={labelClass}>Prepared For</label>
              <input className={inputClass} value={data.prepared_for} onChange={(e) => update('prepared_for', e.target.value)} placeholder="Client / Organization" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Date</label>
                <input className={inputClass} value={data.date} onChange={(e) => update('date', e.target.value)} />
              </div>
              <div>
                <label className={labelClass}>Version</label>
                <input className={inputClass} value={data.version} onChange={(e) => update('version', e.target.value)} />
              </div>
            </div>
            <div>
              <label className={labelClass}>Footer Text</label>
              <input className={inputClass} value={data.cover_footer_text} onChange={(e) => update('cover_footer_text', e.target.value)} />
            </div>
            <div>
              <label className={labelClass}>
                <ImageIcon size={12} className="inline mr-1" />
                Hero Image URL (optional)
              </label>
              <input className={inputClass} value={data.images?.cover || ''} onChange={(e) => updateImage('cover', e.target.value)} placeholder="https://..." />
              <ImagePreview url={data.images?.cover || ''} label="Cover hero" />
            </div>
          </div>
        );

      case 'Summary':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Overview Paragraphs (HTML allowed)</label>
              {data.executive_summary.overview_paragraphs.map((p, i) => (
                <textarea key={i} className={`${textareaClass} mb-2`} value={p}
                  onChange={(e) => {
                    const paras = [...data.executive_summary.overview_paragraphs];
                    paras[i] = e.target.value;
                    update('executive_summary', { ...data.executive_summary, overview_paragraphs: paras });
                  }}
                />
              ))}
              <button className="text-xs text-[var(--gold)] hover:underline"
                onClick={() => update('executive_summary', { ...data.executive_summary, overview_paragraphs: [...data.executive_summary.overview_paragraphs, ''] })}>
                + Add paragraph
              </button>
            </div>
            <div>
              <label className={labelClass}>Summary Cards</label>
              {data.executive_summary.cards.map((card, i) => (
                <div key={i} className="bg-white/5 p-3 rounded-lg mb-2 space-y-2">
                  <div className="flex gap-2">
                    <select className={`${inputClass} w-32`} value={card.icon}
                      onChange={(e) => {
                        const cards = [...data.executive_summary.cards];
                        cards[i] = { ...card, icon: e.target.value };
                        update('executive_summary', { ...data.executive_summary, cards });
                      }}>
                      {['chat','map-pin','target','smartphone','activity','server','user','send','shield','zap','database','code','globe','settings'].map(ic => (
                        <option key={ic} value={ic}>{ic}</option>
                      ))}
                    </select>
                    <input className={`${inputClass} flex-1`} value={card.title} placeholder="Card title"
                      onChange={(e) => {
                        const cards = [...data.executive_summary.cards];
                        cards[i] = { ...card, title: e.target.value };
                        update('executive_summary', { ...data.executive_summary, cards });
                      }} />
                    <button className="text-red-400/50 hover:text-red-400 text-xs px-2"
                      onClick={() => {
                        const cards = data.executive_summary.cards.filter((_, j) => j !== i);
                        update('executive_summary', { ...data.executive_summary, cards });
                      }}>Remove</button>
                  </div>
                  <textarea className={textareaClass} value={card.text} placeholder="Card description"
                    onChange={(e) => {
                      const cards = [...data.executive_summary.cards];
                      cards[i] = { ...card, text: e.target.value };
                      update('executive_summary', { ...data.executive_summary, cards });
                    }} />
                </div>
              ))}
              <button className="text-xs text-[var(--gold)] hover:underline"
                onClick={() => update('executive_summary', { ...data.executive_summary, cards: [...data.executive_summary.cards, { icon: 'zap', title: '', text: '' }] })}>
                + Add card
              </button>
            </div>
          </div>
        );

      case 'Problem':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Section Title</label>
              <input className={inputClass} value={data.problem_section.title}
                onChange={(e) => update('problem_section', { ...data.problem_section, title: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Paragraphs</label>
              {data.problem_section.paragraphs.map((p, i) => (
                <textarea key={i} className={`${textareaClass} mb-2`} value={p}
                  onChange={(e) => {
                    const paras = [...data.problem_section.paragraphs];
                    paras[i] = e.target.value;
                    update('problem_section', { ...data.problem_section, paragraphs: paras });
                  }} />
              ))}
              <button className="text-xs text-[var(--gold)] hover:underline"
                onClick={() => update('problem_section', { ...data.problem_section, paragraphs: [...data.problem_section.paragraphs, ''] })}>
                + Add paragraph
              </button>
            </div>
          </div>
        );

      case 'Features':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Intro Text</label>
              <textarea className={textareaClass} value={data.features.intro}
                onChange={(e) => update('features', { ...data.features, intro: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Feature Cards</label>
              {data.features.items.map((f, i) => (
                <div key={i} className="bg-white/5 p-3 rounded-lg mb-2 space-y-2">
                  <div className="flex gap-2">
                    <input className={`${inputClass} flex-1`} value={f.title} placeholder="Feature title"
                      onChange={(e) => {
                        const items = [...data.features.items];
                        items[i] = { ...f, title: e.target.value };
                        update('features', { ...data.features, items });
                      }} />
                    <button className="text-red-400/50 hover:text-red-400 text-xs px-2"
                      onClick={() => update('features', { ...data.features, items: data.features.items.filter((_, j) => j !== i) })}>
                      Remove
                    </button>
                  </div>
                  <textarea className={textareaClass} value={f.text} placeholder="Feature description"
                    onChange={(e) => {
                      const items = [...data.features.items];
                      items[i] = { ...f, text: e.target.value };
                      update('features', { ...data.features, items });
                    }} />
                </div>
              ))}
              <button className="text-xs text-[var(--gold)] hover:underline"
                onClick={() => update('features', { ...data.features, items: [...data.features.items, { title: '', text: '' }] })}>
                + Add feature
              </button>
            </div>
          </div>
        );

      case 'Architecture':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Intro</label>
              <textarea className={textareaClass} value={data.architecture.intro}
                onChange={(e) => update('architecture', { ...data.architecture, intro: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Architecture Rows (JSON)</label>
              <textarea className={`${textareaClass} min-h-[200px] font-mono text-xs`}
                value={JSON.stringify(data.architecture.rows, null, 2)}
                onChange={(e) => {
                  try {
                    const rows = JSON.parse(e.target.value);
                    update('architecture', { ...data.architecture, rows });
                  } catch { /* invalid JSON, ignore */ }
                }} />
            </div>
            <div>
              <label className={labelClass}>Note</label>
              <input className={inputClass} value={data.architecture.note}
                onChange={(e) => update('architecture', { ...data.architecture, note: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>
                <ImageIcon size={12} className="inline mr-1" />
                Diagram Image URL (optional)
              </label>
              <input className={inputClass} value={data.images?.architecture || ''} onChange={(e) => updateImage('architecture', e.target.value)} placeholder="https://..." />
              <ImagePreview url={data.images?.architecture || ''} label="Architecture diagram" />
            </div>
          </div>
        );

      case 'Tech Stack':
        return (
          <div className="space-y-4">
            <label className={labelClass}>Technologies</label>
            {data.tech_stack.map((t, i) => (
              <div key={i} className="flex gap-2 mb-2">
                <input className={`${inputClass} flex-1`} value={t.name} placeholder="Technology name"
                  onChange={(e) => {
                    const stack = [...data.tech_stack];
                    stack[i] = { ...t, name: e.target.value };
                    update('tech_stack', stack);
                  }} />
                <input className={`${inputClass} flex-1`} value={t.role} placeholder="Role"
                  onChange={(e) => {
                    const stack = [...data.tech_stack];
                    stack[i] = { ...t, role: e.target.value };
                    update('tech_stack', stack);
                  }} />
                <button className="text-red-400/50 hover:text-red-400 text-xs px-2"
                  onClick={() => update('tech_stack', data.tech_stack.filter((_, j) => j !== i))}>
                  &times;
                </button>
              </div>
            ))}
            <button className="text-xs text-[var(--gold)] hover:underline"
              onClick={() => update('tech_stack', [...data.tech_stack, { name: '', role: '' }])}>
              + Add technology
            </button>
          </div>
        );

      case 'Timeline':
        return (
          <div className="space-y-4">
            <label className={labelClass}>Timeline Phases (JSON)</label>
            <textarea className={`${textareaClass} min-h-[300px] font-mono text-xs`}
              value={JSON.stringify(data.timeline, null, 2)}
              onChange={(e) => {
                try {
                  update('timeline', JSON.parse(e.target.value));
                } catch { /* invalid JSON */ }
              }} />
          </div>
        );

      case 'Pricing':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Intro</label>
              <textarea className={textareaClass} value={data.pricing.intro}
                onChange={(e) => update('pricing', { ...data.pricing, intro: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Pricing Rows</label>
              {data.pricing.rows.map((row, i) => (
                <div key={i} className="bg-white/5 p-3 rounded-lg mb-2 space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <input className={inputClass} value={row.phase} placeholder="Phase name"
                      onChange={(e) => {
                        const rows = [...data.pricing.rows];
                        rows[i] = { ...row, phase: e.target.value };
                        update('pricing', { ...data.pricing, rows });
                      }} />
                    <input className={inputClass} value={row.includes} placeholder="What's included"
                      onChange={(e) => {
                        const rows = [...data.pricing.rows];
                        rows[i] = { ...row, includes: e.target.value };
                        update('pricing', { ...data.pricing, rows });
                      }} />
                    <div className="flex gap-2">
                      <input className={`${inputClass} flex-1`} value={row.amount} placeholder="$X,XXX"
                        onChange={(e) => {
                          const rows = [...data.pricing.rows];
                          rows[i] = { ...row, amount: e.target.value };
                          update('pricing', { ...data.pricing, rows });
                        }} />
                      <button className="text-red-400/50 hover:text-red-400 text-xs px-2"
                        onClick={() => update('pricing', { ...data.pricing, rows: data.pricing.rows.filter((_, j) => j !== i) })}>
                        &times;
                      </button>
                    </div>
                  </div>
                  <input className={inputClass} value={row.note || ''} placeholder="Note (optional)"
                    onChange={(e) => {
                      const rows = [...data.pricing.rows];
                      rows[i] = { ...row, note: e.target.value };
                      update('pricing', { ...data.pricing, rows });
                    }} />
                </div>
              ))}
              <button className="text-xs text-[var(--gold)] hover:underline"
                onClick={() => update('pricing', { ...data.pricing, rows: [...data.pricing.rows, { phase: '', includes: '', amount: '', note: '' }] })}>
                + Add row
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Total Label</label>
                <input className={inputClass} value={data.pricing.total_label}
                  onChange={(e) => update('pricing', { ...data.pricing, total_label: e.target.value })} />
              </div>
              <div>
                <label className={labelClass}>Total Amount</label>
                <input className={inputClass} value={data.pricing.total_amount}
                  onChange={(e) => update('pricing', { ...data.pricing, total_amount: e.target.value })} />
              </div>
            </div>
            <div>
              <label className={labelClass}>Notes (HTML)</label>
              {data.pricing.notes.map((note, i) => (
                <textarea key={i} className={`${textareaClass} mb-2`} value={note}
                  onChange={(e) => {
                    const notes = [...data.pricing.notes];
                    notes[i] = e.target.value;
                    update('pricing', { ...data.pricing, notes });
                  }} />
              ))}
              <button className="text-xs text-[var(--gold)] hover:underline"
                onClick={() => update('pricing', { ...data.pricing, notes: [...data.pricing.notes, ''] })}>
                + Add note
              </button>
            </div>
          </div>
        );

      case 'About':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Paragraphs</label>
              {data.about_section.paragraphs.map((p, i) => (
                <textarea key={i} className={`${textareaClass} mb-2`} value={p}
                  onChange={(e) => {
                    const paras = [...data.about_section.paragraphs];
                    paras[i] = e.target.value;
                    update('about_section', { ...data.about_section, paragraphs: paras });
                  }} />
              ))}
            </div>
            <div>
              <label className={labelClass}>Stats</label>
              {data.about_section.stats.map((s, i) => (
                <div key={i} className="flex gap-2 mb-2">
                  <input className={`${inputClass} w-24`} value={s.number} placeholder="Value"
                    onChange={(e) => {
                      const stats = [...data.about_section.stats];
                      stats[i] = { ...s, number: e.target.value };
                      update('about_section', { ...data.about_section, stats });
                    }} />
                  <input className={`${inputClass} flex-1`} value={s.label} placeholder="Label"
                    onChange={(e) => {
                      const stats = [...data.about_section.stats];
                      stats[i] = { ...s, label: e.target.value };
                      update('about_section', { ...data.about_section, stats });
                    }} />
                </div>
              ))}
            </div>
            <div>
              <label className={labelClass}>
                <ImageIcon size={12} className="inline mr-1" />
                Team Photo URL (optional)
              </label>
              <input className={inputClass} value={data.images?.about || ''} onChange={(e) => updateImage('about', e.target.value)} placeholder="https://..." />
              <ImagePreview url={data.images?.about || ''} label="Team photo" />
            </div>
          </div>
        );

      case 'Next Steps':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelClass}>Steps</label>
              {data.next_steps.steps.map((step, i) => (
                <div key={i} className="bg-white/5 p-3 rounded-lg mb-2 space-y-2">
                  <input className={inputClass} value={step.title} placeholder="Step title"
                    onChange={(e) => {
                      const steps = [...data.next_steps.steps];
                      steps[i] = { ...step, title: e.target.value };
                      update('next_steps', { ...data.next_steps, steps });
                    }} />
                  <textarea className={textareaClass} value={step.text} placeholder="Step description"
                    onChange={(e) => {
                      const steps = [...data.next_steps.steps];
                      steps[i] = { ...step, text: e.target.value };
                      update('next_steps', { ...data.next_steps, steps });
                    }} />
                </div>
              ))}
            </div>
            <div>
              <label className={labelClass}>Footer</label>
              <textarea className={textareaClass} value={data.next_steps.footer}
                onChange={(e) => update('next_steps', { ...data.next_steps, footer: e.target.value })} />
            </div>
          </div>
        );
    }
  }

  if (showPreview) {
    return (
      <div>
        <div className="fixed top-0 left-0 right-0 bg-[var(--navy)] border-b border-white/10 px-6 py-3 z-50 flex items-center justify-between">
          <button onClick={() => setShowPreview(false)} className="flex items-center gap-2 text-white/60 hover:text-white text-sm">
            <ArrowLeft size={16} /> Back to Editor
          </button>
          <div className="flex gap-2">
            <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-white/10 text-white text-sm rounded-lg hover:bg-white/20">
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
            </button>
            <button onClick={handlePublish} disabled={publishing} className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)]">
              {publishing ? <Loader2 size={14} className="animate-spin" /> : <Globe size={14} />} Publish
            </button>
          </div>
        </div>
        <div className="pt-14">
          <ProposalRenderer data={data} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--navy)]">
      {/* Hidden file input for hero + editor */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.md"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Loading Overlay */}
      {isProcessing && (
        <div className="fixed inset-0 z-50 bg-[var(--navy)]/95 backdrop-blur-sm flex flex-col items-center justify-center">
          <div className="mb-8">
            <div className="relative w-20 h-20">
              <div className="absolute inset-0 rounded-full border-4 border-white/10 border-t-[var(--gold)] animate-spin" />
              <Sparkles size={24} className="absolute inset-0 m-auto text-[var(--gold)]" />
            </div>
          </div>
          <p className="text-white text-xl font-bold mb-2">{LOADING_STEPS[loadingStep]}</p>
          <p className="text-white/40 text-sm">This usually takes 30-60 seconds</p>
          <div className="mt-8 flex gap-2">
            {LOADING_STEPS.map((_, i) => (
              <div key={i} className={`w-2 h-2 rounded-full transition-colors duration-500 ${i <= loadingStep ? 'bg-[var(--gold)]' : 'bg-white/20'}`} />
            ))}
          </div>
        </div>
      )}

      {/* Header */}
      <header className="border-b border-white/10 px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push('/')} className="text-white/40 hover:text-white">
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-white font-bold">{data.project_name || 'New Proposal'}</h1>
          </div>
          <div className="flex items-center gap-2">
            {!showHero && (
              <>
                <button onClick={() => setShowPreview(true)} className="flex items-center gap-2 px-4 py-2 bg-white/10 text-white text-sm rounded-lg hover:bg-white/20">
                  <Eye size={14} /> Preview
                </button>
                <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-white/10 text-white text-sm rounded-lg hover:bg-white/20">
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
                </button>
                <button onClick={handleSaveAsTemplate} disabled={savingTemplate} className="flex items-center gap-2 px-4 py-2 bg-white/10 text-white text-sm rounded-lg hover:bg-white/20" title="Save as Template">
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
        /* ── HERO LANDING STATE ── */
        <div className="flex flex-col items-center px-6 pt-16 pb-20 max-w-2xl mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-[var(--gold)]/10 flex items-center justify-center mb-6">
            <Sparkles size={32} className="text-[var(--gold)]" />
          </div>
          <h2 className="text-white text-3xl font-bold mb-3 text-center">
            Create Your Proposal
          </h2>
          <p className="text-white/50 text-lg mb-10 text-center max-w-md">
            Upload a document and your proposal will be ready in{' '}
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
                : 'border-white/20 hover:border-white/40 hover:bg-white/[0.02]'
            }`}
          >
            <FileUp size={40} className={`mx-auto mb-4 transition-colors ${dragActive ? 'text-[var(--gold)]' : 'text-white/30'}`} />
            <p className={`text-lg font-semibold mb-1 transition-colors ${dragActive ? 'text-[var(--gold)]' : 'text-white/70'}`}>
              {dragActive ? 'Drop your file here' : 'Drop PDF, DOCX, or TXT here'}
            </p>
            <p className="text-white/30 text-sm">or click to browse</p>
            <p className="text-white/20 text-xs mt-2">Max file size: {MAX_FILE_SIZE_MB}MB</p>
          </div>

          {/* Divider */}
          <div className="flex items-center gap-4 my-8 w-full">
            <div className="flex-1 border-t border-white/10" />
            <span className="text-white/30 text-sm font-medium">or start from</span>
            <div className="flex-1 border-t border-white/10" />
          </div>

          {/* Secondary Options */}
          <div className={`grid gap-3 w-full ${templates.length > 0 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
            <button
              onClick={() => setHeroInputMode(heroInputMode === 'notes' ? 'none' : 'notes')}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all ${
                heroInputMode === 'notes'
                  ? 'border-[var(--gold)]/50 bg-[var(--gold)]/10 text-[var(--gold)]'
                  : 'border-[var(--gold)]/20 bg-white/5 text-[var(--gold)] hover:bg-[var(--gold)]/5 hover:border-[var(--gold)]/40'
              }`}
            >
              <ClipboardList size={20} />
              <span className="text-xs font-semibold">Meeting Notes</span>
            </button>
            <button
              onClick={() => setHeroInputMode(heroInputMode === 'readme' ? 'none' : 'readme')}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-all ${
                heroInputMode === 'readme'
                  ? 'border-[var(--gold)]/50 bg-[var(--gold)]/10 text-[var(--gold)]'
                  : 'border-[var(--gold)]/20 bg-white/5 text-[var(--gold)] hover:bg-[var(--gold)]/5 hover:border-[var(--gold)]/40'
              }`}
            >
              <FileText size={20} />
              <span className="text-xs font-semibold">README / Docs</span>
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
                <div className="flex flex-col items-center gap-2 p-4 rounded-xl border border-[var(--gold)]/20 bg-white/5 text-[var(--gold)] hover:bg-[var(--gold)]/5 hover:border-[var(--gold)]/40 transition-all cursor-pointer h-full justify-center">
                  <BookmarkPlus size={20} />
                  <span className="text-xs font-semibold">Template</span>
                </div>
              </div>
            )}
            <button
              onClick={() => setShowHero(false)}
              className="flex flex-col items-center gap-2 p-4 rounded-xl border border-[var(--gold)]/20 bg-white/5 text-[var(--gold)] hover:bg-[var(--gold)]/5 hover:border-[var(--gold)]/40 transition-all"
            >
              <Send size={20} />
              <span className="text-xs font-semibold">Start Blank</span>
            </button>
          </div>

          {/* Expandable: Meeting Notes */}
          {heroInputMode === 'notes' && (
            <div className="w-full mt-6 space-y-3">
              <textarea
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-white/20 focus:outline-none focus:border-[var(--gold)]/50 min-h-[180px] resize-y"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Paste your meeting notes, call transcript, bullet points, or project description..."
                autoFocus
              />
              <button
                onClick={handleGenerateFromNotes}
                disabled={generating || !notes.trim()}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-xl hover:bg-[var(--gold-dark)] disabled:opacity-50 transition-all"
              >
                {generating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                Generate Proposal
              </button>
            </div>
          )}

          {/* Expandable: README */}
          {heroInputMode === 'readme' && (
            <div className="w-full mt-6 space-y-3">
              <textarea
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-mono placeholder:text-white/20 focus:outline-none focus:border-[var(--gold)]/50 min-h-[180px] resize-y"
                value={readme}
                onChange={(e) => setReadme(e.target.value)}
                placeholder="Paste your project README.md here..."
                autoFocus
              />
              <button
                onClick={handleParseReadme}
                disabled={parsing || !readme.trim()}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-xl hover:bg-[var(--gold-dark)] disabled:opacity-50 transition-all"
              >
                {parsing ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                Parse & Generate Proposal
              </button>
            </div>
          )}
        </div>
      ) : (
        /* ── EDITOR STATE ── */
        <div className="flex">
          {/* Sidebar */}
          <div className="w-80 border-r border-white/10 p-4 flex-shrink-0 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 57px)' }}>
            {/* Collapsible AI Generation Tools */}
            <button
              onClick={() => setShowAITools(!showAITools)}
              className="w-full flex items-center justify-between px-3 py-2.5 mb-4 bg-white/5 hover:bg-white/10 rounded-lg text-sm font-semibold text-white/60 hover:text-white transition-colors"
            >
              <span className="flex items-center gap-2">
                <Sparkles size={14} className="text-[var(--gold)]" />
                AI Generation Tools
              </span>
              {showAITools ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>

            {showAITools && (
              <div className="mb-6 pb-6 border-b border-white/10 space-y-4">
                {templates.length > 0 && (
                  <div>
                    <label className={labelClass}>Load Template</label>
                    <select
                      className={inputClass}
                      defaultValue=""
                      onChange={(e) => handleLoadTemplate(e.target.value)}
                    >
                      <option value="">Select a template...</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className={labelClass}>Upload Document</label>
                  <label className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 ${uploading ? 'opacity-50' : 'hover:opacity-90 cursor-pointer'} bg-white/10 text-white font-bold text-sm rounded-lg transition-opacity`}>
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
                  <p className="text-[10px] text-white/30 mt-1">PDFs generate proposals instantly</p>
                </div>
                <div>
                  <label className={labelClass}>Paste README</label>
                  <textarea
                    className={`${textareaClass} min-h-[120px] font-mono text-xs`}
                    value={readme}
                    onChange={(e) => setReadme(e.target.value)}
                    placeholder="Paste README here..."
                  />
                  <button
                    onClick={handleParseReadme}
                    disabled={parsing || !readme.trim()}
                    className="w-full mt-2 flex items-center justify-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] disabled:opacity-50"
                  >
                    {parsing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    {parsing ? 'Parsing...' : 'Parse README'}
                  </button>
                </div>
                <div>
                  <label className={labelClass}>Meeting Notes</label>
                  <textarea
                    className={`${textareaClass} min-h-[120px] text-xs`}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Paste meeting notes or bullet points..."
                  />
                  <button
                    onClick={handleGenerateFromNotes}
                    disabled={generating || !notes.trim()}
                    className="w-full mt-2 flex items-center justify-center gap-2 px-4 py-2 bg-[var(--teal)] text-white font-bold text-sm rounded-lg hover:opacity-90 disabled:opacity-50"
                  >
                    {generating ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                    {generating ? 'Generating...' : 'Generate from Notes'}
                  </button>
                </div>
              </div>
            )}

            {/* Section Navigation */}
            <div>
              <label className={labelClass}>Sections</label>
              <div className="space-y-1">
                {TABS.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors ${
                      tab === t
                        ? 'bg-[var(--gold)] text-[var(--navy)] font-bold'
                        : 'text-white/50 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Editor Panel */}
          <div className="flex-1 p-6 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 57px)' }}>
            <div className="max-w-2xl">
              {renderTabContent()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
