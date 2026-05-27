'use client';

// V2 proposal editor (Phase 4b).
//
// Reads from `proposal.sections` instead of the 9 legacy section columns,
// supports drag-reorder via @dnd-kit, plus add/remove section. Behind the
// NEXT_PUBLIC_PROPOSAL_EDITOR_V2 flag — the legacy ProposalEditor.tsx stays
// the default for everyone except dogfood until PR 4c flips the flag on.
//
// Cover stays as row metadata (project_name, client_name, subtitle, ...) and
// renders as a pinned non-draggable card at index 0 of the outline (Option B
// from the design Q&A). The `sections` array carries only the 10 SectionType
// variants, never Cover.
//
// ID stability contract (matters for React keys + drag): the editor preserves
// the IDs it loaded from the API. recordToSections is only called as a
// fallback when the proposal has no sections array yet (legacy row that was
// last touched before Phase 3 dual-write); after first save, the IDs land in
// the DB and become stable. Add Section generates a fresh crypto.randomUUID().

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  Eye,
  GripVertical,
  ImageIcon,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { recordToProposal } from '@/lib/types';
import type {
  ClientRecord,
  OrgBranding,
  ProposalContextAnswers,
  ProposalData,
  ProposalRecord,
} from '@/lib/types';
import {
  CANONICAL_SECTION_ORDER,
  SECTION_REGISTRY,
  recordToSections,
} from '@/lib/sections/registry';
import type { Section, SectionType, SectionsArray } from '@/lib/sections/types';
import { useAutoSave } from '@/lib/hooks/useAutoSave';

import ProposalRendererV2 from './ProposalRendererV2';
import { defaultSectionData, inputClass, labelClass, textareaClass } from './sections/shared';
import SummaryForm from './sections/SummaryForm';
import ProblemForm from './sections/ProblemForm';
import FeaturesForm from './sections/FeaturesForm';
import ArchitectureForm from './sections/ArchitectureForm';
import TechStackForm from './sections/TechStackForm';
import TimelineForm from './sections/TimelineForm';
import PricingForm from './sections/PricingForm';
import AboutForm from './sections/AboutForm';
import NextStepsForm from './sections/NextStepsForm';
import ComparisonForm from './sections/ComparisonForm';

interface Props {
  initial: ProposalRecord;
}

// Synthetic sentinel used by the outline only — Cover is not a section, but
// the outline needs an entry so the user can click into the Cover form. Never
// stored in `sections`; never sent to the API.
const COVER_SENTINEL = '__cover__';

function deriveSections(record: ProposalRecord): SectionsArray {
  const stored = record.sections;
  if (Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  return recordToSections(record);
}

export default function ProposalEditorV2({ initial }: Props) {
  const router = useRouter();
  const [data, setData] = useState<ProposalData>(() => recordToProposal(initial));
  const [sections, setSections] = useState<SectionsArray>(() => deriveSections(initial));
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? COVER_SENTINEL);
  const [proposalId] = useState<string>(initial.id);
  const [orgBranding, setOrgBranding] = useState<OrgBranding | undefined>(undefined);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [proposalContext, setProposalContext] = useState<ProposalContextAnswers>({});
  const [showPreview, setShowPreview] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);

  const isPublished = initial.status === 'published';

  // Auto-save: ship sections + cover-row fields together. PUT detects the
  // body.sections key and uses sectionsToColumns to dual-write the legacy
  // columns from the V2-sourced array.
  const savePayload = useMemo(() => ({
    project_name: data.project_name,
    client_name: data.client_name,
    subtitle: data.subtitle,
    prepared_for: data.prepared_for,
    cover_footer_text: data.cover_footer_text,
    date: data.date,
    version: data.version,
    client_id: data.client_id,
    images: data.images,
    sections,
    sections_included: data.sections_included,
    template_labels: data.template_labels,
  }), [data, sections]);

  const { status: autoSaveStatus, lastSavedAt } = useAutoSave({
    id: isPublished ? null : proposalId,
    data: savePayload,
    endpoint: '/api/proposals',
    delay: 5000,
    createVersions: true,
  });

  useEffect(() => {
    fetch('/api/clients')
      .then((res) => (res.ok ? res.json() : []))
      .then((c) => setClients(c))
      .catch(() => {});
    fetch('/api/org')
      .then((res) => (res.ok ? res.json() : null))
      .then((org) => {
        if (org?.branding) setOrgBranding(org.branding);
      })
      .catch(() => {});
    // Pull proposal context from sessionStorage if present (set by the AI
    // generation flow — only relevant for freshly-generated proposals).
    try {
      const raw = sessionStorage.getItem('boots_proposal_context');
      if (raw) {
        const answers = JSON.parse(raw) as ProposalContextAnswers;
        setProposalContext(answers);
      }
    } catch {
      // ignore — sessionStorage unavailable or invalid JSON
    }
  }, []);

  const updateData = useCallback(<K extends keyof ProposalData>(key: K, value: ProposalData[K]) => {
    setData((prev) => ({ ...prev, [key]: value }));
  }, []);

  const updateImage = useCallback((key: 'cover' | 'architecture' | 'about', url: string) => {
    setData((prev) => ({ ...prev, images: { ...prev.images, [key]: url } }));
  }, []);

  const updateSection = useCallback((id: string, nextData: Section['data']) => {
    setSections((prev) =>
      prev.map((s) => (s.id === id ? ({ ...s, data: nextData } as Section) : s)),
    );
  }, []);

  const updateSectionLabel = useCallback((id: string, label: string) => {
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, label } : s)));
  }, []);

  const removeSection = useCallback((id: string) => {
    setSections((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      const next = prev.filter((s) => s.id !== id);
      // If the removed section was active, jump focus to the neighbor (or Cover).
      if (activeId === id) {
        const fallback = next[idx] ?? next[idx - 1] ?? null;
        setActiveId(fallback?.id ?? COVER_SENTINEL);
      }
      return next;
    });
    setConfirmRemoveId(null);
  }, [activeId]);

  const generateSectionId = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    // Fallback for non-secure or legacy browser contexts where randomUUID is unavailable.
    return `sec-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  };

  const addSection = useCallback((type: SectionType) => {
    const meta = SECTION_REGISTRY[type];
    const newSection = {
      id: generateSectionId(),
      type,
      label: meta.defaultLabel,
      data: defaultSectionData(type),
    } as Section;
    setSections((prev) => [...prev, newSection]);
    setActiveId(newSection.id);
    setShowAddMenu(false);
  }, []);

  const presentTypes = useMemo(() => new Set(sections.map((s) => s.type)), [sections]);
  const addableTypes = useMemo(
    () => CANONICAL_SECTION_ORDER.filter((t) => !presentTypes.has(t)),
    [presentTypes],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setSections((prev) => {
      const oldIndex = prev.findIndex((s) => s.id === active.id);
      const newIndex = prev.findIndex((s) => s.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  }, []);

  const activeSection = activeId === COVER_SENTINEL
    ? null
    : sections.find((s) => s.id === activeId) ?? null;

  // -------------------- Preview mode --------------------
  if (showPreview) {
    return (
      <div>
        <div className="fixed top-0 left-0 right-0 bg-white border-b border-gray-200 px-6 py-3 z-50 flex items-center justify-between">
          <button
            onClick={() => setShowPreview(false)}
            className="flex items-center gap-2 text-gray-500 hover:text-gray-900 text-sm"
          >
            <ArrowLeft size={16} /> Back to Editor
          </button>
          <SaveBadge status={autoSaveStatus} lastSavedAt={lastSavedAt} />
        </div>
        <div className="pt-14">
          <ProposalRendererV2 data={data} sections={sections} orgBranding={orgBranding} />
        </div>
      </div>
    );
  }

  // -------------------- Edit mode --------------------
  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/proposals')}
            className="text-gray-500 hover:text-gray-900 text-sm flex items-center gap-1"
          >
            <ArrowLeft size={16} /> Proposals
          </button>
          <span className="text-gray-300">/</span>
          <span className="font-display-serif text-lg text-gray-900">
            {data.project_name || 'Untitled proposal'}
          </span>
          <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-[var(--gold)]/10 text-[var(--gold-dark)] border border-[var(--gold)]/20 font-medium">
            V2
          </span>
        </div>
        <div className="flex items-center gap-3">
          <SaveBadge status={autoSaveStatus} lastSavedAt={lastSavedAt} />
          <button
            onClick={() => setShowPreview(true)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
          >
            <Eye size={14} /> Preview
          </button>
        </div>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-[280px_1fr] gap-6 max-w-6xl mx-auto px-6 py-6">
        {/* Outline */}
        <aside className="bg-white border border-gray-200 rounded-xl p-3 h-fit sticky top-[68px] max-h-[calc(100vh-88px)] overflow-y-auto">
          <CoverOutlineCard
            active={activeId === COVER_SENTINEL}
            onClick={() => setActiveId(COVER_SENTINEL)}
            label={data.project_name || 'Cover'}
          />
          <div className="my-2 border-t border-gray-100" />
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
              <ul className="space-y-1">
                {sections.map((section, idx) => (
                  <SectionOutlineRow
                    key={section.id}
                    section={section}
                    index={idx}
                    active={activeId === section.id}
                    onClick={() => setActiveId(section.id)}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>

          <div className="mt-3 relative">
            <button
              onClick={() => setShowAddMenu((v) => !v)}
              disabled={addableTypes.length === 0}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-sm border border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-[var(--gold)] hover:text-[var(--gold-dark)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus size={14} />
              {addableTypes.length === 0 ? 'All sections added' : 'Add Section'}
            </button>
            {showAddMenu && addableTypes.length > 0 && (
              <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden z-10">
                {addableTypes.map((type) => (
                  <button
                    key={type}
                    onClick={() => addSection(type)}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
                  >
                    {SECTION_REGISTRY[type].defaultLabel}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Editor pane */}
        <main className="bg-white border border-gray-200 rounded-xl p-6 min-h-[calc(100vh-120px)]">
          {activeId === COVER_SENTINEL ? (
            <CoverPane
              data={data}
              clients={clients}
              onUpdate={updateData}
              onUpdateImage={updateImage}
            />
          ) : activeSection ? (
            <SectionPane
              section={activeSection}
              data={data}
              proposalId={proposalId}
              proposalContext={proposalContext}
              onUpdateData={(d) => updateSection(activeSection.id, d)}
              onUpdateLabel={(l) => updateSectionLabel(activeSection.id, l)}
              onRemove={() => setConfirmRemoveId(activeSection.id)}
              onUpdateImage={updateImage}
            />
          ) : (
            <p className="text-gray-600 text-sm">Select a section.</p>
          )}
        </main>
      </div>

      {/* Remove confirmation */}
      {confirmRemoveId && (
        <RemoveSectionDialog
          section={sections.find((s) => s.id === confirmRemoveId)!}
          onConfirm={() => removeSection(confirmRemoveId)}
          onCancel={() => setConfirmRemoveId(null)}
        />
      )}
    </div>
  );
}

// -------------------- Subcomponents --------------------

function SaveBadge({ status, lastSavedAt }: { status: string; lastSavedAt: Date | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const formatTimeAgo = (date: Date) => {
    const seconds = Math.floor((now - date.getTime()) / 1000);
    if (seconds < 5) return 'just now';
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
  };

  if (status === 'saving') {
    return (
      <span className="flex items-center gap-1.5 text-xs text-gray-500">
        <Loader2 size={12} className="animate-spin" /> Saving…
      </span>
    );
  }
  if (status === 'saved' && lastSavedAt) {
    return (
      <span className="flex items-center gap-1.5 text-xs text-gray-500">
        <Check size={12} className="text-green-600" /> Saved {formatTimeAgo(lastSavedAt)}
      </span>
    );
  }
  if (status === 'error') {
    return <span className="text-xs text-red-600">Save failed</span>;
  }
  return null;
}

function CoverOutlineCard({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center gap-2 ${
        active ? 'bg-[var(--gold)]/10 text-[var(--gold-dark)] font-medium' : 'text-gray-700 hover:bg-gray-50'
      }`}
    >
      <span className="text-[10px] uppercase tracking-wider text-gray-600">Cover</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function SectionOutlineRow({
  section,
  index,
  active,
  onClick,
}: {
  section: Section;
  index: number;
  active: boolean;
  onClick: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
  });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-1 rounded-lg ${
        active ? 'bg-[var(--gold)]/10' : 'hover:bg-gray-50'
      }`}
    >
      <button
        type="button"
        className="px-1 py-2 text-gray-400 hover:text-gray-700 cursor-grab active:cursor-grabbing"
        aria-label={`Drag ${section.label}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={14} />
      </button>
      <button
        onClick={onClick}
        className={`flex-1 text-left py-2 pr-2 text-sm ${
          active ? 'text-[var(--gold-dark)] font-medium' : 'text-gray-700'
        }`}
      >
        <span className="text-[10px] text-gray-600 mr-2">{String(index + 1).padStart(2, '0')}</span>
        {section.label}
      </button>
    </li>
  );
}

function CoverPane({
  data,
  clients,
  onUpdate,
  onUpdateImage,
}: {
  data: ProposalData;
  clients: ClientRecord[];
  onUpdate: <K extends keyof ProposalData>(key: K, value: ProposalData[K]) => void;
  onUpdateImage: (key: 'cover' | 'architecture' | 'about', url: string) => void;
}) {
  return (
    <>
      <h2 className="font-display-serif text-2xl text-gray-900 mb-1">Cover</h2>
      <p className="text-sm text-gray-500 mb-6">
        Cover details live on the proposal record itself, not in the sections array. They always
        appear first and can&rsquo;t be reordered.
      </p>
      <div className="space-y-4">
        <div>
          <label className={labelClass}>Client</label>
          <select
            className={inputClass}
            value={data.client_id ?? ''}
            onChange={(e) => onUpdate('client_id', e.target.value || undefined)}
          >
            <option value="">No client linked</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}{c.location ? ` - ${c.location}` : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>Project Name</label>
          <input
            className={inputClass}
            value={data.project_name}
            onChange={(e) => onUpdate('project_name', e.target.value)}
            placeholder="Project name"
          />
        </div>
        <div>
          <label className={labelClass}>Client Name</label>
          <input
            className={inputClass}
            value={data.client_name}
            onChange={(e) => onUpdate('client_name', e.target.value)}
            placeholder="Client Corp"
          />
        </div>
        <div>
          <label className={labelClass}>Subtitle</label>
          <textarea
            className={textareaClass}
            value={data.subtitle}
            onChange={(e) => onUpdate('subtitle', e.target.value)}
            placeholder="One-sentence project description"
          />
        </div>
        <div>
          <label className={labelClass}>Prepared For</label>
          <input
            className={inputClass}
            value={data.prepared_for}
            onChange={(e) => onUpdate('prepared_for', e.target.value)}
            placeholder="Client / Organization"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Date</label>
            <input
              className={inputClass}
              value={data.date}
              onChange={(e) => onUpdate('date', e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>Version</label>
            <input
              className={inputClass}
              value={data.version}
              onChange={(e) => onUpdate('version', e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className={labelClass}>Footer Text</label>
          <input
            className={inputClass}
            value={data.cover_footer_text}
            onChange={(e) => onUpdate('cover_footer_text', e.target.value)}
          />
        </div>
        <div>
          <label className={labelClass}>
            <ImageIcon size={12} className="inline mr-1" />
            Hero Image URL (optional)
          </label>
          <input
            className={inputClass}
            value={data.images?.cover ?? ''}
            onChange={(e) => onUpdateImage('cover', e.target.value)}
            placeholder="https://..."
          />
          {data.images?.cover && (
            <div className="mt-2 rounded-lg overflow-hidden border border-gray-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.images.cover}
                alt="Cover hero"
                className="w-full h-32 object-cover"
                onError={(e) => {
                  const img = e.currentTarget as HTMLImageElement;
                  img.onerror = null;
                  img.src = '';
                  img.alt = 'Cover hero image failed to load';
                }}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function SectionPane({
  section,
  data,
  proposalId,
  proposalContext,
  onUpdateData,
  onUpdateLabel,
  onRemove,
  onUpdateImage,
}: {
  section: Section;
  data: ProposalData;
  proposalId: string;
  proposalContext: ProposalContextAnswers;
  onUpdateData: (next: Section['data']) => void;
  onUpdateLabel: (label: string) => void;
  onRemove: () => void;
  onUpdateImage: (key: 'cover' | 'architecture' | 'about', url: string) => void;
}) {
  const meta = SECTION_REGISTRY[section.type];
  return (
    <>
      <div className="flex items-start justify-between gap-3 mb-6">
        <div className="flex-1">
          <div className="text-[11px] uppercase tracking-wider text-gray-600 mb-1">
            {meta.defaultLabel}
          </div>
          <input
            className="font-display-serif text-2xl text-gray-900 w-full bg-transparent border-0 focus:outline-none focus:ring-0 px-0"
            value={section.label}
            onChange={(e) => onUpdateLabel(e.target.value)}
            placeholder={meta.defaultLabel}
          />
        </div>
        <button
          onClick={onRemove}
          disabled={meta.required}
          title={meta.required ? 'Required sections cannot be removed' : 'Remove section'}
          className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-600 px-2 py-1 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Trash2 size={13} /> Remove
        </button>
      </div>
      <SectionFormDispatch
        section={section}
        data={data}
        proposalId={proposalId}
        proposalContext={proposalContext}
        onUpdateData={onUpdateData}
        onUpdateImage={onUpdateImage}
      />
    </>
  );
}

function SectionFormDispatch({
  section,
  data,
  proposalId,
  proposalContext,
  onUpdateData,
  onUpdateImage,
}: {
  section: Section;
  data: ProposalData;
  proposalId: string;
  proposalContext: ProposalContextAnswers;
  onUpdateData: (next: Section['data']) => void;
  onUpdateImage: (key: 'cover' | 'architecture' | 'about', url: string) => void;
}) {
  // Discriminated union: TS narrows section.type → section.data shape, so each
  // form gets a properly-typed onChange closure without casts.
  switch (section.type) {
    case 'summary':
      return (
        <SummaryForm
          data={section.data}
          proposalId={proposalId}
          proposalContext={proposalContext}
          onChange={onUpdateData}
        />
      );
    case 'problem':
      return (
        <ProblemForm
          data={section.data}
          proposalId={proposalId}
          proposalContext={proposalContext}
          onChange={onUpdateData}
        />
      );
    case 'features':
      return (
        <FeaturesForm
          data={section.data}
          proposalId={proposalId}
          proposalContext={proposalContext}
          onChange={onUpdateData}
        />
      );
    case 'architecture':
      return (
        <ArchitectureForm
          data={section.data}
          proposalId={proposalId}
          proposalContext={proposalContext}
          onChange={onUpdateData}
          imageUrl={data.images?.architecture}
          onImageUrlChange={(url) => onUpdateImage('architecture', url)}
        />
      );
    case 'tech_stack':
      return (
        <TechStackForm
          data={section.data}
          proposalId={proposalId}
          proposalContext={proposalContext}
          onChange={onUpdateData}
        />
      );
    case 'timeline':
      return (
        <TimelineForm
          data={section.data}
          proposalId={proposalId}
          proposalContext={proposalContext}
          onChange={onUpdateData}
        />
      );
    case 'pricing':
      return (
        <PricingForm
          data={section.data}
          proposalId={proposalId}
          proposalContext={proposalContext}
          onChange={onUpdateData}
        />
      );
    case 'about':
      return (
        <AboutForm
          data={section.data}
          proposalId={proposalId}
          proposalContext={proposalContext}
          onChange={onUpdateData}
          imageUrl={data.images?.about}
          onImageUrlChange={(url) => onUpdateImage('about', url)}
        />
      );
    case 'next_steps':
      return (
        <NextStepsForm
          data={section.data}
          proposalId={proposalId}
          proposalContext={proposalContext}
          onChange={onUpdateData}
        />
      );
    case 'comparison':
      return (
        <ComparisonForm
          data={section.data}
          proposalId={proposalId}
          proposalContext={proposalContext}
          onChange={onUpdateData}
        />
      );
  }
}

function RemoveSectionDialog({
  section,
  onConfirm,
  onCancel,
}: {
  section: Section;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  // Cancel button gets the autoFocus by sitting first in tab order. Damara's
  // McDonald's-discipline rule: a destructive action's default focus is the
  // safe option, not the destructive one.
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-xl p-6 max-w-md w-full shadow-xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="font-display-serif text-xl text-gray-900">Remove section?</h3>
            <p className="text-sm text-gray-500 mt-1">
              &ldquo;{section.label}&rdquo; will be removed from this proposal. The legacy column
              data is preserved on the row but will not render until you add the section back.
            </p>
          </div>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-700">
            <X size={18} />
          </button>
        </div>
        <div className="flex gap-2 justify-end">
          <button
            ref={cancelRef}
            onClick={onCancel}
            className="px-3 py-2 text-sm rounded-lg border border-gray-200 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-3 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 flex items-center gap-1.5"
          >
            <Trash2 size={13} /> Remove section
          </button>
        </div>
      </div>
    </div>
  );
}
