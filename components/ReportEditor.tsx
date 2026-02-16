'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Eye, Send, Loader2, ArrowLeft, FileUp, Trash2, Sparkles, Plus, BookmarkPlus, FlaskConical, Database } from 'lucide-react';
import toast from 'react-hot-toast';
import ReportRenderer from './ReportRenderer';
import type { ReportData, ReportRecord, ReportSection, SourceDocument, ClientRecord, TemplateRecord } from '@/lib/types';
import { recordToReport } from '@/lib/types';

const TABS = ['Protocol', 'Setup', 'Data', 'Sections', 'Notes'] as const;
type Tab = (typeof TABS)[number];

interface Props {
  initial?: ReportRecord;
}

function emptyReport(): ReportData {
  return {
    title: '',
    subtitle: '',
    client_name: '',
    client_id: null,
    author_name: '',
    date: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    version: '1.0',
    sections: [],
    source_documents: [],
    example_report_text: '',
    example_report_filename: '',
    notes: '',
    protocol_data: null,
    data_mappings: [],
    generation_status: {},
  };
}

function statusBadge(status: string | undefined) {
  switch (status) {
    case 'generated':
      return <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/20 text-emerald-400">Generated</span>;
    case 'generating':
      return <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-500/20 text-blue-400 animate-pulse">Generating...</span>;
    case 'edited':
      return <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/20 text-amber-400">Edited</span>;
    default:
      return <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-gray-100 text-gray-500">Pending</span>;
  }
}

export default function ReportEditor({ initial }: Props) {
  const router = useRouter();
  const [data, setData] = useState<ReportData>(initial ? recordToReport(initial) : emptyReport());
  const [reportId, setReportId] = useState<string | null>(initial?.id ?? null);
  const [tab, setTab] = useState<Tab>('Protocol');
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [uploadingSource, setUploadingSource] = useState(false);
  const [uploadingExample, setUploadingExample] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  // Protocol-driven state
  const [parsingProtocol, setParsingProtocol] = useState(false);
  const [uploadingProtocol, setUploadingProtocol] = useState(false);
  const [generatingSection, setGeneratingSection] = useState<string | null>(null);
  const [uploadingData, setUploadingData] = useState<string | null>(null);
  const [generatingAll, setGeneratingAll] = useState(false);

  useEffect(() => {
    fetch('/api/clients').then(r => r.json()).then(setClients).catch(() => {});
    fetch('/api/templates?type=report').then(r => r.json()).then(setTemplates).catch(() => {});
  }, []);

  const hasProtocol = !!data.protocol_data;
  const protocolParsed = hasProtocol && (data.protocol_data?.measurements?.length ?? 0) > 0;

  async function handleSave(): Promise<string | null> {
    setSaving(true);
    try {
      if (reportId) {
        await fetch(`/api/reports/${reportId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        return reportId;
      } else {
        const res = await fetch('/api/reports', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!res.ok) return null;
        const created = await res.json();
        setReportId(created.id);
        window.history.replaceState(null, '', `/reports/${created.id}`);
        return created.id;
      }
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    let id = reportId;
    if (!id) {
      id = await handleSave();
    }
    if (!id) return;
    setPublishing(true);
    try {
      // Save latest data before publishing
      await fetch(`/api/reports/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const res = await fetch(`/api/reports/${id}/publish`, { method: 'POST' });
      if (res.ok) {
        const result = await res.json();
        const url = `${window.location.origin}/r/${result.slug}`;
        navigator.clipboard.writeText(url);
        toast.success('Published! Link copied to clipboard.');
        router.push('/reports');
      }
    } finally {
      setPublishing(false);
    }
  }

  // Legacy generate (no protocol)
  async function handleGenerate() {
    if (!reportId) {
      toast.error('Save the report first');
      return;
    }
    if (data.source_documents.length === 0) {
      toast.error('Upload source documents first');
      return;
    }
    if (data.sections.length > 0 && !confirm('This will replace existing sections. Continue?')) return;

    setGenerating(true);
    try {
      await handleSave();
      const res = await fetch(`/api/reports/${reportId}/generate`, { method: 'POST' });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: 'Request failed' }));
        if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(errBody.error || 'Generation failed');
        return;
      }
      const result = await res.json();
      setData(recordToReport(result));
      setTab('Sections');
    } finally {
      setGenerating(false);
    }
  }

  async function extractText(file: File): Promise<{ text: string; filename: string; document_url: string | null }> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/extract-text', { method: 'POST', body: formData });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to extract text');
    }
    return res.json();
  }

  // Protocol upload
  async function handleProtocolUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProtocol(true);
    try {
      const result = await extractText(file);
      setData(prev => ({
        ...prev,
        protocol_data: {
          raw_text: result.text,
          filename: result.filename,
          storage_path: result.document_url || '',
          study_number: '',
          study_title: '',
          sponsor: '',
          test_article: '',
          control_article: '',
          design: { groups: [], species: '', duration: '' },
          measurements: [],
          statistical_methods: '',
          additional_notes: '',
        },
      }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingProtocol(false);
      e.target.value = '';
    }
  }

  async function handleParseProtocol() {
    if (!reportId) {
      toast.error('Save the report first');
      return;
    }
    setParsingProtocol(true);
    try {
      await handleSave();
      const res = await fetch(`/api/reports/${reportId}/parse-protocol`, { method: 'POST' });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: 'Request failed' }));
        if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(errBody.error || 'Parsing failed');
        return;
      }
      const result = await res.json();
      setData(recordToReport(result));
    } finally {
      setParsingProtocol(false);
    }
  }

  // Data mapping upload for a specific measurement
  async function handleDataUpload(measurementId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingData(measurementId);
    try {
      const newDocs: SourceDocument[] = [];
      for (const file of Array.from(files)) {
        const result = await extractText(file);
        newDocs.push({
          filename: result.filename,
          storage_path: result.document_url || '',
          extracted_text: result.text,
        });
      }
      setData(prev => {
        const mappings = [...prev.data_mappings];
        const existing = mappings.findIndex(m => m.measurement_id === measurementId);
        const measurement = prev.protocol_data?.measurements.find(m => m.id === measurementId);
        if (existing >= 0) {
          mappings[existing] = {
            ...mappings[existing],
            documents: [...mappings[existing].documents, ...newDocs],
          };
        } else {
          mappings.push({
            measurement_id: measurementId,
            measurement_name: measurement?.name || measurementId,
            appendix_label: measurement?.appendix_hint || '',
            documents: newDocs,
          });
        }
        return { ...prev, data_mappings: mappings };
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingData(null);
      e.target.value = '';
    }
  }

  function removeDataDoc(measurementId: string, docIndex: number) {
    setData(prev => {
      const mappings = prev.data_mappings.map(m => {
        if (m.measurement_id !== measurementId) return m;
        return { ...m, documents: m.documents.filter((_, i) => i !== docIndex) };
      }).filter(m => m.documents.length > 0);
      return { ...prev, data_mappings: mappings };
    });
  }

  // Section-by-section generation
  async function handleGenerateSection(sectionKey: string) {
    if (!reportId) {
      toast.error('Save the report first');
      return;
    }
    setGeneratingSection(sectionKey);
    try {
      await handleSave();
      const res = await fetch(`/api/reports/${reportId}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ section_key: sectionKey }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: 'Request failed' }));
        if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(errBody.error || 'Generation failed');
        return;
      }
      const result = await res.json();
      setData(recordToReport(result));
    } finally {
      setGeneratingSection(null);
    }
  }

  async function handleGenerateAll() {
    if (!reportId) {
      toast.error('Save the report first');
      return;
    }
    const pendingCount = Object.values(data.generation_status).filter(v => v.status === 'pending').length;
    if (pendingCount === 0) {
      toast.error('No pending sections to generate');
      return;
    }
    if (!confirm(`Generate ${pendingCount} remaining section(s)? This may take a few minutes.`)) return;

    setGeneratingAll(true);
    try {
      await handleSave();
      const res = await fetch(`/api/reports/${reportId}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generate_all: true }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({ error: 'Request failed' }));
        if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(errBody.error || 'Generation failed');
        return;
      }
      const result = await res.json();
      setData(recordToReport(result));
    } finally {
      setGeneratingAll(false);
    }
  }

  // Legacy source doc upload
  async function handleSourceUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingSource(true);
    try {
      const newDocs: SourceDocument[] = [];
      for (const file of Array.from(files)) {
        const result = await extractText(file);
        newDocs.push({
          filename: result.filename,
          storage_path: result.document_url || '',
          extracted_text: result.text,
        });
      }
      setData(prev => ({
        ...prev,
        source_documents: [...prev.source_documents, ...newDocs],
      }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingSource(false);
      e.target.value = '';
    }
  }

  async function handleExampleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingExample(true);
    try {
      const result = await extractText(file);
      setData(prev => ({
        ...prev,
        example_report_text: result.text,
        example_report_filename: result.filename,
      }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingExample(false);
      e.target.value = '';
    }
  }

  function removeSourceDoc(index: number) {
    setData(prev => ({
      ...prev,
      source_documents: prev.source_documents.filter((_, i) => i !== index),
    }));
  }

  function updateSection(index: number, field: keyof ReportSection, value: string) {
    setData(prev => {
      const sections = prev.sections.map((s, i) => i === index ? { ...s, [field]: value } : s);
      // If content changed on a protocol-driven report, mark as edited
      if (field === 'content' && protocolParsed) {
        const sectionTitle = prev.sections[index]?.title;
        if (sectionTitle) {
          const matchingKey = Object.keys(prev.generation_status).find(k => {
            const genEntry = prev.generation_status[k];
            return genEntry.status === 'generated' && sections[index].title === sectionTitle;
          });
          if (matchingKey) {
            return {
              ...prev,
              sections,
              generation_status: {
                ...prev.generation_status,
                [matchingKey]: { ...prev.generation_status[matchingKey], status: 'edited' as const },
              },
            };
          }
        }
      }
      return { ...prev, sections };
    });
  }

  function addSection() {
    setData(prev => ({
      ...prev,
      sections: [...prev.sections, { title: '', content: '' }],
    }));
  }

  function removeSection(index: number) {
    setData(prev => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== index),
    }));
  }

  function moveSection(index: number, direction: -1 | 1) {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= data.sections.length) return;
    setData(prev => {
      const sections = [...prev.sections];
      [sections[index], sections[newIndex]] = [sections[newIndex], sections[index]];
      return { ...prev, sections };
    });
  }

  async function handleSaveAsTemplate() {
    const name = prompt('Template name:');
    if (!name) return;
    setSavingTemplate(true);
    try {
      await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, type: 'report', data }),
      });
    } finally {
      setSavingTemplate(false);
    }
  }

  async function handleLoadTemplate(templateId: string) {
    if (!templateId) return;
    const res = await fetch(`/api/templates/${templateId}`);
    if (res.ok) {
      const template = await res.json();
      if (template.data) {
        setData(prev => ({ ...prev, ...template.data }));
      }
    }
  }

  function handleClientSelect(clientId: string) {
    const client = clients.find(c => c.id === clientId);
    if (client) {
      setData(prev => ({ ...prev, client_id: clientId, client_name: client.name }));
    } else {
      setData(prev => ({ ...prev, client_id: null }));
    }
  }

  // Build the ordered section list for protocol-driven sections tab
  function getProtocolSections(): { key: string; title: string; requiresResults?: boolean }[] {
    if (!protocolParsed || !data.protocol_data) return [];
    const measurements = data.protocol_data.measurements;
    const resultSections = measurements.map(m => ({
      key: m.id,
      title: `${m.report_section} ${m.name}`,
    }));
    // Check if all results are done
    const allResultsDone = resultSections.every(s => {
      const st = data.generation_status[s.key];
      return st && (st.status === 'generated' || st.status === 'edited');
    });

    return [
      { key: '3_summary', title: '3. Summary', requiresResults: !allResultsDone },
      ...resultSections,
      { key: '5_discussion', title: '5. Discussion', requiresResults: !allResultsDone },
      { key: '6_conclusions', title: '6. Conclusions', requiresResults: !allResultsDone },
    ];
  }

  const inputClass = 'w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30';
  const labelClass = 'block text-sm font-medium text-gray-900 mb-1';

  if (showPreview) {
    return (
      <div>
        <div className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
          <button onClick={() => setShowPreview(false)} className="flex items-center gap-2 text-gray-500 hover:text-gray-900 text-sm">
            <ArrowLeft size={16} /> Back to Editor
          </button>
        </div>
        <div className="pt-14">
          <ReportRenderer data={data} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push('/reports')} className="text-gray-400 hover:text-gray-900">
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-gray-900 font-bold">{data.title || 'New Report'}</h1>
            {protocolParsed && (
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-purple-500/20 text-purple-400">Protocol Mode</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowPreview(true)} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-900 font-bold text-sm rounded-lg hover:bg-gray-200">
              <Eye size={14} /> Preview
            </button>
            <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-900 font-bold text-sm rounded-lg hover:bg-gray-200">
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
            </button>
            <button onClick={handleSaveAsTemplate} disabled={savingTemplate} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-900 font-bold text-sm rounded-lg hover:bg-gray-200">
              <BookmarkPlus size={14} /> Template
            </button>
            <button onClick={handlePublish} disabled={publishing} className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)]">
              {publishing ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Publish
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-6">
        {/* Template selector */}
        {templates.length > 0 && (
          <div className="mb-4">
            <label className={labelClass}>Load Template</label>
            <select className={`${inputClass} max-w-xs`} onChange={(e) => handleLoadTemplate(e.target.value)} defaultValue="">
              <option value="">Select template...</option>
              {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        )}

        {/* Tabs */}
        <div className="flex items-center gap-2 mb-6">
          {TABS.map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors ${
                tab === t ? 'bg-[var(--gold)] text-[var(--navy)]' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              {t === 'Protocol' && <FlaskConical size={12} className="inline mr-1 -mt-0.5" />}
              {t === 'Data' && <Database size={12} className="inline mr-1 -mt-0.5" />}
              {t}
            </button>
          ))}
        </div>

        {/* ═══════════════ Setup Tab ═══════════════ */}
        {tab === 'Setup' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Report Title</label>
                <input className={inputClass} value={data.title} onChange={e => setData(prev => ({ ...prev, title: e.target.value }))} placeholder="Preclinical Safety Assessment Report" />
              </div>
              <div>
                <label className={labelClass}>Subtitle</label>
                <input className={inputClass} value={data.subtitle} onChange={e => setData(prev => ({ ...prev, subtitle: e.target.value }))} placeholder="Study XYZ-2026-001" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Client</label>
                <select className={inputClass} value={data.client_id || ''} onChange={e => handleClientSelect(e.target.value)}>
                  <option value="">Select client...</option>
                  {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className={labelClass}>Client Name</label>
                <input className={inputClass} value={data.client_name} onChange={e => setData(prev => ({ ...prev, client_name: e.target.value }))} placeholder="Organization name" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>Author</label>
                <input className={inputClass} value={data.author_name} onChange={e => setData(prev => ({ ...prev, author_name: e.target.value }))} placeholder="Matt Smith" />
              </div>
              <div>
                <label className={labelClass}>Date</label>
                <input className={inputClass} value={data.date} onChange={e => setData(prev => ({ ...prev, date: e.target.value }))} />
              </div>
              <div>
                <label className={labelClass}>Version</label>
                <input className={inputClass} value={data.version} onChange={e => setData(prev => ({ ...prev, version: e.target.value }))} />
              </div>
            </div>

            {/* Example Report Upload */}
            <div className="bg-white border border-gray-200 rounded-xl p-5">
              <h3 className="text-gray-900 font-bold text-sm mb-1">Example Report (Format Template)</h3>
              <p className="text-gray-500 text-xs mb-3">Upload a previous report — AI will match its structure, tone, and section layout.</p>
              {data.example_report_filename ? (
                <div className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
                  <span className="text-gray-700 text-sm">{data.example_report_filename}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-400 text-xs">{(data.example_report_text.length / 1000).toFixed(0)}k chars extracted</span>
                    <button onClick={() => setData(prev => ({ ...prev, example_report_text: '', example_report_filename: '' }))} className="text-red-400 hover:text-red-600">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ) : (
                <label className={`flex items-center justify-center gap-2 px-4 py-3 ${uploadingExample ? 'opacity-50' : 'hover:opacity-90 cursor-pointer'} bg-gray-100 text-gray-900 font-bold text-sm rounded-lg transition-opacity`}>
                  <input type="file" className="hidden" accept=".pdf,.docx,.txt,.md" onChange={handleExampleUpload} disabled={uploadingExample} />
                  {uploadingExample ? <Loader2 size={14} className="animate-spin" /> : <FileUp size={14} />}
                  {uploadingExample ? 'Extracting...' : 'Upload Example Report'}
                </label>
              )}
            </div>

            {/* Legacy source docs + generate — only shown when no protocol */}
            {!hasProtocol && (
              <>
                <div className="bg-white border border-gray-200 rounded-xl p-5">
                  <h3 className="text-gray-900 font-bold text-sm mb-1">Source Documents</h3>
                  <p className="text-gray-500 text-xs mb-3">Upload all raw data, study results, and findings. AI will synthesize these into the report.</p>

                  {data.source_documents.length > 0 && (
                    <div className="space-y-2 mb-3">
                      {data.source_documents.map((doc, i) => (
                        <div key={i} className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
                          <span className="text-gray-700 text-sm">{doc.filename}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-gray-500 text-xs">{(doc.extracted_text.length / 1000).toFixed(0)}k chars</span>
                            <button onClick={() => removeSourceDoc(i)} className="text-red-400 hover:text-red-600">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <label className={`flex items-center justify-center gap-2 px-4 py-3 ${uploadingSource ? 'opacity-50' : 'hover:opacity-90 cursor-pointer'} bg-gray-100 text-gray-900 font-bold text-sm rounded-lg transition-opacity`}>
                    <input type="file" className="hidden" accept=".pdf,.docx,.txt,.md" multiple onChange={handleSourceUpload} disabled={uploadingSource} />
                    {uploadingSource ? <Loader2 size={14} className="animate-spin" /> : <FileUp size={14} />}
                    {uploadingSource ? 'Extracting text...' : 'Upload Source Documents'}
                  </label>
                </div>

                <button
                  onClick={handleGenerate}
                  disabled={generating || data.source_documents.length === 0}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-500 to-blue-500 text-white font-bold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-30"
                >
                  {generating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  {generating ? 'Generating Report...' : `Generate Report from ${data.source_documents.length} Document${data.source_documents.length !== 1 ? 's' : ''}`}
                </button>
              </>
            )}

            {hasProtocol && (
              <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-4 text-center">
                <FlaskConical size={20} className="mx-auto text-purple-400 mb-2" />
                <p className="text-purple-300 text-sm font-semibold">Protocol-Driven Mode Active</p>
                <p className="text-gray-500 text-xs mt-1">Use the Protocol and Data tabs to manage study data, then generate sections individually.</p>
              </div>
            )}
          </div>
        )}

        {/* ═══════════════ Protocol Tab ═══════════════ */}
        {tab === 'Protocol' && (
          <div className="space-y-6">
            {!hasProtocol ? (
              /* No protocol uploaded yet */
              <div className="text-center py-16">
                <FlaskConical size={48} className="mx-auto text-gray-300 mb-4" />
                <h3 className="text-gray-900 font-bold mb-2">Upload Study Protocol</h3>
                <p className="text-gray-500 text-sm mb-6 max-w-md mx-auto">
                  Upload the study protocol (Appendix A) to enable protocol-driven report generation.
                  The AI will parse the experimental design, groups, and measurements.
                </p>
                <label className={`inline-flex items-center gap-2 px-6 py-3 ${uploadingProtocol ? 'opacity-50' : 'hover:opacity-90 cursor-pointer'} bg-gradient-to-r from-purple-500 to-blue-500 text-white font-bold rounded-lg transition-opacity`}>
                  <input type="file" className="hidden" accept=".pdf,.docx,.txt,.md" onChange={handleProtocolUpload} disabled={uploadingProtocol} />
                  {uploadingProtocol ? <Loader2 size={16} className="animate-spin" /> : <FileUp size={16} />}
                  {uploadingProtocol ? 'Extracting text...' : 'Upload Protocol PDF'}
                </label>
              </div>
            ) : !protocolParsed ? (
              /* Protocol uploaded but not parsed */
              <div className="space-y-4">
                <div className="bg-white border border-gray-200 rounded-xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-gray-900 font-bold text-sm">Protocol Uploaded</h3>
                      <p className="text-gray-500 text-xs mt-0.5">{data.protocol_data?.filename}</p>
                    </div>
                    <span className="text-emerald-400 text-xs">{((data.protocol_data?.raw_text.length || 0) / 1000).toFixed(0)}k chars extracted</span>
                  </div>
                  <button
                    onClick={handleParseProtocol}
                    disabled={parsingProtocol}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-500 to-blue-500 text-white font-bold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {parsingProtocol ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    {parsingProtocol ? 'Parsing Protocol...' : 'Parse Protocol with AI'}
                  </button>
                </div>
                <button
                  onClick={() => setData(prev => ({ ...prev, protocol_data: null, data_mappings: [], generation_status: {} }))}
                  className="text-red-400 hover:text-red-600 text-xs"
                >
                  Remove protocol and start over
                </button>
              </div>
            ) : (
              /* Protocol parsed — show structured data */
              <div className="space-y-6">
                {/* Study Info */}
                <div className="bg-white border border-gray-200 rounded-xl p-5">
                  <h3 className="text-gray-900 font-bold text-sm mb-3">Study Information</h3>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><span className="text-gray-500">Study Number:</span> <span className="text-gray-900">{data.protocol_data!.study_number || '—'}</span></div>
                    <div><span className="text-gray-500">Sponsor:</span> <span className="text-gray-900">{data.protocol_data!.sponsor || '—'}</span></div>
                    <div className="col-span-2"><span className="text-gray-500">Title:</span> <span className="text-gray-900">{data.protocol_data!.study_title || '—'}</span></div>
                    <div><span className="text-gray-500">Test Article:</span> <span className="text-gray-900">{data.protocol_data!.test_article || '—'}</span></div>
                    <div><span className="text-gray-500">Control:</span> <span className="text-gray-900">{data.protocol_data!.control_article || '—'}</span></div>
                    <div><span className="text-gray-500">Species:</span> <span className="text-gray-900">{data.protocol_data!.design.species || '—'}</span></div>
                    <div><span className="text-gray-500">Duration:</span> <span className="text-gray-900">{data.protocol_data!.design.duration || '—'}</span></div>
                  </div>
                </div>

                {/* Groups Table */}
                {data.protocol_data!.design.groups.length > 0 && (
                  <div className="bg-white border border-gray-200 rounded-xl p-5">
                    <h3 className="text-gray-900 font-bold text-sm mb-3">Experimental Groups</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-gray-500 border-b border-gray-200">
                            <th className="text-left py-2 px-2">Group</th>
                            <th className="text-left py-2 px-2">Name</th>
                            <th className="text-left py-2 px-2">Dose</th>
                            <th className="text-left py-2 px-2">Route</th>
                            <th className="text-left py-2 px-2">N</th>
                            <th className="text-left py-2 px-2">Sex</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.protocol_data!.design.groups.map((g, i) => (
                            <tr key={i} className="text-gray-700 border-b border-gray-100">
                              <td className="py-1.5 px-2">{g.number}</td>
                              <td className="py-1.5 px-2">{g.name}</td>
                              <td className="py-1.5 px-2">{g.dose_level}</td>
                              <td className="py-1.5 px-2">{g.route}</td>
                              <td className="py-1.5 px-2">{g.animal_count}</td>
                              <td className="py-1.5 px-2">{g.sex}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Measurements */}
                <div className="bg-white border border-gray-200 rounded-xl p-5">
                  <h3 className="text-gray-900 font-bold text-sm mb-3">Measurements & Endpoints</h3>
                  <div className="space-y-2">
                    {data.protocol_data!.measurements.map((m, i) => (
                      <div key={i} className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
                        <div>
                          <span className="text-gray-900 text-sm font-medium">{m.name}</span>
                          <span className="text-gray-400 text-xs ml-2">{m.report_section}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="text-gray-500">{m.frequency}</span>
                          <span className="text-purple-400/60">Appendix {m.appendix_hint}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Re-upload option */}
                <button
                  onClick={() => setData(prev => ({ ...prev, protocol_data: null, data_mappings: [], generation_status: {} }))}
                  className="text-red-400 hover:text-red-600 text-xs"
                >
                  Re-upload protocol (will reset data mappings)
                </button>
              </div>
            )}
          </div>
        )}

        {/* ═══════════════ Data Tab ═══════════════ */}
        {tab === 'Data' && (
          <div className="space-y-6">
            {!protocolParsed ? (
              <div className="text-center py-16">
                <Database size={48} className="mx-auto text-gray-300 mb-4" />
                <h3 className="text-gray-900 font-bold mb-2">Upload Protocol First</h3>
                <p className="text-gray-500 text-sm max-w-md mx-auto">
                  Go to the Protocol tab and upload + parse your study protocol. This will create data slots for each measurement endpoint.
                </p>
              </div>
            ) : (
              <>
                <p className="text-gray-500 text-sm">Upload data appendices for each measurement. Files are mapped to specific protocol endpoints for targeted report generation.</p>

                {data.protocol_data!.measurements.map((measurement) => {
                  const mapping = data.data_mappings.find(m => m.measurement_id === measurement.id);
                  const docs = mapping?.documents || [];
                  const isUploading = uploadingData === measurement.id;

                  return (
                    <div key={measurement.id} className="bg-white border border-gray-200 rounded-xl p-5">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <h3 className="text-gray-900 font-bold text-sm">{measurement.name}</h3>
                          <p className="text-gray-500 text-xs">{measurement.description}</p>
                        </div>
                        <span className="text-purple-400/60 text-xs font-medium">Appendix {measurement.appendix_hint}</span>
                      </div>

                      {docs.length > 0 && (
                        <div className="space-y-1.5 mb-3">
                          {docs.map((doc, di) => (
                            <div key={di} className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-lg px-3 py-1.5">
                              <span className="text-gray-700 text-xs">{doc.filename}</span>
                              <div className="flex items-center gap-2">
                                <span className="text-gray-400 text-[10px]">{(doc.extracted_text.length / 1000).toFixed(0)}k chars</span>
                                <button onClick={() => removeDataDoc(measurement.id, di)} className="text-red-400 hover:text-red-600">
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <label className={`flex items-center justify-center gap-2 px-3 py-2 ${isUploading ? 'opacity-50' : 'hover:opacity-90 cursor-pointer'} bg-gray-100 text-gray-500 text-xs rounded-lg transition-opacity`}>
                        <input type="file" className="hidden" accept=".pdf,.docx,.txt,.md" multiple onChange={(e) => handleDataUpload(measurement.id, e)} disabled={isUploading} />
                        {isUploading ? <Loader2 size={12} className="animate-spin" /> : <FileUp size={12} />}
                        {isUploading ? 'Extracting...' : `Upload ${measurement.appendix_hint ? `Appendix ${measurement.appendix_hint}` : 'Data'}`}
                      </label>
                    </div>
                  );
                })}

                {/* Summary stats */}
                <div className="bg-white border border-gray-200 rounded-xl p-4 text-center">
                  <p className="text-gray-500 text-xs">
                    {data.data_mappings.reduce((acc, m) => acc + m.documents.length, 0)} files uploaded across{' '}
                    {data.data_mappings.filter(m => m.documents.length > 0).length} of {data.protocol_data!.measurements.length} measurements
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        {/* ═══════════════ Sections Tab ═══════════════ */}
        {tab === 'Sections' && (
          <div className="space-y-4">
            {protocolParsed ? (
              /* Protocol-driven sections mode */
              <>
                {/* Generate All button */}
                <div className="flex items-center justify-between mb-2">
                  <p className="text-gray-500 text-xs">
                    {Object.values(data.generation_status).filter(v => v.status === 'generated' || v.status === 'edited').length} of{' '}
                    {Object.keys(data.generation_status).length} sections generated
                  </p>
                  <button
                    onClick={handleGenerateAll}
                    disabled={generatingAll || generatingSection !== null}
                    className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-500 to-blue-500 text-white font-bold text-xs rounded-lg hover:opacity-90 transition-opacity disabled:opacity-30"
                  >
                    {generatingAll ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                    {generatingAll ? 'Generating All...' : 'Generate All Remaining'}
                  </button>
                </div>

                {getProtocolSections().map(({ key, title, requiresResults }) => {
                  const status = data.generation_status[key]?.status;
                  const section = data.sections.find(s => s.title === title);
                  const isGenerating = generatingSection === key;
                  const isDisabled = requiresResults || generatingAll || (generatingSection !== null && generatingSection !== key);

                  return (
                    <div key={key} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-gray-900 font-bold text-sm">{title}</span>
                          {statusBadge(status)}
                        </div>
                        <button
                          onClick={() => handleGenerateSection(key)}
                          disabled={isGenerating || isDisabled}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 text-gray-700 text-xs rounded-lg hover:bg-gray-200 disabled:opacity-20 transition-all"
                          title={requiresResults ? 'Generate results sections (4.x) first' : undefined}
                        >
                          {isGenerating ? <Loader2 size={11} className="animate-spin" /> : <Sparkles size={11} />}
                          {status === 'generated' || status === 'edited' ? 'Regenerate' : 'Generate'}
                        </button>
                      </div>
                      {section ? (
                        <textarea
                          className={`${inputClass} min-h-[180px] resize-y font-mono text-xs`}
                          value={section.content}
                          onChange={e => {
                            const idx = data.sections.findIndex(s => s.title === title);
                            if (idx >= 0) updateSection(idx, 'content', e.target.value);
                          }}
                        />
                      ) : (
                        <p className="text-gray-300 text-xs italic py-4 text-center">
                          {requiresResults ? 'Generate all 4.x results sections first' : 'Not yet generated'}
                        </p>
                      )}
                    </div>
                  );
                })}

                {/* Manual section add at bottom */}
                <button onClick={addSection} className="w-full py-3 border border-dashed border-gray-300 rounded-xl text-gray-400 hover:text-gray-600 hover:border-gray-400 text-sm transition-colors">
                  <Plus size={14} className="inline mr-1" /> Add Custom Section
                </button>

                {/* Show any manually added sections not in the protocol skeleton */}
                {data.sections
                  .filter(s => !getProtocolSections().some(ps => ps.title === s.title))
                  .map((section) => {
                    const idx = data.sections.indexOf(section);
                    return (
                      <div key={idx} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                        <div className="flex items-center gap-2 mb-3">
                          <input
                            className="flex-1 px-2 py-1 bg-transparent border-b border-gray-200 text-gray-900 font-bold text-sm focus:outline-none focus:border-[var(--gold)]/50"
                            value={section.title}
                            onChange={e => updateSection(idx, 'title', e.target.value)}
                            placeholder="Section title"
                          />
                          <button onClick={() => removeSection(idx)} className="text-red-400/40 hover:text-red-400 ml-1">
                            <Trash2 size={13} />
                          </button>
                        </div>
                        <textarea
                          className={`${inputClass} min-h-[150px] resize-y font-mono text-xs`}
                          value={section.content}
                          onChange={e => updateSection(idx, 'content', e.target.value)}
                          placeholder="Section content..."
                        />
                      </div>
                    );
                  })}
              </>
            ) : (
              /* Legacy sections mode */
              <>
                {data.sections.length === 0 ? (
                  <div className="text-center py-16">
                    <Sparkles size={40} className="mx-auto text-gray-300 mb-3" />
                    <p className="text-gray-400 mb-2">No sections yet</p>
                    <p className="text-gray-300 text-sm mb-4">Upload source docs in Setup tab and click Generate, or add sections manually.</p>
                    <button onClick={addSection} className="px-4 py-2 bg-gray-100 text-gray-700 text-sm rounded-lg hover:bg-gray-200">
                      <Plus size={14} className="inline mr-1" /> Add Section Manually
                    </button>
                  </div>
                ) : (
                  <>
                    {data.sections.map((section, i) => (
                      <div key={i} className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-gray-300 text-xs font-bold w-6">{i + 1}.</span>
                          <input
                            className="flex-1 px-2 py-1 bg-transparent border-b border-gray-200 text-gray-900 font-bold text-sm focus:outline-none focus:border-[var(--gold)]/50"
                            value={section.title}
                            onChange={e => updateSection(i, 'title', e.target.value)}
                            placeholder="Section title"
                          />
                          <div className="flex items-center gap-1">
                            <button onClick={() => moveSection(i, -1)} disabled={i === 0} className="text-gray-300 hover:text-gray-700 disabled:opacity-20 text-xs px-1">&#9650;</button>
                            <button onClick={() => moveSection(i, 1)} disabled={i === data.sections.length - 1} className="text-gray-300 hover:text-gray-700 disabled:opacity-20 text-xs px-1">&#9660;</button>
                            <button onClick={() => removeSection(i)} className="text-red-400/40 hover:text-red-400 ml-1">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                        <textarea
                          className={`${inputClass} min-h-[200px] resize-y font-mono text-xs`}
                          value={section.content}
                          onChange={e => updateSection(i, 'content', e.target.value)}
                          placeholder="Section content..."
                        />
                      </div>
                    ))}
                    <button onClick={addSection} className="w-full py-3 border border-dashed border-gray-300 rounded-xl text-gray-400 hover:text-gray-600 hover:border-gray-400 text-sm transition-colors">
                      <Plus size={14} className="inline mr-1" /> Add Section
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        )}

        {/* ═══════════════ Notes Tab ═══════════════ */}
        {tab === 'Notes' && (
          <div>
            <label className={labelClass}>Internal Notes</label>
            <textarea
              className={`${inputClass} min-h-[300px] resize-y`}
              value={data.notes}
              onChange={e => setData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Internal notes, context, or instructions for this report..."
            />
          </div>
        )}
      </main>
    </div>
  );
}
