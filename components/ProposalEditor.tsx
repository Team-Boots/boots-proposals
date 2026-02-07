'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Eye, Send, Upload, Loader2, ArrowLeft, Globe, ImageIcon, BookmarkPlus, FileUp } from 'lucide-react';
import ProposalRenderer from './ProposalRenderer';
import type { ProposalData, ProposalRecord, ClientRecord, ProposalImages, TemplateRecord } from '@/lib/types';
import { recordToProposal } from '@/lib/types';
import { BRAND } from '@/config/brand';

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

  useEffect(() => {
    fetch('/api/clients')
      .then((res) => res.json())
      .then((data) => setClients(data))
      .catch(() => {});
    fetch('/api/templates?type=proposal')
      .then((res) => res.json())
      .then((data) => setTemplates(data))
      .catch(() => {});
  }, []);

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

  async function handleSave() {
    setSaving(true);
    try {
      if (proposalId) {
        await fetch(`/api/proposals/${proposalId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
      } else {
        const res = await fetch('/api/proposals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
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
      const parsed = await res.json();
      if (!res.ok) {
        alert(`Parse error: ${parsed.error}`);
        return;
      }
      // Merge parsed data, keeping defaults for about/next_steps if not provided
      setData((prev) => ({
        ...prev,
        ...parsed,
        about_section: parsed.about_section || prev.about_section,
        next_steps: parsed.next_steps || prev.next_steps,
        client_id: prev.client_id,
        images: prev.images,
      }));
      setTab('Cover');
    } finally {
      setParsing(false);
    }
  }

  async function handleGenerateFromNotes() {
    if (!notes.trim()) return;
    setGenerating(true);
    try {
      const res = await fetch('/api/generate-proposal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes }),
      });
      const parsed = await res.json();
      if (!res.ok) {
        alert(`Generate error: ${parsed.error}`);
        return;
      }
      setData((prev) => ({
        ...prev,
        ...parsed,
        about_section: parsed.about_section || prev.about_section,
        next_steps: parsed.next_steps || prev.next_steps,
        client_id: prev.client_id,
        images: prev.images,
      }));
      setTab('Cover');
    } finally {
      setGenerating(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/extract-text', { method: 'POST', body: formData });
      const result = await res.json();
      if (!res.ok) {
        alert(`Upload error: ${result.error}`);
        return;
      }
      setNotes(result.text);
    } finally {
      setUploading(false);
      e.target.value = '';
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
          description: data.subtitle || '',
          type: 'proposal',
          data: { ...data, project_name: '', client_name: '', prepared_for: '', client_id: undefined, date: '', subtitle: '' },
        }),
      });
      if (res.ok) {
        const tpl = await res.json();
        setTemplates((prev) => [...prev, tpl]);
        alert('Template saved!');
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
              </select>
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
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <div className="w-80 border-r border-white/10 p-4 flex-shrink-0">
          {templates.length > 0 && (
            <div className="mb-6">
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
          <div className="mb-4">
            <label className={labelClass}>Paste README.md</label>
            <textarea
              className={`${textareaClass} min-h-[200px] font-mono text-xs`}
              value={readme}
              onChange={(e) => setReadme(e.target.value)}
              placeholder="Paste your project README here..."
            />
          </div>
          <button
            onClick={handleParseReadme}
            disabled={parsing || !readme.trim()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] disabled:opacity-50"
          >
            {parsing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            {parsing ? 'Parsing with Claude...' : 'Parse README'}
          </button>

          <div className="my-6 border-t border-white/10" />

          <div className="mb-4">
            <label className={labelClass}>Upload RFP / Document</label>
            <label className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 ${uploading ? 'opacity-50' : 'hover:opacity-90 cursor-pointer'} bg-white/10 text-white font-bold text-sm rounded-lg transition-opacity`}>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md"
                onChange={handleFileUpload}
                disabled={uploading}
                className="hidden"
              />
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <FileUp size={14} />}
              {uploading ? 'Extracting text...' : 'Upload PDF, DOCX, or TXT'}
            </label>
            <p className="text-[10px] text-white/30 mt-1">Extracts text and fills the notes below</p>
          </div>

          <div className="mb-4">
            <label className={labelClass}>Meeting Notes / RFP Content</label>
            <textarea
              className={`${textareaClass} min-h-[200px] text-xs`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Paste meeting notes, call transcript, or bullet points — or upload a document above..."
            />
          </div>
          <button
            onClick={handleGenerateFromNotes}
            disabled={generating || !notes.trim()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--teal)] text-white font-bold text-sm rounded-lg hover:opacity-90 disabled:opacity-50"
          >
            {generating ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            {generating ? 'Generating proposal...' : 'Generate from Notes'}
          </button>
        </div>

        {/* Editor Panel */}
        <div className="flex-1 p-6">
          {/* Tabs */}
          <div className="flex gap-1 mb-6 flex-wrap">
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  tab === t
                    ? 'bg-[var(--gold)] text-[var(--navy)]'
                    : 'bg-white/5 text-white/50 hover:text-white hover:bg-white/10'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="max-w-2xl">
            {renderTabContent()}
          </div>
        </div>
      </div>
    </div>
  );
}
