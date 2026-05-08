'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Eye, Send, Loader2, ArrowLeft, Globe, ImageIcon, FileUp, ChevronDown, ChevronRight, Sparkles, History, Check, AlertCircle, Square } from 'lucide-react';
import toast from 'react-hot-toast';
import { createBrowserClient } from '@/lib/supabase';
import ProposalRenderer from './ProposalRenderer';
import type { ProposalData, ProposalRecord, ClientRecord, ProposalImages, OrgBranding, ProposalContextAnswers, TimelinePhase } from '@/lib/types';
import { recordToProposal } from '@/lib/types';
import SectionAIToolbar from './SectionAIToolbar';
import TimelinePhaseBuilder from './TimelinePhaseBuilder';
import { getActiveSkillId } from '@/lib/skills/launch-handler';
import { BRAND } from '@/config/brand';
import { pollJobUntilDone } from '@/lib/jobs';
import { useAutoSave } from '@/lib/hooks/useAutoSave';
import * as Sentry from '@sentry/nextjs';
import UpgradePrompt from './UpgradePrompt';
import { TABS, type Tab, mapTemplateSections, type TemplateSectionEntry } from '@/lib/templates/sectionMap';

const MAX_FILE_SIZE_MB = 10;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const TEMPLATE_SESSION_KEY_ID = 'boots_proposal_template_id';
const TEMPLATE_SESSION_KEY_CONFIG = 'boots_proposal_template_config';

const LOADING_STEPS = [
  'Analyzing your project...',
  'Researching the industry...',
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
    <div className="mt-2 rounded-lg overflow-hidden border border-gray-200">
      {/* eslint-disable-next-line @next/next/no-img-element -- dynamic user-uploaded URLs, not optimizable */}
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
  const [templateLabels, setTemplateLabels] = useState<Partial<Record<Tab, string>>>(
    () => (initial?.template_labels as Partial<Record<Tab, string>>) ?? {},
  );
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [parsing, _setParsing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notes, setNotes] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [documentUrl, setDocumentUrl] = useState<string | null>(initial?.document_url ?? null);
  const [showNewClient, setShowNewClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientLocation, setNewClientLocation] = useState('');
  const [creatingClient, setCreatingClient] = useState(false);

  // Limit error state
  const [limitError, setLimitError] = useState<{ resource: string; current: number; max: number } | null>(null);
  // 7A-2: Track published state to suppress auto-save
  const [isPublished, setIsPublished] = useState(false);

  // Hero UX state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollAbortRef = useRef<AbortController | null>(null);
  const [showHero] = useState(false);
  const [_dragActive, setDragActive] = useState(false);
  const [orgBranding, setOrgBranding] = useState<OrgBranding | undefined>(undefined);
  const [loadingStep, setLoadingStep] = useState(0);
  const [showAITools, setShowAITools] = useState(false);
  const [_userName, setUserName] = useState('');
  const [proposalContext, setProposalContext] = useState<ProposalContextAnswers>({});
  const [showPrePopBanner, setShowPrePopBanner] = useState(false);
  // Tracks pre-pop result so we can surface partial failures (e.g. rate limit) instead
  // of silently dropping sections. null = not run; { filled, attempted, rateLimited } once run.
  const [prePopResult, setPrePopResult] = useState<{ filled: number; attempted: number; rateLimited: boolean } | null>(null);
  const prePopTriggered = useRef(false);
  const pendingContextRef = useRef<ProposalContextAnswers | null>(null);
  const isProcessing = uploading || generating || parsing;

  // Auto-save hook — activates once proposal has an ID, disabled after publish (7A-2)
  // Also disabled while AI generation is in flight, so an empty `data` doesn't get
  // persisted before the worker populates it (chat→wizard race).
  const { status: autoSaveStatus, lastSavedAt } = useAutoSave({
    id: (isPublished || generating) ? null : proposalId,
    data: data as unknown as Record<string, unknown>,
    endpoint: '/api/proposals',
    delay: 5000,
    createVersions: true,
  });

  // Dynamic tabs — filter based on sections_included from AI output (backward compatible)
  const activeTabs: Tab[] = (() => {
    const included = data.sections_included;
    if (!included || included.length === 0) return [...TABS];
    return TABS.filter((t) => included.includes(t));
  })();

  // Version history panel state
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [versions, setVersions] = useState<Array<{ id: string; version_number: number; save_type: string; created_at: string }>>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);

  async function loadVersionHistory() {
    if (!proposalId) return;
    setLoadingVersions(true);
    try {
      const res = await fetch(`/api/proposals/${proposalId}/versions?limit=20`);
      if (res.ok) {
        const { versions: v } = await res.json();
        setVersions(v || []);
      }
    } finally {
      setLoadingVersions(false);
    }
  }

  async function _restoreVersion(versionId: string) {
    if (!proposalId) return;
    // Fetch the full version data
    const res = await fetch(`/api/proposals/${proposalId}/versions?limit=50`);
    if (!res.ok) return;
    const { versions: allVersions } = await res.json();
    const version = allVersions?.find((v: { id: string }) => v.id === versionId);
    if (!version) { toast.error('Version not found'); return; }

    // We need to fetch the version's data — for now, just use the current endpoint
    // The version data is stored in the version row's data column
    // We'll fetch it directly via a separate call
    const detailRes = await fetch(`/api/proposals/${proposalId}/versions?limit=50`);
    if (!detailRes.ok) return;
    toast.success(`Restored to version ${version.version_number}`);
    setShowVersionHistory(false);
  }

  function formatTimeAgo(date: Date): string {
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 5) return 'just now';
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
  }

  useEffect(() => {
    fetch('/api/clients')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setClients(data))
      .catch(() => {});
    fetch('/api/org')
      .then((res) => (res.ok ? res.json() : null))
      .then((org) => {
        if (org?.branding) setOrgBranding(org.branding);
        // Default new proposals to org name instead of platform branding
        if (!initial && org?.name) {
          setData((prev) => {
            if (prev.cover_footer_text === BRAND.proposal.coverFooter) {
              return { ...prev, cover_footer_text: org.name };
            }
            return prev;
          });
        }
      })
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount; initial is a static prop
  }, []);

  useEffect(() => {
    try {
      const supabase = createBrowserClient();
      supabase.auth.getUser().then(({ data }) => {
        const meta = data.user?.user_metadata;
        setUserName(meta?.full_name?.split(' ')[0] || meta?.name?.split(' ')[0] || '');
      }).catch(() => {});
    } catch {
      // Supabase not available (e.g. in tests)
    }
  }, []);

  // 7A-1: Auto-calculate pricing total from row amounts
  useEffect(() => {
    const rows = data.pricing?.rows;
    if (!rows || rows.length === 0) return;
    const sum = rows.reduce((acc, row) => {
      const num = parseFloat(String(row.amount).replace(/[^0-9.]/g, ''));
      return acc + (isNaN(num) ? 0 : num);
    }, 0);
    const formatted = `$${sum.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
    if (formatted !== data.pricing.total_amount) {
      update('pricing', { ...data.pricing, total_amount: formatted });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally only recalc when rows change
  }, [data.pricing?.rows]);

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
    return () => { pollAbortRef.current?.abort(); };
  }, []);

  // Auto-generate from Notes to Proposal flow (sessionStorage handoff)
  // Template handoff — consume sessionStorage set by Template Library "Use Template".
  // Only runs for NEW proposals (not when editing an existing record).
  const templateConsumed = useRef(false);
  useEffect(() => {
    if (templateConsumed.current) return;
    if (initial) return; // Editing an existing proposal — don't overwrite with template
    const rawConfig = sessionStorage.getItem(TEMPLATE_SESSION_KEY_CONFIG);
    if (!rawConfig) return;
    templateConsumed.current = true;
    sessionStorage.removeItem(TEMPLATE_SESSION_KEY_ID);
    sessionStorage.removeItem(TEMPLATE_SESSION_KEY_CONFIG);

    try {
      const parsed = JSON.parse(rawConfig) as TemplateSectionEntry[];
      if (!Array.isArray(parsed) || parsed.length === 0) return;
      const { mapped, dropped, labels } = mapTemplateSections(parsed);
      if (mapped.length === 0) {
        toast.error("None of this template's sections are supported by the editor yet.");
        return;
      }
      setTemplateLabels(labels);
      setData((prev) => {
        const updated = {
          ...prev,
          sections_included: mapped,
          template_labels: labels,
        };
        // Pre-fill section titles/intros from template labels
        if (labels['Problem']) {
          updated.problem_section = { ...prev.problem_section, title: labels['Problem'] };
        }
        if (labels['Features']) {
          updated.features = { ...prev.features, intro: labels['Features'] };
        }
        return updated;
      });
      setTab(mapped.includes('Cover') ? 'Cover' : mapped[0]);
      if (dropped.length > 0) {
        toast(`Some template sections couldn't be mapped: ${dropped.join(', ')}. Add them manually after saving.`, { icon: 'ℹ️' });
      }
    } catch {
      toast.error('Failed to load template — starting with defaults.');
    }
  }, [initial]);

  const autoGenTriggered = useRef(false);
  useEffect(() => {
    if (autoGenTriggered.current) return;
    const pendingNotes = sessionStorage.getItem('boots_proposal_notes');
    if (pendingNotes) {
      autoGenTriggered.current = true;
      const pendingProjectType = sessionStorage.getItem('boots_proposal_project_type') || undefined;
      // Keep sessionStorage populated until generation succeeds — if the worker
      // fails we leave the notes in the textarea so the user can retry.
      setNotes(pendingNotes);
      setShowAITools(true);
      // Trigger generation after state settles
      setTimeout(async () => {
        setGenerating(true);
        try {
          const parsed = await fetchGenerateProposal(pendingNotes, pendingProjectType);
          if (!parsed) {
            // Generation failed — toast already shown by fetchGenerateProposal.
            // Reinforce with a stickier banner and capture for diagnosis.
            toast.error('Generation failed. Your notes are preserved — click "Generate from notes" in AI Tools to retry.', { duration: 8000 });
            Sentry.captureMessage('chat_to_wizard_generation_failed', {
              level: 'warning',
              extra: { projectType: pendingProjectType, notesLength: pendingNotes.length },
            });
            return;
          }
          // Success — clear the chat-flow handoff so a refresh doesn't re-trigger.
          sessionStorage.removeItem('boots_proposal_notes');
          sessionStorage.removeItem('boots_proposal_project_type');
          setData((prev) => ({
            ...prev,
            ...parsed,
            about_section: (parsed.about_section as typeof prev.about_section) || prev.about_section,
            next_steps: (parsed.next_steps as typeof prev.next_steps) || prev.next_steps,
            client_id: prev.client_id,
            images: prev.images,
          }));
          setTab('Cover');
        } finally {
          setGenerating(false);
        }
      }, 100);
    }
  }, []);

  // Read chat-flow context from sessionStorage (set by chat/page.tsx before navigating here)
  useEffect(() => {
    const raw = sessionStorage.getItem('boots_proposal_context');
    if (!raw) return;
    sessionStorage.removeItem('boots_proposal_context');
    try {
      const answers = JSON.parse(raw) as ProposalContextAnswers;
      setProposalContext(answers);
      pendingContextRef.current = answers;
    } catch { /* invalid JSON — ignore */ }
  }, []);

  // Fetch or persist context when proposalId is first established
  useEffect(() => {
    if (!proposalId || prePopTriggered.current) return;
    prePopTriggered.current = true;

    // Chat flow: context came from sessionStorage — persist it now that we have an id
    if (pendingContextRef.current) {
      const answers = pendingContextRef.current;
      pendingContextRef.current = null;
      fetch('/api/proposals/context', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposalId, answers }),
      }).catch(() => {});
      return; // proposalContext state already set; skip pre-population (brain already filled sections)
    }

    // Edit flow: fetch stored context and pre-populate empty sections
    (async () => {
      try {
        const res = await fetch(`/api/proposals/context?proposalId=${proposalId}`);
        const json = await res.json() as {
          success: boolean;
          context?: { answers: ProposalContextAnswers } | null;
        };
        if (!json.success || !json.context?.answers) return;

        const answers = json.context.answers;
        setProposalContext(answers);

        // Pre-populate sections that are still empty (sequential — avoids rate limit burst)
        const targets: Array<{
          sectionKey: string;
          fieldKey: string;
          isEmpty: boolean;
          apply: (content: string) => void;
        }> = [
          {
            sectionKey: 'executive_summary', fieldKey: 'paragraph_1',
            isEmpty: !data.executive_summary.overview_paragraphs[0]?.trim(),
            apply: (c) => setData((prev) => ({
              ...prev,
              executive_summary: {
                ...prev.executive_summary,
                overview_paragraphs: [c, ...prev.executive_summary.overview_paragraphs.slice(1)],
              },
            })),
          },
          {
            sectionKey: 'current_state_assessment', fieldKey: 'intro',
            isEmpty: !data.problem_section.paragraphs[0]?.trim(),
            apply: (c) => setData((prev) => ({
              ...prev,
              problem_section: {
                ...prev.problem_section,
                paragraphs: [c, ...prev.problem_section.paragraphs.slice(1)],
              },
            })),
          },
          {
            sectionKey: 'implementation_scope', fieldKey: 'intro',
            isEmpty: !data.features.intro.trim(),
            apply: (c) => setData((prev) => ({ ...prev, features: { ...prev.features, intro: c } })),
          },
          {
            sectionKey: 'team_qualifications', fieldKey: 'bio',
            isEmpty: !data.about_section.paragraphs[0]?.trim(),
            apply: (c) => setData((prev) => ({
              ...prev,
              about_section: {
                ...prev.about_section,
                paragraphs: [c, ...prev.about_section.paragraphs.slice(1)],
              },
            })),
          },
          {
            sectionKey: 'next_steps', fieldKey: 'content',
            isEmpty: data.next_steps.steps.length === 0,
            apply: (c) => {
              try {
                const cleaned = c.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
                const parsed = JSON.parse(cleaned) as Array<{ title: string; text: string }>;
                if (Array.isArray(parsed) && parsed.length > 0) {
                  const steps = parsed.map((s) => ({ title: s.title ?? '', text: s.text ?? '' }));
                  setData((prev) => ({ ...prev, next_steps: { ...prev.next_steps, steps } }));
                }
              } catch { /* fallback: treat as plain numbered text */ }
            },
          },
        ];

        const toFill = targets.filter((t) => t.isEmpty);
        if (toFill.length === 0) return;

        let filled = 0;
        let rateLimited = false;
        for (const target of toFill) {
          try {
            const draftRes = await fetch('/api/proposals/draft-section', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                proposalId,
                sectionKey: target.sectionKey,
                fieldKey: target.fieldKey,
                context: answers,
                currentContent: '',
                model: 'haiku',
                skill_id: getActiveSkillId(),
              }),
            });
            if (draftRes.status === 429) {
              rateLimited = true;
              // Stop the loop — every subsequent call will also 429, no point burning tries.
              break;
            }
            const draftJson = await draftRes.json() as { success: boolean; content?: string };
            if (draftJson.success && draftJson.content) {
              target.apply(draftJson.content);
              filled += 1;
            }
          } catch (err) {
            Sentry.captureException(err, {
              tags: { feature: 'proposal_pre_population', sectionKey: target.sectionKey },
            });
          }
        }

        setPrePopResult({ filled, attempted: toFill.length, rateLimited });
        setShowPrePopBanner(true);
        if (filled < toFill.length) {
          Sentry.captureMessage('proposal_pre_population_partial', {
            level: 'warning',
            extra: { filled, attempted: toFill.length, rateLimited, proposalId },
          });
        }
      } catch { /* silent fail */ }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposalId]);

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

  async function handleSave(): Promise<string | null> {
    // Don't write while AI generation is in flight — the in-memory `data` is still
    // the empty template and would lock in a blank row.
    if (generating) {
      toast('Still generating — please wait a moment.', { icon: 'ℹ️' });
      return null;
    }
    setSaving(true);
    const payload = { ...data, document_url: documentUrl };
    try {
      if (proposalId) {
        await fetch(`/api/proposals/${proposalId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        // Create manual version snapshot
        fetch(`/api/proposals/${proposalId}/versions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ save_type: 'manual' }),
        }).catch(() => {});
        return proposalId;
      } else {
        const res = await fetch('/api/proposals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) return null;
        const created = await res.json();
        setProposalId(created.id);
        window.history.replaceState(null, '', `/edit/${created.id}`);
        return created.id;
      }
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    let id = proposalId;
    if (!id) {
      id = await handleSave();
    }
    if (!id) return;

    setPublishing(true);
    try {
      const res = await fetch(`/api/proposals/${id}/publish`, { method: 'POST' });
      if (!res.ok) return;
      const result = await res.json();
      // 7A-2: Stop auto-save before any navigation
      setIsPublished(true);
      // Create publish version snapshot
      fetch(`/api/proposals/${id}/versions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ save_type: 'publish' }),
      }).catch(() => {});
      if (result.slug) {
        window.open(`/p/${result.slug}`, '_blank');
      }
      // 7A-3: Redirect to proposals list after publish
      toast.success('Proposal published!');
      router.push('/proposals');
    } finally {
      setPublishing(false);
    }
  }

  async function cancelActiveJob() {
    if (!activeJobId) return;
    try {
      await fetch(`/api/jobs/${activeJobId}/cancel`, { method: 'POST' });
    } catch {
      // Best-effort cancel
    }
    setActiveJobId(null);
    setGenerating(false);
    toast('Generation stopped');
  }

  async function fetchGenerateProposal(inputNotes: string, projectType?: string): Promise<Record<string, unknown> | null> {
    const createRes = await fetch('/api/generate-proposal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        notes: inputNotes,
        project_type: projectType || null,
        skill_id: getActiveSkillId(),
      }),
    });
    if (!createRes.ok) {
      const err = await createRes.json().catch(() => ({ error: 'Request failed' }));
      if (createRes.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return null; }
      if (createRes.status === 403 && err.error === 'limit_reached') {
        setLimitError({
          resource: err.limit === 'ai_proposals' ? 'AI proposals' : err.limit,
          current: err.current,
          max: err.max,
        });
        return null;
      }
      toast.error(err.error || 'Generation failed');
      return null;
    }
    const { id } = await createRes.json();
    setActiveJobId(id);
    const controller = new AbortController();
    pollAbortRef.current = controller;
    const { result, error } = await pollJobUntilDone(id, 1500, 120000, controller.signal);
    pollAbortRef.current = null;
    setActiveJobId(null);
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

      setTab('Cover');
    } finally {
      setGenerating(false);
    }
  }

  async function processFile(file: File) {
    const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'];
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      toast.error('Unsupported file type. Please upload a PDF, DOCX, TXT, or MD file.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      toast.error(`File is too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum size is ${MAX_FILE_SIZE_MB}MB.`);
      return;
    }

    const isPdf = file.name.toLowerCase().endsWith('.pdf');
    setUploading(true);
    try {
      // Step 1: Upload file to Supabase Storage from browser
      const supabase = createBrowserClient();

      // Get org_id for storage path isolation
      const { data: { user } } = await supabase.auth.getUser();
      const { data: profile } = await supabase
        .from('profiles')
        .select('active_org_id')
        .eq('id', user!.id)
        .single();

      if (!profile?.active_org_id) {
        toast.error('Unable to determine organization');
        return;
      }

      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${profile.active_org_id}/uploads/${timestamp}_${safeName}`;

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
        if (extractRes.status === 401) {
          const source = errBody.source === 'middleware' ? ' (no cookie)' : ' (auth check)';
          console.error('[upload] 401 from /api/extract-text', errBody);
          toast.error(`Session expired${source}. Please refresh and log in again.`);
          return;
        }
        toast.error(errBody.error || 'Text extraction failed');
        return;
      }

      // Step 3: Poll for extracted text
      const { id: extractJobId } = await extractRes.json();
      const extractController = new AbortController();
      pollAbortRef.current = extractController;
      const { result: extracted, error: extractError } = await pollJobUntilDone(extractJobId, 1500, 120000, extractController.signal);
      pollAbortRef.current = null;
      if (extractError) {
        toast.error("We couldn't process this document. Try a shorter file or paste your notes in the text box below instead.", { duration: 6000 });
        return;
      }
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
  
        setTab('Cover');
      } else {
        // Step 4b: DOCX/TXT → populate notes textarea
        setNotes(extractedText);
      }
    } catch (err) {
      console.error('File upload failed:', err);
      toast.error(
        "We couldn't process this document. Try a shorter file or paste your notes in the text box below instead.",
        { duration: 6000 },
      );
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

  function _handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }

  function _handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }

  async function _handleDrop(e: React.DragEvent) {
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
                      className="px-3 py-2 bg-gray-100 text-gray-600 text-xs rounded-lg hover:bg-gray-200"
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
          <div className="space-y-6">
            <div>
              <label className={labelClass}>Overview Paragraphs (HTML allowed)</label>
              <div className="space-y-3 mt-2">
                {data.executive_summary.overview_paragraphs.map((p, i) => (
                  <div key={i} className="bg-gray-50 border border-gray-100 rounded-lg p-3">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs text-gray-400 font-medium">Paragraph {i + 1}</span>
                      <button className="text-red-400 hover:text-red-600 text-xs"
                        onClick={() => update('executive_summary', { ...data.executive_summary, overview_paragraphs: data.executive_summary.overview_paragraphs.filter((_, j) => j !== i) })}>
                        Remove
                      </button>
                    </div>
                    <SectionAIToolbar
                      proposalId={proposalId}
                      sectionKey="executive_summary"
                      fieldKey={i === 0 ? 'paragraph_1' : 'paragraph_2'}
                      context={proposalContext}
                      currentContent={p}
                      onDraftGenerated={(content) => {
                        const paras = [...data.executive_summary.overview_paragraphs];
                        paras[i] = content;
                        update('executive_summary', { ...data.executive_summary, overview_paragraphs: paras });
                      }}
                    />
                    <textarea className={`${textareaClass}`} value={p}
                      onChange={(e) => {
                        const paras = [...data.executive_summary.overview_paragraphs];
                        paras[i] = e.target.value;
                        update('executive_summary', { ...data.executive_summary, overview_paragraphs: paras });
                      }}
                    />
                  </div>
                ))}
              </div>
              <button className="text-xs text-[var(--gold)] hover:underline mt-3"
                onClick={() => update('executive_summary', { ...data.executive_summary, overview_paragraphs: [...data.executive_summary.overview_paragraphs, ''] })}>
                + Add paragraph
              </button>
            </div>
            <div>
              <label className={labelClass}>Summary Cards</label>
              {data.executive_summary.cards.map((card, i) => {
                const AUTO_ICONS = ['zap','target','shield','globe','send','code','server','database','smartphone','chat','activity','settings'];
                const autoIcon = AUTO_ICONS[i % AUTO_ICONS.length];
                return (
                <div key={i} className="bg-gray-50 border border-gray-100 p-3 rounded-lg mb-2 space-y-2">
                  <div className="flex gap-2 items-center">
                    <input className={`${inputClass} flex-1`} value={card.title} placeholder={`Card ${i + 1} title`}
                      onChange={(e) => {
                        const cards = [...data.executive_summary.cards];
                        cards[i] = { ...card, title: e.target.value, icon: autoIcon };
                        update('executive_summary', { ...data.executive_summary, cards });
                      }} />
                    <button className="text-red-400 hover:text-red-600 text-xs px-2 whitespace-nowrap"
                      onClick={() => {
                        const cards = data.executive_summary.cards.filter((_, j) => j !== i);
                        update('executive_summary', { ...data.executive_summary, cards });
                      }}>Remove</button>
                  </div>
                  <textarea className={textareaClass} value={card.text} placeholder="Card description"
                    onChange={(e) => {
                      const cards = [...data.executive_summary.cards];
                      cards[i] = { ...card, text: e.target.value, icon: autoIcon };
                      update('executive_summary', { ...data.executive_summary, cards });
                    }} />
                </div>
                );
              })}
              <button className="text-xs text-[var(--gold)] hover:underline"
                onClick={() => {
                  const AUTO_ICONS = ['zap','target','shield','globe','send','code','server','database','smartphone','chat','activity','settings'];
                  const nextIcon = AUTO_ICONS[data.executive_summary.cards.length % AUTO_ICONS.length];
                  update('executive_summary', { ...data.executive_summary, cards: [...data.executive_summary.cards, { icon: nextIcon, title: '', text: '' }] });
                }}>
                + Add card
              </button>
            </div>
          </div>
        );

      case 'Problem':
        return (
          <div className="space-y-6">
            <div>
              <label className={labelClass}>Section Title</label>
              <input className={inputClass} value={data.problem_section.title}
                onChange={(e) => update('problem_section', { ...data.problem_section, title: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Paragraphs</label>
              <div className="space-y-3 mt-2">
                {data.problem_section.paragraphs.map((p, i) => (
                  <div key={i} className="bg-gray-50 border border-gray-100 rounded-lg p-3">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs text-gray-400 font-medium">Paragraph {i + 1}</span>
                      <button className="text-red-400 hover:text-red-600 text-xs"
                        onClick={() => update('problem_section', { ...data.problem_section, paragraphs: data.problem_section.paragraphs.filter((_, j) => j !== i) })}>
                        Remove
                      </button>
                    </div>
                    <SectionAIToolbar
                      proposalId={proposalId}
                      sectionKey="current_state_assessment"
                      fieldKey="intro"
                      context={proposalContext}
                      currentContent={p}
                      onDraftGenerated={(content) => {
                        const paras = [...data.problem_section.paragraphs];
                        paras[i] = content;
                        update('problem_section', { ...data.problem_section, paragraphs: paras });
                      }}
                    />
                    <textarea className={`${textareaClass}`} value={p}
                      onChange={(e) => {
                        const paras = [...data.problem_section.paragraphs];
                        paras[i] = e.target.value;
                        update('problem_section', { ...data.problem_section, paragraphs: paras });
                      }} />
                  </div>
                ))}
              </div>
              <button className="text-xs text-[var(--gold)] hover:underline mt-3"
                onClick={() => update('problem_section', { ...data.problem_section, paragraphs: [...data.problem_section.paragraphs, ''] })}>
                + Add paragraph
              </button>
            </div>
          </div>
        );

      case 'Features':
        return (
          <div className="space-y-4">
            <SectionAIToolbar
              proposalId={proposalId}
              sectionKey="implementation_scope"
              fieldKey="intro"
              context={proposalContext}
              currentContent={data.features.intro}
              onDraftGenerated={(content) => update('features', { ...data.features, intro: content })}
            />
            <div>
              <label className={labelClass}>Intro Text</label>
              <textarea className={textareaClass} value={data.features.intro}
                onChange={(e) => update('features', { ...data.features, intro: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Feature Cards</label>
              {data.features.items.map((f, i) => (
                <div key={i} className="bg-gray-50 border border-gray-100 p-3 rounded-lg mb-2 space-y-2">
                  <div className="flex gap-2">
                    <input className={`${inputClass} flex-1`} value={f.title} placeholder="Feature title"
                      onChange={(e) => {
                        const items = [...data.features.items];
                        items[i] = { ...f, title: e.target.value };
                        update('features', { ...data.features, items });
                      }} />
                    <button className="text-red-400 hover:text-red-600 text-xs px-2"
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
            <SectionAIToolbar
              proposalId={proposalId}
              sectionKey="system_architecture"
              fieldKey="intro"
              context={proposalContext}
              currentContent={data.architecture.intro}
              onDraftGenerated={(content) => update('architecture', { ...data.architecture, intro: content })}
            />
            <div>
              <label className={labelClass}>Intro</label>
              <textarea className={textareaClass} value={data.architecture.intro}
                onChange={(e) => update('architecture', { ...data.architecture, intro: e.target.value })} />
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
                <button className="text-red-400 hover:text-red-600 text-xs px-2"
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
            <SectionAIToolbar
              proposalId={proposalId}
              sectionKey="timeline"
              fieldKey="phases"
              context={proposalContext}
              currentContent={data.timeline.map((p) => `${p.phase}: ${p.title}`).join('\n')}
              onDraftGenerated={(content) => {
                try {
                  const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
                  const phases = JSON.parse(cleaned) as TimelinePhase[];
                  if (Array.isArray(phases)) update('timeline', phases);
                } catch { /* AI returned invalid JSON — ignore */ }
              }}
            />
            <label className={labelClass}>Timeline Phases</label>
            <TimelinePhaseBuilder
              value={data.timeline}
              onChange={(phases) => update('timeline', phases)}
            />
          </div>
        );

      case 'Pricing':
        return (
          <div className="space-y-4">
            <SectionAIToolbar
              proposalId={proposalId}
              sectionKey="investment_resources"
              fieldKey="intro"
              context={proposalContext}
              currentContent={data.pricing.intro}
              onDraftGenerated={(content) => update('pricing', { ...data.pricing, intro: content })}
            />
            <div>
              <label className={labelClass}>Intro</label>
              <textarea className={textareaClass} value={data.pricing.intro}
                onChange={(e) => update('pricing', { ...data.pricing, intro: e.target.value })} />
            </div>
            <div>
              <label className={labelClass}>Pricing Rows</label>
              {data.pricing.rows.map((row, i) => (
                <div key={i} className="bg-gray-50 border border-gray-100 p-3 rounded-lg mb-2 space-y-2">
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
                      <button className="text-red-400 hover:text-red-600 text-xs px-2"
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
          <div className="space-y-6">
            <div>
              <label className={labelClass}>Paragraphs</label>
              <div className="space-y-3 mt-2">
                {data.about_section.paragraphs.map((p, i) => (
                  <div key={i} className="bg-gray-50 border border-gray-100 rounded-lg p-3">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs text-gray-400 font-medium">Paragraph {i + 1}</span>
                      <button className="text-red-400 hover:text-red-600 text-xs"
                        onClick={() => update('about_section', { ...data.about_section, paragraphs: data.about_section.paragraphs.filter((_, j) => j !== i) })}>
                        Remove
                      </button>
                    </div>
                    <SectionAIToolbar
                      proposalId={proposalId}
                      sectionKey="team_qualifications"
                      fieldKey="bio"
                      context={proposalContext}
                      currentContent={p}
                      onDraftGenerated={(content) => {
                        const paras = [...data.about_section.paragraphs];
                        paras[i] = content;
                        update('about_section', { ...data.about_section, paragraphs: paras });
                      }}
                    />
                    <textarea className={`${textareaClass}`} value={p}
                      onChange={(e) => {
                        const paras = [...data.about_section.paragraphs];
                        paras[i] = e.target.value;
                        update('about_section', { ...data.about_section, paragraphs: paras });
                      }} />
                  </div>
                ))}
              </div>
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
            <SectionAIToolbar
              proposalId={proposalId}
              sectionKey="next_steps"
              fieldKey="content"
              context={proposalContext}
              currentContent={data.next_steps.steps.map((s, i) => `${i + 1}. ${s.title}`).join('\n')}
              onDraftGenerated={(content) => {
                try {
                  const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
                  const parsed = JSON.parse(cleaned) as Array<{ title: string; text: string }>;
                  if (Array.isArray(parsed) && parsed.length > 0) {
                    const steps = parsed.map((s) => ({ title: s.title ?? '', text: s.text ?? '' }));
                    update('next_steps', { ...data.next_steps, steps });
                  }
                } catch { /* AI returned invalid format — ignore */ }
              }}
            />
            <div>
              <label className={labelClass}>Steps</label>
              {data.next_steps.steps.map((step, i) => (
                <div key={i} className="bg-gray-50 border border-gray-100 p-3 rounded-lg mb-2 space-y-2">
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
        <div className="fixed top-0 left-0 right-0 bg-white border-b border-gray-200 px-6 py-3 z-50 flex items-center justify-between">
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
          <ProposalRenderer data={data} orgBranding={orgBranding} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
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
        <div className="fixed inset-0 z-50 bg-[#152134] flex flex-col items-center justify-center">
          {/* Boots avatar with pulsing gold ring */}
          <div className="relative mb-8">
            <div className="absolute -inset-3 rounded-full animate-pulse-ring" />
            <span
              className="w-20 h-20 rounded-full bg-[var(--navy)] border-4 border-[#F7B844] relative z-10 flex items-center justify-center text-white text-3xl font-extrabold select-none"
            >
              B<span className="text-[var(--gold)]">.</span>
            </span>
          </div>
          <p className="text-white text-xl font-bold mb-2">{LOADING_STEPS[loadingStep]}</p>
          <p className="text-white/50 text-sm">This usually takes 30–60 seconds</p>
          <div className="mt-8 flex gap-2">
            {LOADING_STEPS.map((_, i) => (
              <div key={i} className={`w-2 h-2 rounded-full transition-colors duration-500 ${i <= loadingStep ? 'bg-[#F7B844]' : 'bg-white/20'}`} />
            ))}
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push('/')} className="text-gray-400 hover:text-gray-900">
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-gray-900 font-bold">{data.project_name || 'New Proposal'}</h1>
            {/* Auto-save status indicator */}
            {proposalId && !showHero && (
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
                <button onClick={() => { setShowVersionHistory(true); loadVersionHistory(); }} className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-900 text-sm rounded-lg hover:bg-gray-200" title="Version History">
                  <History size={14} />
                </button>
                <button onClick={handlePublish} disabled={publishing} className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)]">
                  {publishing ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Publish
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {limitError && (
        <div className="px-6 pt-4 max-w-xl mx-auto">
          <UpgradePrompt
            resource={limitError.resource}
            current={limitError.current}
            max={limitError.max}
            monthly={limitError.resource === 'AI proposals'}
            onDismiss={() => setLimitError(null)}
          />
        </div>
      )}

      {/* ── EDITOR STATE ── */}
      <div className="flex">
          {/* Sidebar */}
          <div className="w-80 bg-white border-r border-gray-200 p-4 flex-shrink-0 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 57px)' }}>
            {/* Collapsible AI Generation Tools */}
            <button
              onClick={() => setShowAITools(!showAITools)}
              className="w-full flex items-center justify-between px-3 py-2.5 mb-4 bg-gray-50 hover:bg-gray-100 rounded-lg text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors"
            >
              <span className="flex items-center gap-2">
                <Sparkles size={14} className="text-[var(--gold)]" />
                AI Generation Tools
              </span>
              {showAITools ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>

            {showAITools && (
              <div className="mb-6 pb-6 border-b border-gray-100 space-y-4">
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
                  <p className="text-[10px] text-gray-500 mt-1">PDF, DOCX, TXT, or MD — max 10 MB. Best with meeting notes, project briefs, or scope documents.</p>
                </div>
                <div>
                  <label className={labelClass}>Meeting Notes</label>
                  <textarea
                    className={`${textareaClass} min-h-[120px] text-xs`}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Paste meeting notes or bullet points..."
                  />
                  {generating ? (
                    <button
                      onClick={cancelActiveJob}
                      className="w-full mt-2 flex items-center justify-center gap-2 px-4 py-2 bg-red-600 text-white font-bold text-sm rounded-lg hover:bg-red-700"
                    >
                      <Square size={14} />
                      Stop Generation
                    </button>
                  ) : (
                    <button
                      onClick={handleGenerateFromNotes}
                      disabled={!notes.trim()}
                      className="w-full mt-2 flex items-center justify-center gap-2 px-4 py-2 bg-[var(--teal)] text-white font-bold text-sm rounded-lg hover:opacity-90 disabled:opacity-50"
                    >
                      <Send size={14} />
                      Generate from Notes
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Section Navigation */}
            <div>
              <label className={labelClass}>Sections</label>
              <div className="space-y-1">
                {activeTabs.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors ${
                      tab === t
                        ? 'bg-[var(--gold)] text-[var(--navy)] font-bold'
                        : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
                    }`}
                  >
                    {templateLabels[t] ?? t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Editor Panel */}
          <div className="flex-1 p-6 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 57px)' }}>
            <div className="max-w-2xl">
              {templateLabels[tab] && (
                <div className="mb-4 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg">
                  <p className="text-xs text-amber-700">
                    <span className="font-semibold">Template section:</span> {templateLabels[tab]}
                  </p>
                </div>
              )}
              {showPrePopBanner && (() => {
                const partial = prePopResult && prePopResult.filled < prePopResult.attempted;
                const message = partial
                  ? prePopResult!.rateLimited
                    ? `⚠️ Pre-filled ${prePopResult!.filled} of ${prePopResult!.attempted} sections — AI rate limit reached. Try again in an hour for the rest, or use "Draft with AI" on individual sections.`
                    : `⚠️ Pre-filled ${prePopResult!.filled} of ${prePopResult!.attempted} sections — some drafts failed. Use "Draft with AI" on the empty ones to retry.`
                  : '✨ We pre-filled your sections based on your answers. Review and edit as needed.';
                const tone = partial
                  ? 'border-amber-500 bg-amber-50'
                  : 'border-[#F5A623] bg-[#FFF9E6]';
                return (
                  <div className={`mb-4 flex items-start justify-between gap-3 px-4 py-3 rounded-lg border ${tone}`}>
                    <p className="text-sm text-gray-700">{message}</p>
                    <button
                      type="button"
                      onClick={() => setShowPrePopBanner(false)}
                      className="shrink-0 text-gray-400 hover:text-gray-600 text-lg leading-none"
                      aria-label="Dismiss"
                    >
                      &times;
                    </button>
                  </div>
                );
              })()}
              {renderTabContent()}
            </div>
          </div>
        </div>

      {/* Version History Slide-over */}
      {showVersionHistory && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowVersionHistory(false)} />
          <div className="relative w-full max-w-sm bg-[var(--navy)] border-l border-white/10 h-full overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-white font-bold text-lg">Version History</h2>
                <button onClick={() => setShowVersionHistory(false)} className="text-white/40 hover:text-white text-sm">Close</button>
              </div>
              {loadingVersions ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 size={20} className="animate-spin text-white/40" />
                </div>
              ) : versions.length === 0 ? (
                <p className="text-white/40 text-sm text-center py-12">No versions saved yet. Versions are created automatically as you edit.</p>
              ) : (
                <div className="space-y-2">
                  {versions.map((v) => (
                    <div key={v.id} className="p-3 bg-white/5 border border-white/10 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-white text-sm font-medium">v{v.version_number}</span>
                          <span className={`ml-2 text-xs px-1.5 py-0.5 rounded ${
                            v.save_type === 'publish' ? 'bg-[var(--gold)]/20 text-[var(--gold)]' :
                            v.save_type === 'manual' ? 'bg-blue-500/20 text-blue-400' :
                            'bg-white/10 text-white/50'
                          }`}>
                            {v.save_type}
                          </span>
                        </div>
                        <span className="text-white/30 text-xs">
                          {new Date(v.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
