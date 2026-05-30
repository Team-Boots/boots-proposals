'use client';

import { useEffect, useState } from 'react';
import { ClipboardList, LayoutTemplate, MessageSquare, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import type { Skill, SkillTarget } from '@/lib/skills/types';
import {
  SKILL_INSTRUCTIONS_MAX,
  SKILL_TEMPLATE_SKELETON_MAX,
  SKILL_VOICE_NOTES_MAX,
} from '@/lib/skills/types';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated?: (skill: Skill) => void;
  onUpdated?: (skill: Skill) => void;
  prefill?: {
    name?: string;
    target?: SkillTarget;
    seed_prompt?: string | null;
    emoji?: string;
  } | null;
  // When provided, the dialog opens in edit mode and submits via PATCH instead of POST.
  editing?: Skill | null;
}

const TARGET_OPTIONS: ReadonlyArray<{
  value: SkillTarget;
  label: string;
  description: string;
  icon: typeof MessageSquare;
  iconBg: string;
  iconColor: string;
}> = [
  {
    value: 'chat',
    label: 'Chat with Boots',
    description: 'Open a chat seeded with your prompt.',
    icon: MessageSquare,
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-600',
  },
  {
    value: 'notes',
    label: 'Paste Notes',
    description: 'Open Notes pre-filled with your seed text.',
    icon: ClipboardList,
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
  },
  {
    value: 'upload',
    label: 'Upload Docs',
    description: 'Open Upload with your skill name as the working title.',
    icon: Upload,
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
  },
  {
    value: 'template',
    label: 'Build Template',
    description: 'Open the template builder seeded with your skeleton.',
    icon: LayoutTemplate,
    iconBg: 'bg-purple-50',
    iconColor: 'text-purple-600',
  },
];

const TABS = ['basics', 'instructions', 'template', 'voice'] as const;
type Tab = (typeof TABS)[number];

const TAB_LABELS: Record<Tab, string> = {
  basics: 'Basics',
  instructions: 'Instructions',
  template: 'Template',
  voice: 'Voice',
};

export default function SkillCreatorDialog({ open, onClose, onCreated, onUpdated, prefill, editing }: Props) {
  const [tab, setTab] = useState<Tab>('basics');
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [target, setTarget] = useState<SkillTarget>('chat');
  const [seedPrompt, setSeedPrompt] = useState('');
  const [instructions, setInstructions] = useState('');
  const [templateSkeleton, setTemplateSkeleton] = useState('');
  const [voiceNotes, setVoiceNotes] = useState('');
  const [scopeIndustry, setScopeIndustry] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isEditing = Boolean(editing);

  // Resync form state from props every time the dialog opens.
  // Without this, opening one skill's edit then another's would show stale data,
  // because useState only reads its initializer on first mount.
  useEffect(() => {
    if (!open) return;
    setTab('basics');
    setSubmitting(false);
    if (editing) {
      setName(editing.name);
      setEmoji(editing.emoji ?? '');
      setTarget(editing.target);
      setSeedPrompt(editing.seed_prompt ?? '');
      setInstructions(editing.instructions ?? '');
      setTemplateSkeleton(editing.template_skeleton ?? '');
      setVoiceNotes(editing.voice_notes ?? '');
      setScopeIndustry(editing.scope_industry ?? '');
    } else {
      setName(prefill?.name ?? '');
      setEmoji(prefill?.emoji ?? '');
      setTarget(prefill?.target ?? 'chat');
      setSeedPrompt(prefill?.seed_prompt ?? '');
      setInstructions('');
      setTemplateSkeleton('');
      setVoiceNotes('');
      setScopeIndustry('');
    }
  }, [open, editing, prefill]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        emoji: emoji.trim() || null,
        target,
        seed_prompt: seedPrompt.trim() || null,
        instructions: instructions.trim() || null,
        template_skeleton: templateSkeleton.trim() || null,
        voice_notes: voiceNotes.trim() || null,
        scope_industry: scopeIndustry.trim() || null,
      };
      const res = await fetch(
        editing ? `/api/skills/${editing.id}` : '/api/skills',
        {
          method: editing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      if (res.status === 403) {
        const body = await res.json().catch(() => ({}));
        toast.error(`Skill limit reached (${body.current}/${body.max}). Upgrade to add more.`);
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast.error(body?.error === 'invalid_input' ? 'Please check the form fields.' : 'Could not save skill.');
        return;
      }
      const skill = (await res.json()) as Skill;
      toast.success(editing ? 'Skill updated' : 'Skill saved');
      if (editing) {
        onUpdated?.(skill);
      } else {
        onCreated?.(skill);
      }
      onClose();
    } catch {
      toast.error('Could not save skill.');
    } finally {
      setSubmitting(false);
    }
  }

  const intelligenceFieldsCount =
    Number(Boolean(instructions.trim())) +
    Number(Boolean(templateSkeleton.trim())) +
    Number(Boolean(voiceNotes.trim()));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit skill' : 'Create a new skill'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[92vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-gray-900 font-bold text-lg">{isEditing ? 'Edit skill' : 'New skill'}</h2>
            <p className="text-[11px] text-gray-500">
              {intelligenceFieldsCount === 0
                ? 'Just basics → a routing shortcut. Add Instructions / Template / Voice to make Boots smarter when this skill is active.'
                : `Boots will inject ${intelligenceFieldsCount} layer${intelligenceFieldsCount > 1 ? 's' : ''} of context when this skill is active.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-gray-400 hover:text-gray-700 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex border-b border-gray-100 px-6">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              data-testid={`skill-tab-${t}`}
              className={`px-3 py-2 text-xs font-bold uppercase tracking-wide border-b-2 transition-colors -mb-px ${
                tab === t
                  ? 'border-[var(--gold)] text-[var(--navy)]'
                  : 'border-transparent text-gray-400 hover:text-gray-700'
              }`}
            >
              {TAB_LABELS[t]}
              {t !== 'basics' &&
                ((t === 'instructions' && instructions.trim()) ||
                  (t === 'template' && templateSkeleton.trim()) ||
                  (t === 'voice' && voiceNotes.trim())) && (
                  <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-[var(--gold)]" />
                )}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5 overflow-y-auto flex-1">
          {tab === 'basics' && (
            <div className="space-y-5">
              <div className="flex gap-3">
                <div className="w-20">
                  <label htmlFor="skill-emoji" className="block text-xs font-semibold text-gray-700 mb-1">Icon</label>
                  <input
                    id="skill-emoji"
                    type="text"
                    value={emoji}
                    onChange={(e) => setEmoji(e.target.value)}
                    placeholder="🏠"
                    maxLength={4}
                    className="w-full text-center text-2xl border border-gray-200 rounded-lg py-2 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
                  />
                  <p className="text-[10px] text-gray-400 mt-1 leading-tight">
                    Tap a preset below, type your own, or right-click for the system picker.
                  </p>
                </div>
                <div className="flex-1">
                  <label htmlFor="skill-name" className="block text-xs font-semibold text-gray-700 mb-1">Name</label>
                  <input
                    id="skill-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Roofing inspection from drone photos"
                    maxLength={80}
                    required
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
                  />
                </div>
              </div>

              <EmojiPicker selected={emoji} onPick={setEmoji} />

              <div>
                <span className="block text-xs font-semibold text-gray-700 mb-2">When I tap this skill, open…</span>
                <div className="grid grid-cols-2 gap-2">
                  {TARGET_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const selected = target === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`flex items-start gap-2 p-3 rounded-lg border cursor-pointer transition-all ${
                          selected
                            ? 'border-[var(--gold)] bg-[var(--gold)]/5'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="skill-target"
                          value={opt.value}
                          checked={selected}
                          onChange={() => setTarget(opt.value)}
                          className="sr-only"
                        />
                        <div className={`w-7 h-7 rounded-md ${opt.iconBg} flex items-center justify-center shrink-0`}>
                          <Icon size={14} className={opt.iconColor} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold text-gray-900">{opt.label}</div>
                          <div className="text-[11px] text-gray-500 leading-snug">{opt.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="skill-seed" className="block text-xs font-semibold text-gray-700">
                    Seed text (optional)
                  </label>
                  {seedPrompt.trim().length === 0 && (
                    <button
                      type="button"
                      onClick={() => setSeedPrompt(SEED_EXAMPLES[target])}
                      data-testid="skill-use-example"
                      className="text-[11px] font-semibold text-[var(--gold-dark)] hover:text-[var(--navy)] underline-offset-2 hover:underline"
                    >
                      Use example
                    </button>
                  )}
                </div>
                <textarea
                  id="skill-seed"
                  value={seedPrompt}
                  onChange={(e) => setSeedPrompt(e.target.value)}
                  rows={3}
                  placeholder={
                    target === 'chat'
                      ? "What you'd say to start the chat — Boots will use this as your first message."
                      : target === 'notes'
                        ? 'Pre-fill the notes textarea with this text every time.'
                        : target === 'template'
                          ? 'Optional: a description for the template builder to start from.'
                          : 'Optional: short note shown when this skill opens Upload.'
                  }
                  maxLength={4000}
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 resize-none focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
                />
              </div>

              <div>
                <label htmlFor="skill-scope-industry" className="block text-xs font-semibold text-gray-700 mb-1">
                  Scope: industry (optional)
                </label>
                <input
                  id="skill-scope-industry"
                  type="text"
                  value={scopeIndustry}
                  onChange={(e) => setScopeIndustry(e.target.value)}
                  placeholder="e.g. Med spa, Roofing, SaaS"
                  maxLength={120}
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30"
                />
                <p className="text-[11px] text-gray-400 mt-1">
                  Used later to auto-suggest this skill when you start a chat about a matching client. Leave blank for general-purpose skills.
                </p>
              </div>
            </div>
          )}

          {tab === 'instructions' && (
            <SkillMarkdownTab
              id="skill-instructions"
              label="Skill instructions"
              value={instructions}
              onChange={setInstructions}
              max={SKILL_INSTRUCTIONS_MAX}
              hint="Tell Boots how this skill should behave. Use markdown — headers, lists, example prompts. This becomes part of the AI system prompt every time the skill is active."
              placeholder={INSTRUCTIONS_PLACEHOLDER}
            />
          )}

          {tab === 'template' && (
            <SkillMarkdownTab
              id="skill-template-skeleton"
              label="Output template"
              value={templateSkeleton}
              onChange={setTemplateSkeleton}
              max={SKILL_TEMPLATE_SKELETON_MAX}
              hint="Markdown skeleton with [placeholders]. When the skill is active during proposal generation, Boots will render into this exact structure. Headers (## / ###) will become section names."
              placeholder={TEMPLATE_PLACEHOLDER}
            />
          )}

          {tab === 'voice' && (
            <SkillMarkdownTab
              id="skill-voice-notes"
              label="Voice & pricing notes"
              value={voiceNotes}
              onChange={setVoiceNotes}
              max={SKILL_VOICE_NOTES_MAX}
              hint="Tone, pricing patterns, payment terms, inclusion/exclusion conventions. Folded into every chat reply, every section draft, every generation."
              placeholder={VOICE_PLACEHOLDER}
            />
          )}
        </form>

        <div className="flex items-center justify-end gap-2 px-6 py-3 border-t border-gray-100 bg-gray-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            onClick={handleSubmit}
            disabled={!name.trim() || submitting}
            className="px-5 py-2 text-sm font-bold rounded-lg bg-[var(--gold)] text-[var(--navy)] hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-40"
          >
            {submitting ? 'Saving…' : isEditing ? 'Save changes' : 'Save skill'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface MarkdownTabProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  hint: string;
  placeholder: string;
}

function SkillMarkdownTab({ id, label, value, onChange, max, hint, placeholder }: MarkdownTabProps) {
  const length = value.length;
  const overLimit = length > max;
  const isEmpty = value.trim().length === 0;
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <label htmlFor={id} className="block text-xs font-semibold text-gray-700">{label}</label>
        {isEmpty && (
          <button
            type="button"
            onClick={() => onChange(placeholder)}
            data-testid="skill-use-example"
            className="text-[11px] font-semibold text-[var(--gold-dark)] hover:text-[var(--navy)] underline-offset-2 hover:underline"
          >
            Use example
          </button>
        )}
      </div>
      <p className="text-[11px] text-gray-500 mb-2 leading-relaxed">{hint}</p>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={14}
        className={`w-full text-xs font-mono border rounded-lg px-3 py-2 resize-y focus:outline-none focus:ring-1 transition-colors ${
          overLimit
            ? 'border-red-400 focus:border-red-500 focus:ring-red-300'
            : 'border-gray-200 focus:border-[var(--gold)] focus:ring-[var(--gold)]/30'
        }`}
      />
      <div className={`text-[11px] mt-1 text-right ${overLimit ? 'text-red-600 font-semibold' : 'text-gray-400'}`}>
        {length.toLocaleString()} / {max.toLocaleString()} characters
      </div>
    </div>
  );
}

// Curated emoji set — proposal/contract/services/business themed. No 🧠 brain.
// Inline grid (no popover) keeps z-index simple and tab order predictable.
const EMOJI_GROUPS: ReadonlyArray<{ label: string; emojis: string[] }> = [
  { label: 'Docs', emojis: ['📝', '📄', '📋', '📑', '📂', '🗂️'] },
  { label: 'Sales & Money', emojis: ['💰', '💵', '💳', '🤝', '💼', '🏷️', '📈', '💎'] },
  { label: 'Services & Trades', emojis: ['🔧', '🔨', '🛠️', '🏗️', '🏠', '🏢', '🚚', '🪚'] },
  { label: 'Speed & Focus', emojis: ['⚡', '🚀', '✨', '🎯', '⏱️', '🔥'] },
  { label: 'Industries', emojis: ['🏥', '🍔', '🛒', '✂️', '🎨', '📸', '🌱', '🍷'] },
  { label: 'Status', emojis: ['✅', '⭐', '🏆', '💯', '🎉', '🎁'] },
];

interface EmojiPickerProps {
  selected: string;
  onPick: (emoji: string) => void;
}

function EmojiPicker({ selected, onPick }: EmojiPickerProps) {
  return (
    <div>
      <span className="block text-xs font-semibold text-gray-700 mb-2">Quick picks</span>
      <div className="space-y-2">
        {EMOJI_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="text-[10px] uppercase tracking-wide text-gray-400 mb-1">{group.label}</div>
            <div className="flex flex-wrap gap-1">
              {group.emojis.map((e) => {
                const isSelected = selected === e;
                return (
                  <button
                    key={e}
                    type="button"
                    onClick={() => onPick(e)}
                    aria-label={`Use ${e} as the skill icon`}
                    aria-pressed={isSelected}
                    data-testid="skill-emoji-preset"
                    className={`w-8 h-8 rounded-md text-lg flex items-center justify-center transition-colors ${
                      isSelected
                        ? 'bg-[var(--gold)]/20 ring-1 ring-[var(--gold)]'
                        : 'hover:bg-gray-100'
                    }`}
                  >
                    {e}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const SEED_EXAMPLES: Record<SkillTarget, string> = {
  chat: "I'm writing a proposal for a new client. The project is [describe scope]. Their pain point is [problem]. My pricing is [range]. Help me draft the opening section.",
  notes: 'Client: [name]\nIndustry: [industry]\nProject: [describe scope]\nDeliverables: [list]\nTimeline: [weeks]\nBudget signal: [range]\nNotes from call: [paste raw notes]',
  template: 'A two-option proposal: a "Standard" tier and a "Premium" tier. Each has Scope, Deliverables, Timeline, Investment, and What\'s NOT included sections. End with a payment schedule and signature block.',
  upload: 'Drop the discovery call transcript or RFP here — I\'ll extract the scope, deliverables, and pricing signals into a deal brief.',
};

const INSTRUCTIONS_PLACEHOLDER = `# Proposal Writer

## Overview

This skill helps me create professional, persuasive proposals that win deals.

**Use Cases:**
- Sales proposals and quotes
- Project proposals
- RFP responses

## How to Use

1. Tell me about the opportunity (client, project, requirements)
2. Share my solution and pricing
3. Specify the proposal type and length needed
4. I'll create a structured, compelling proposal

**Example prompts:**
- "Create a proposal for website redesign services"
- "Write a partnership proposal for joint marketing"`;

const TEMPLATE_PLACEHOLDER = `# [Project Name] Proposal

**Prepared for:** [Client Company]
**Prepared by:** [Your Company]
**Date:** [Date]

---

## Executive Summary

[2-3 paragraph overview of the opportunity, your solution, and key benefits.]

## Investment

### Pricing Options

**Option A: [Name]**
| Item | Price |
|------|-------|
| [Service/Product] | $X,XXX |
| **Total** | **$X,XXX** |

### Payment Terms
- 50% deposit on signing
- 50% on delivery`;

const VOICE_PLACEHOLDER = `- Tone: confident, technical, never salesy
- Always offer at least 2 pricing options (good / better)
- Payment terms default to 50% deposit, 50% on delivery
- Always include a "What's NOT included" section
- Avoid filler phrases like "In conclusion" or "As we move forward"
- Use the client's industry vocabulary, not generic SaaS speak`;
