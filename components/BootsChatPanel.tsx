// components/BootsChatPanel.tsx
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Send, Loader2, X, Upload, ClipboardList, Minimize2, Check, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import BootsSummaryCard, { type ExtractedData } from './BootsSummaryCard';
import BootsChatCards, { type ChatCard } from './BootsChatCards';
import { BootsAvatarMark } from './BootsLogo';
import { PAGE_CONTEXT_GREETINGS, type PageContext } from '@/lib/prompts/page-contexts';

type ChatDispatch =
  | { status: 'dispatched'; clientId: string; clientName: string; runId: string }
  | { status: 'exists'; clientId: string; clientName: string };

const PROJECT_TYPE_LABELS: Record<string, string> = {
  web_app: 'Web Application', mobile_app: 'Mobile App', ai_automation: 'AI & Automation',
  marketing: 'Marketing Campaign', consulting: 'Consulting', design: 'Design Project', other: 'Other',
};
const BUDGET_LABELS: Record<string, string> = {
  under_5k: 'Under $5K', '5k_15k': '$5K - $15K', '15k_50k': '$15K - $50K', over_50k: '$50K+',
};
const TIMELINE_LABELS: Record<string, string> = {
  under_1_month: 'Under 1 month', '1_3_months': '1 - 3 months', '3_6_months': '3 - 6 months', over_6_months: '6+ months',
};

const TONE_LABELS: Record<string, string> = {
  professional: 'Professional & Polished',
  friendly: 'Friendly & Approachable',
  bold: 'Bold & Direct',
  technical: 'Technical & Detailed',
  warm: 'Warm & Personal',
  other: 'Other',
};

const INDUSTRY_LABELS: Record<string, string> = {
  technology: 'Technology', healthcare: 'Healthcare', marketing: 'Marketing',
  construction: 'Construction', education: 'Education', retail: 'Retail / E-com',
  legal: 'Legal', finance: 'Finance', food_bev: 'Food & Bev',
  real_estate: 'Real Estate', creative: 'Creative', other: 'Other',
};

const IDEAL_CLIENT_LABELS: Record<string, string> = {
  solo: 'Solo / Freelancer',
  small_business: 'Small Business (2–25)',
  mid_size: 'Mid-Size (25–200)',
  enterprise: 'Large Enterprise (200+)',
  consumers: 'Consumers / Individuals',
};

/** Strip markdown bold/italic markers that Claude sometimes emits despite instructions */
function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/^#{1,3}\s+/gm, '');
}

export interface BusinessProfile {
  companyName: string;
  industry: string;
  location?: string;
  services: string[];
  tone: string;
  differentiator: string;
  idealClient?: string;
  clientPainPoint?: string;
  pricing: string;
  websiteUrl?: string;
  linkedInText?: string;
  manualDescription?: string;
}

interface TemplateSummary {
  templateName?: string;
  templateType?: string;
  industry?: string;
  targetClient?: string;
  tone?: string;
  sections?: Array<{ key?: string; label: string; required?: boolean }>;
}

interface GenerationPreviewPayload {
  client: string;
  industry: string;
  projectType: string;
  budget: string;
  timeline: string;
  services?: string;
  description?: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  cards?: ChatCard[];
  cardSelection?: string;
  summary?: BusinessProfile | TemplateSummary;
  /** Template-builder: list of section labels the model is suggesting at
   * the sections-discussion step. Renders as a small amber pill card. */
  sectionsPreview?: string[];
  /** Whether the user has responded to this sections preview. */
  sectionsConfirmed?: boolean;
  /** Proposal-builder: pre-generation recap payload. When present, renders
   * an inline confirmation card with Generate / Let me edit buttons and
   * BLOCKS the auto-onGenerate fire path so the user must explicitly
   * confirm before the 60-second brain pipeline starts. McDonald's gate. */
  generationPreview?: GenerationPreviewPayload;
  /** Spine-3: when the chat tool created a client + run (or matched an
   * existing client), the route returns dispatch metadata. The card
   * renders below the assistant bubble with a link into /clients. */
  dispatch?: ChatDispatch;
}

const TEMPLATE_TYPE_LABELS: Record<string, string> = {
  proposal: 'Proposal',
  contract: 'Contract',
  sow: 'Statement of Work',
  executive_summary: 'Executive Summary',
};

interface Props {
  mode: 'builder' | 'support' | 'onboarding' | 'template';
  documentType?: 'proposal' | 'contract' | null;
  onGenerate?: (compiledNotes: string, projectType: string) => void;
  onSwitchToUpload?: () => void;
  onSwitchToNotes?: () => void;
  onClose?: () => void;
  onOnboardingComplete?: (profile: BusinessProfile) => void;
  onTemplateSave?: (templateData: Record<string, unknown>) => void;
  inline?: boolean;
  userName?: string;
  preSignupProfile?: Partial<BusinessProfile>;
  /**
   * Trust Ladder Phase 5 — the page context the user is currently
   * viewing in the portal, if any. When provided on a support-mode
   * mount, the greeting useEffect below shows a page-specific
   * opening line, and the chat API call threads pageContext through
   * so buildSupportPrompt can bias toward page-relevant FAQ answers.
   */
  pageContext?: PageContext;
  /**
   * Optional pre-populated input text. When the user lands on chat from a
   * Skill or the catch-all textarea (`?q=`), this seeds the chat input
   * without auto-sending — the user confirms with Enter. Preserves
   * McDonald's discipline at the entry boundary.
   */
  initialInput?: string;
}

function compileNotesFromExtracted(extracted: ExtractedData, documentType: string): string {
  const lines: string[] = [];
  if (extracted.clientName) lines.push('CLIENT: ' + extracted.clientName);
  if (documentType === 'proposal') {
    if (extracted.industry) lines.push('INDUSTRY: ' + (INDUSTRY_LABELS[extracted.industry] || extracted.industry));
    if (extracted.projectType) lines.push('PROJECT TYPE: ' + (PROJECT_TYPE_LABELS[extracted.projectType] || extracted.projectType));
    if (extracted.description) lines.push('DESCRIPTION: ' + extracted.description);
    if (extracted.services?.length) lines.push('SERVICES: ' + extracted.services.join(', '));
    if (extracted.budget) lines.push('BUDGET RANGE: ' + (BUDGET_LABELS[extracted.budget] || extracted.budget));
    if (extracted.timeline) lines.push('TIMELINE: ' + (TIMELINE_LABELS[extracted.timeline] || extracted.timeline));
  } else {
    if (extracted.projectName) lines.push('PROJECT: ' + extracted.projectName);
    if (extracted.scopeDescription || extracted.description) lines.push('SCOPE: ' + (extracted.scopeDescription || extracted.description));
    if (extracted.deliverables?.length) lines.push('DELIVERABLES: ' + extracted.deliverables.join(', '));
    if (extracted.paymentTerms) lines.push('PAYMENT TERMS: ' + extracted.paymentTerms);
    if (extracted.timeline) lines.push('TIMELINE: ' + extracted.timeline);
  }
  return lines.join('\n');
}

export default function BootsChatPanel({ mode, documentType, onGenerate, onSwitchToUpload, onSwitchToNotes, onClose, onOnboardingComplete, onTemplateSave, inline, userName, preSignupProfile, pageContext, initialInput }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState(initialInput ?? '');
  // Active skill (if the user invoked one before landing on this panel).
  // Read once on mount; included in every /api/chat fetch so the server
  // can prepend the skill's instructions/voice into the system prompt.
  const [activeSkill, setActiveSkill] = useState<{ id: string; name: string; emoji: string | null } | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = window.sessionStorage.getItem('boots_proposal_skill');
    if (!raw) return;
    try {
      const summary = JSON.parse(raw) as { id: string; name: string; emoji: string | null; target: string };
      // Only attach skills targeted at chat or template — onboarding/support
      // shouldn't pick up a stale skill from a prior workflow.
      if ((summary.target === 'chat' && (mode === 'builder')) || (summary.target === 'template' && mode === 'template')) {
        setActiveSkill({ id: summary.id, name: summary.name, emoji: summary.emoji });
      }
    } catch {
      // ignore corrupt summary
    }
  }, [mode]);
  const [loading, setLoading] = useState(false);
  const [extracted, setExtracted] = useState<ExtractedData>({});
  const [onboardingProfile, setOnboardingProfile] = useState<Partial<BusinessProfile>>({});
  const [onboardingStep, setOnboardingStep] = useState<number>(1);
  // Bug 2 fix: when the user clicks "Other" on a quick-reply card, we capture
  // which question they're free-texting an answer to so the textarea hint
  // can show the prompt and the next typed message is treated as a slot fill.
  const [pendingFreeText, setPendingFreeText] = useState<{ msgIndex: number; question: string } | null>(null);
  // Bug 5 fix: track how many consecutive responses have failed to fill each
  // slot the bot has asked about. If a counter reaches 2, surface a toast
  // hinting that the slot capture is stuck so the user can rephrase or pick
  // another card instead of losing their answer silently. Only the setter
  // is read directly — the current state is accessed via the functional
  // updater inside sendMessage.
  const [, setSlotCallouts] = useState<Record<string, number>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const didInitRef = useRef(false);

  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    if (mode === 'template') {
      // For template mode, generate a personalized greeting using org_brain context
      async function fetchTemplateGreeting() {
        setLoading(true);
        try {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              messages: [{ role: 'user', content: 'Start template builder' }],
              context: { mode: 'template', userName },
              skill_id: activeSkill?.id ?? null,
            }),
          });
          if (!res.ok) {
            if (res.status === 401) {
              window.location.href = '/login';
              return;
            }
            setMessages([{ role: 'assistant', content: `Hey${userName ? ' ' + userName : ''}! I'm Boots. Let's build a custom template for your business. What type of document do you need?` }]);
            return;
          }
          const data = await res.json();
          const msg: ChatMessage = { role: 'assistant', content: data.message };
          if (data.cards) msg.cards = data.cards;
          setMessages([msg]);
        } catch {
          setMessages([{ role: 'assistant', content: `Hey${userName ? ' ' + userName : ''}! Let's build a template. What type of document do you need?` }]);
        } finally {
          setLoading(false);
        }
      }
      fetchTemplateGreeting();
    } else if (mode === 'onboarding') {
      // For onboarding, send initial message to get greeting from Claude
      async function fetchGreeting() {
        setLoading(true);
        try {
          // If a pre-signup profile exists, include it in the initial message so the
          // onboarding chat can skip ahead to confirmation
          let initialContent = 'Start onboarding';
          if (preSignupProfile && Object.keys(preSignupProfile).length > 0) {
            const parts: string[] = ['Start onboarding with pre-signup profile:'];
            if (preSignupProfile.companyName) parts.push(`Company=${preSignupProfile.companyName}`);
            if (preSignupProfile.industry) parts.push(`Industry=${preSignupProfile.industry}`);
            if (preSignupProfile.services?.length) parts.push(`Services=${preSignupProfile.services.join(',')}`);
            if (preSignupProfile.tone) parts.push(`Tone=${preSignupProfile.tone}`);
            if (preSignupProfile.differentiator) parts.push(`Differentiator=${preSignupProfile.differentiator}`);
            if (preSignupProfile.location) parts.push(`Location=${preSignupProfile.location}`);
            initialContent = parts.join(' | ');

            // Pre-populate the onboarding profile state so accumulated data is correct
            mergeOnboardingExtracted(preSignupProfile as Record<string, unknown>);
          }

          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              messages: [{ role: 'user', content: initialContent }],
              context: { mode: 'onboarding', userName },
            }),
          });
          if (!res.ok) {
            if (res.status === 401) {
              window.location.href = '/login';
              return;
            }
            return;
          }
          const data = await res.json();
          const msg: ChatMessage = { role: 'assistant', content: data.message };
          if (data.cards) msg.cards = data.cards;
          setMessages([msg]);
          if (data.extracted) {
            mergeOnboardingExtracted(data.extracted);
            if (typeof data.extracted.step === 'number') setOnboardingStep(data.extracted.step);
          }
        } catch {
          toast.error('Failed to start onboarding');
        } finally {
          setLoading(false);
        }
      }
      fetchGreeting();
    } else {
      const hi = userName ? `Hey ${userName}!` : 'Hey!';
      let greeting: string;
      if (mode === 'builder') {
        greeting = `${hi} Let's build that ${documentType === 'contract' ? 'contract' : 'proposal'}. What's the project name or client?`;
      } else if (mode === 'support' && pageContext !== null && pageContext !== undefined) {
        // Trust Ladder Phase 5: page-aware greeting. Narrowed to a
        // non-null PageContext so the lookup is always defined against
        // PAGE_CONTEXT_GREETINGS (keyed by Exclude<PageContext, null>).
        const ctx: Exclude<PageContext, null> = pageContext;
        greeting = PAGE_CONTEXT_GREETINGS[ctx].replace('{hi}', hi);
      } else {
        greeting = `${hi} I'm Boots. Need help navigating? Ask me anything.`;
      }
      setMessages([{ role: 'assistant', content: greeting }]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- greeting fetched once on mount only
  }, [mode, documentType]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [loading]);

  function mergeOnboardingExtracted(data: Record<string, unknown>) {
    setOnboardingProfile((prev) => {
      const updated = { ...prev };
      if (data.companyName) updated.companyName = data.companyName as string;
      if (data.industry) updated.industry = data.industry as string;
      if (data.location) updated.location = data.location as string;
      if (data.services) updated.services = data.services as string[];
      if (data.tone) updated.tone = data.tone as string;
      if (data.differentiator) updated.differentiator = data.differentiator as string;
      if (data.idealClient) updated.idealClient = data.idealClient as string;
      if (data.clientPainPoint) updated.clientPainPoint = data.clientPainPoint as string;
      if (data.pricing !== undefined) updated.pricing = data.pricing as string;
      if (data.websiteUrl) updated.websiteUrl = data.websiteUrl as string;
      if (data.linkedInText) updated.linkedInText = data.linkedInText as string;
      if (data.manualDescription) updated.manualDescription = data.manualDescription as string;
      return updated;
    });
  }

  const sendMessage = useCallback(async (overrideText?: string) => {
    const text = overrideText || input.trim();
    if (!text || loading) return;

    const userMessage: ChatMessage = { role: 'user', content: text };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    // Bug 2 fix: any user message clears the pending-free-text state. Whether
    // they typed an answer to the prior Other-question or started a new topic,
    // the hint pill should disappear once they hit Send.
    setPendingFreeText(null);
    if (!overrideText) {
      setInput('');
      // Reset textarea height after clearing
      if (inputRef.current) inputRef.current.style.height = 'auto';
    }
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages.map(m => ({ role: m.role, content: m.content })),
          context: { mode, documentType: documentType || null, userName, pageContext: pageContext ?? null, extractedState: mode === 'onboarding' ? onboardingProfile : extracted },
          skill_id: activeSkill?.id ?? null,
        }),
      });

      if (!res.ok) {
        if (res.status === 401) {
          toast.error('Session expired — please log in again');
          window.location.href = '/login';
          return;
        }
        const err = await res.json().catch(() => ({ error: 'Chat failed' }));
        toast.error(err.error || 'Something went wrong');
        setLoading(false);
        return;
      }

      const data = await res.json();
      const assistantMsg: ChatMessage = { role: 'assistant', content: data.message };

      // Handle cards
      if (data.cards) {
        assistantMsg.cards = data.cards;
      }

      // Handle summary (onboarding / template recap). Skip on save_template
      // ack — the previous turn's recap card is still on screen and we're
      // about to navigate away, so re-attaching summary here would render a
      // duplicate recap card for the 500ms navigation window.
      if (data.summary && data.action !== 'save_template') {
        assistantMsg.summary = data.summary as BusinessProfile | TemplateSummary;
      }

      // Handle sectionsPreview (template-builder step 4). Renders as a small
      // amber pill card so the model never has to dump a section list as prose.
      if (Array.isArray(data.sectionsPreview) && data.sectionsPreview.length > 0) {
        assistantMsg.sectionsPreview = data.sectionsPreview as string[];
      }

      // Handle generationPreview (proposal-builder pre-generation gate). When
      // present, renders an inline confirmation card with Generate / Let me edit
      // buttons. The auto-onGenerate fire path is gated below so the card MUST
      // be the trigger. This is the McDonald's discipline gate.
      if (data.generationPreview && typeof data.generationPreview === 'object') {
        assistantMsg.generationPreview = data.generationPreview as GenerationPreviewPayload;
      }

      // Spine-3: dispatch metadata from create_client_and_research tool.
      if (data.dispatch && typeof data.dispatch === 'object') {
        const d = data.dispatch as ChatDispatch;
        if ((d.status === 'dispatched' || d.status === 'exists') && d.clientId && d.clientName) {
          assistantMsg.dispatch = d;
        }
      }

      setMessages((prev) => [...prev, assistantMsg]);

      // Handle extracted data
      if (data.extracted) {
        if (mode === 'onboarding') {
          mergeOnboardingExtracted(data.extracted);
          if (typeof data.extracted.step === 'number') setOnboardingStep(data.extracted.step);
        } else {
          setExtracted((prev) => {
            const merged = { ...prev };
            for (const [key, value] of Object.entries(data.extracted)) {
              if (value !== null && value !== undefined) {
                (merged as Record<string, unknown>)[key] = value;
              }
            }
            // Bug 5 fix: stuck-slot tracking. For each slot the bot has asked
            // about (i.e., already exists as a key in `prev`) that is STILL
            // null/undefined in the new extracted, increment its callout
            // counter. If it just got filled, reset to zero. If a counter
            // reaches 2, fire a toast so the user knows their answer wasn't
            // captured.
            setSlotCallouts((prevCallouts) => {
              const next = { ...prevCallouts };
              for (const key of Object.keys(prev)) {
                const filled = (merged as Record<string, unknown>)[key];
                if (filled !== null && filled !== undefined && filled !== '') {
                  delete next[key];
                } else if (key in (data.extracted as Record<string, unknown>)) {
                  next[key] = (next[key] ?? 0) + 1;
                  if (next[key] === 2) {
                    toast(`Heads up — I didn't catch your answer for "${key}". Try typing it again or picking another card.`, { icon: '⚠️' });
                  }
                }
              }
              return next;
            });
            return merged;
          });
        }
      }

      // Handle actions
      // Pre-generation gate (McDonald's discipline): when the model emits a
      // <generation_preview> block, the user MUST click Generate on the recap
      // card before we fire onGenerate(). The card render path below renders
      // the gate; auto-firing here would skip the user's confirmation moment
      // and burn 60 seconds of brain pipeline time without their explicit ok.
      // The legacy auto-fire path is preserved for any surface that doesn't
      // emit generation_preview, so this is fully backward compatible.
      if (data.action === 'generate' && onGenerate && !data.generationPreview) {
        const finalExtracted = { ...extracted, ...(data.extracted || {}) };
        const notes = compileNotesFromExtracted(finalExtracted, documentType || 'proposal');
        const projectType = finalExtracted.projectType || 'other';
        onGenerate(notes, projectType);
      }

      if (data.action === 'complete' && mode === 'onboarding' && onOnboardingComplete) {
        // Use summary if available, fall back to accumulated profile
        const base: BusinessProfile = data.summary || {
          companyName: onboardingProfile.companyName || '',
          industry: onboardingProfile.industry || '',
          location: onboardingProfile.location || '',
          services: onboardingProfile.services || [],
          tone: onboardingProfile.tone || '',
          differentiator: onboardingProfile.differentiator || '',
          idealClient: onboardingProfile.idealClient,
          clientPainPoint: onboardingProfile.clientPainPoint,
          pricing: onboardingProfile.pricing || '',
        };
        // URL fields are never included in the model's <summary> JSON — always
        // pull from accumulated extracted state which was populated throughout
        const profile: BusinessProfile = {
          ...base,
          websiteUrl: onboardingProfile.websiteUrl || base.websiteUrl,
          linkedInText: onboardingProfile.linkedInText || base.linkedInText,
          manualDescription: onboardingProfile.manualDescription || base.manualDescription,
        };
        // Small delay so user sees the confirmation message
        setTimeout(() => onOnboardingComplete(profile), 1500);
      }

      if (data.action === 'save_template' && mode === 'template' && onTemplateSave) {
        const templateData = data.extracted || {};
        setTimeout(() => onTemplateSave(templateData), 500);
      }
    } catch {
      toast.error('Failed to send message');
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, mode, documentType, extracted, onGenerate, onOnboardingComplete, onTemplateSave, onboardingProfile, userName, pageContext, activeSkill?.id]);

  function handleCardSelect(msgIndex: number, value: string) {
    // Mark card as selected in the message
    setMessages((prev) => prev.map((msg, i) => {
      if (i === msgIndex && msg.cards) {
        return { ...msg, cardSelection: value };
      }
      return msg;
    }));
    // Bug 2 fix: clicking "Other" should NOT send the literal string "Other"
    // as a chat message — that's what was causing the model to either
    // hallucinate a slot value or skip the slot entirely. Instead we open
    // the textarea so the user can type their actual answer, and we record
    // which question they're answering so the next sendMessage call carries
    // the right context.
    if (value === 'other') {
      const msg = messages[msgIndex];
      const question = msg?.content || 'Type your answer';
      setPendingFreeText({ msgIndex, question });
      // Focus the textarea so the user knows where to type. setTimeout
      // because the disabled→enabled transition needs a render tick.
      setTimeout(() => inputRef.current?.focus(), 50);
      return;
    }
    // Regular card click — find a label for the value and send as a message
    const msg = messages[msgIndex];
    const card = msg?.cards?.find(c => c.value === value);
    const label = card?.label || value;
    sendMessage(label);
  }

  function handleSummaryAction(action: 'confirm' | 'edit') {
    sendMessage(action === 'confirm' ? "Looks good!" : "Let me edit");
  }

  // McDonald's discipline gate: when the user clicks Generate on the
  // pre-generation confirmation card, fire onGenerate() with the current
  // accumulated extracted state. This is the explicit user action that
  // commits to the 60-second brain pipeline. The "Let me edit" path is
  // handled by sendMessage so the user stays in chat for one more turn.
  function handleGenerationConfirm() {
    if (!onGenerate) return;
    const notes = compileNotesFromExtracted(extracted, documentType || 'proposal');
    const projectType = (extracted.projectType as string | undefined) || 'other';
    onGenerate(notes, projectType);
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const isOnboarding = mode === 'onboarding';

  const containerClass = isOnboarding
    ? 'flex flex-col w-full h-full'
    : inline
      ? 'flex flex-col w-full max-w-2xl mx-auto h-full'
      : 'flex flex-col w-full h-full';

  return (
    <div className={containerClass}>
      {/* Header — not shown for onboarding (page has its own header) */}
      {!isOnboarding && !inline && onClose && (
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-[#F7B844]">
          <div className="flex items-center gap-3">
            <BootsAvatarMark size={32} />
            <span className="font-semibold text-sm text-[var(--navy)]">Boots</span>
          </div>
          <button onClick={onClose} className="text-[var(--navy)]/60 hover:text-[var(--navy)]">
            {inline ? <Minimize2 size={18} /> : <X size={18} />}
          </button>
        </div>
      )}

      {/* Summary card for builder mode */}
      {mode === 'builder' && (
        <div className="px-4 pt-3">
          <BootsSummaryCard extracted={extracted} documentType={documentType || 'proposal'} />
        </div>
      )}

      {/* Onboarding progress bar */}
      {isOnboarding && (
        <div className="px-5 pt-3 pb-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-white/60">Getting set up</span>
            <span className="text-xs font-semibold text-[var(--gold)]">{Math.min(onboardingStep, 9)} of 9</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/15">
            <div
              className="h-1.5 rounded-full bg-[var(--gold)] transition-all duration-500"
              style={{ width: `${Math.max(Math.min((onboardingStep / 9) * 100, 100), 8)}%` }}
            />
          </div>
        </div>
      )}

      {/* Messages */}
      <div className={`flex-1 overflow-y-auto px-4 py-4 space-y-4 ${
        isOnboarding ? '' : inline ? 'min-h-[300px]' : ''
      }`}>
        {messages.map((msg, i) => {
          const cleanContent = stripMarkdown(msg.content).trim();
          // Skip the bubble entirely when an assistant message has no text
          // (e.g. model emitted only <cards>/<summary> with no chat text).
          // The cards/summary blocks below still render via their own conditions.
          const showBubble = msg.role === 'user' || cleanContent.length > 0;
          return (
          <div key={i}>
            {showBubble && (
            <div className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'assistant' && (
                <BootsAvatarMark size={36} />
              )}
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? isOnboarding
                      ? 'bg-[var(--gold)] text-[var(--navy)] rounded-br-md font-medium'
                      : 'bg-[var(--navy)] text-white rounded-br-md'
                    : isOnboarding
                      ? 'bg-white text-[var(--navy)] rounded-bl-md shadow-sm'
                      : 'bg-gray-100 text-gray-900 rounded-bl-md'
                }`}
              >
                {cleanContent}
              </div>
            </div>
            )}

            {/* Render cards after assistant message */}
            {msg.role === 'assistant' && msg.cards && (
              <div className="ml-12 mt-3 mb-2">
                <BootsChatCards
                  cards={msg.cards}
                  columns={msg.cards.length > 6 ? 4 : 3}
                  onSelect={(value) => handleCardSelect(i, value)}
                  selected={msg.cardSelection}
                  disabled={!!msg.cardSelection}
                />
              </div>
            )}

            {/* Render sections preview pill card (template-builder step 4) */}
            {msg.role === 'assistant' && msg.sectionsPreview && msg.sectionsPreview.length > 0 && (
              <div className="ml-12 mt-3 mb-2">
                <div className="rounded-xl border bg-amber-50 border-amber-200 p-4">
                  <div className="text-xs font-semibold text-amber-900 mb-2">
                    Suggested sections ({msg.sectionsPreview.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.sectionsPreview.map((label, idx) => (
                      <span
                        key={idx}
                        className="py-1 px-2.5 bg-amber-100/60 rounded-full text-xs text-amber-800"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                  {!msg.sectionsConfirmed && i === messages.length - 1 && (
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => {
                          setMessages((prev) => prev.map((m, idx) => idx === i ? { ...m, sectionsConfirmed: true } : m));
                          sendMessage('Yes, use all of these');
                        }}
                        className="px-3 py-1.5 bg-emerald-100 text-emerald-800 text-xs font-semibold rounded-lg hover:bg-emerald-200 transition-colors"
                      >
                        Yes, use all
                      </button>
                      <button
                        onClick={() => {
                          setMessages((prev) => prev.map((m, idx) => idx === i ? { ...m, sectionsConfirmed: true } : m));
                          sendMessage('I want different sections');
                        }}
                        className="px-3 py-1.5 bg-gray-100 text-gray-700 text-xs font-semibold rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        Different sections
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Render template summary recap card */}
            {msg.role === 'assistant' && msg.summary && mode === 'template' && (() => {
              const t = msg.summary as TemplateSummary;
              return (
                <div className="ml-12 mt-3 mb-2">
                  <div className="rounded-xl border bg-amber-50 border-amber-200 p-5 shadow-sm">
                    <div className="flex items-center gap-2 mb-3">
                      <Check size={16} className="text-emerald-600" />
                      <span className="text-sm font-bold text-amber-900">Your Template Recap</span>
                    </div>
                    <div className="space-y-1.5 text-sm">
                      {t.templateName && (
                        <div><span className="text-gray-500">Name:</span> <span className="text-gray-900">{t.templateName}</span></div>
                      )}
                      {t.templateType && (
                        <div><span className="text-gray-500">Type:</span> <span className="text-gray-900">{TEMPLATE_TYPE_LABELS[t.templateType] || t.templateType}</span></div>
                      )}
                      {t.industry && (
                        <div><span className="text-gray-500">Industry:</span> <span className="text-gray-900">{INDUSTRY_LABELS[t.industry] || t.industry}</span></div>
                      )}
                      {t.targetClient && (
                        <div><span className="text-gray-500">Target Client:</span> <span className="text-gray-900">{t.targetClient}</span></div>
                      )}
                      {t.tone && (
                        <div><span className="text-gray-500">Tone:</span> <span className="text-gray-900">{TONE_LABELS[t.tone] || t.tone}</span></div>
                      )}
                      {t.sections && t.sections.length > 0 && (
                        <div className="pt-2">
                          <div className="text-gray-500 mb-1.5">Sections ({t.sections.length}):</div>
                          <div className="space-y-1">
                            {t.sections.map((s, idx) => (
                              <div key={idx} className="py-1.5 px-2.5 bg-white rounded-md border border-amber-100">
                                <span className="text-gray-900 text-xs">{s.label}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2 mt-4">
                      <button
                        onClick={() => handleSummaryAction('confirm')}
                        disabled={loading}
                        className="flex-1 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
                      >
                        Save template
                      </button>
                      <button
                        onClick={() => handleSummaryAction('edit')}
                        disabled={loading}
                        className="flex-1 py-2 text-sm font-medium rounded-lg border transition-colors border-gray-300 text-gray-700 hover:bg-gray-100"
                      >
                        Let me edit
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Render pre-generation confirmation card (proposal-builder
                McDonald's gate). When the model emits a generation_preview
                block, this card replaces the auto-fire path so the user
                must explicitly click Generate before the 60-second brain
                pipeline starts. */}
            {msg.role === 'assistant' && msg.generationPreview && mode === 'builder' && (() => {
              const g = msg.generationPreview;
              return (
                <div className="ml-12 mt-3 mb-2">
                  <div className="rounded-xl border bg-amber-50 border-amber-200 p-5 shadow-sm">
                    <div className="flex items-center gap-2 mb-3">
                      <Check size={16} className="text-emerald-600" />
                      <span className="text-sm font-bold text-amber-900">Ready to generate</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                      <div><span className="text-amber-800/70">Client:</span> <span className="text-gray-900 font-medium">{g.client}</span></div>
                      <div><span className="text-amber-800/70">Industry:</span> <span className="text-gray-900 font-medium">{g.industry}</span></div>
                      <div><span className="text-amber-800/70">Type:</span> <span className="text-gray-900 font-medium">{g.projectType}</span></div>
                      <div><span className="text-amber-800/70">Budget:</span> <span className="text-gray-900 font-medium">{g.budget}</span></div>
                      <div className="col-span-2"><span className="text-amber-800/70">Timeline:</span> <span className="text-gray-900 font-medium">{g.timeline}</span></div>
                      {g.services && (
                        <div className="col-span-2"><span className="text-amber-800/70">Services:</span> <span className="text-gray-900">{g.services}</span></div>
                      )}
                      {g.description && (
                        <div className="col-span-2"><span className="text-amber-800/70">Scope:</span> <span className="text-gray-900">{g.description}</span></div>
                      )}
                    </div>
                    <div className="flex gap-2 mt-4">
                      <button
                        onClick={handleGenerationConfirm}
                        disabled={loading}
                        className="flex-1 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
                      >
                        Generate
                      </button>
                      <button
                        onClick={() => sendMessage("Wait, let me change something")}
                        disabled={loading}
                        className="flex-1 py-2 text-sm font-medium rounded-lg border transition-colors border-gray-300 text-gray-700 hover:bg-gray-100"
                      >
                        Let me edit
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Spine-3: dispatch card — created/matched a client via the chat tool. */}
            {msg.role === 'assistant' && msg.dispatch && (() => {
              const d = msg.dispatch;
              const href = d.status === 'dispatched'
                ? `/clients?selected=${d.clientId}&run=${d.runId}`
                : `/clients?selected=${d.clientId}`;
              const isDispatched = d.status === 'dispatched';
              return (
                <div className="ml-12 mt-3 mb-2">
                  <Link
                    href={href}
                    className="block rounded-xl border bg-amber-50 border-amber-200 p-4 hover:bg-amber-100 transition-colors"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Sparkles size={16} className="text-amber-700" />
                      <span className="text-sm font-bold text-amber-900">
                        {isDispatched
                          ? `Boots is researching ${d.clientName}`
                          : `${d.clientName} is already in your clients`}
                      </span>
                    </div>
                    <div className="text-xs text-amber-800/80">
                      {isDispatched ? 'View research →' : `Open ${d.clientName} →`}
                    </div>
                  </Link>
                </div>
              );
            })()}

            {/* Render business profile summary confirmation card (onboarding) */}
            {msg.role === 'assistant' && msg.summary && mode !== 'template' && (() => {
              const p = msg.summary as BusinessProfile;
              return (
              <div className="ml-12 mt-3 mb-2">
                <div className={`rounded-xl border p-5 ${
                  isOnboarding
                    ? 'bg-white border-gray-200'
                    : 'bg-gray-50 border-gray-200'
                }`}>
                  <div className="flex items-center gap-2 mb-3">
                    <Check size={16} className="text-emerald-400" />
                    <span className={`text-sm font-bold ${isOnboarding ? 'text-gray-900' : 'text-gray-900'}`}>
                      Your Business Profile
                    </span>
                  </div>
                  <div className="space-y-1.5 text-sm">
                    {p.companyName && (
                      <div><span className="text-gray-500">Company:</span> <span className="text-gray-900">{p.companyName}</span></div>
                    )}
                    {p.industry && (
                      <div><span className="text-gray-500">Industry:</span> <span className="text-gray-900">{INDUSTRY_LABELS[p.industry] || p.industry}</span></div>
                    )}
                    {p.location && (
                      <div><span className="text-gray-500">Location:</span> <span className="text-gray-900">{p.location}</span></div>
                    )}
                    {p.tone && (
                      <div><span className="text-gray-500">Tone:</span> <span className="text-gray-900">{TONE_LABELS[p.tone] || p.tone}</span></div>
                    )}
                    {p.services?.length > 0 && (
                      <div><span className="text-gray-500">Services:</span> <span className="text-gray-900">{p.services.join(', ')}</span></div>
                    )}
                    {p.differentiator && (
                      <div><span className="text-gray-500">Differentiator:</span> <span className="text-gray-900">&ldquo;{p.differentiator}&rdquo;</span></div>
                    )}
                    {p.idealClient && (
                      <div><span className="text-gray-500">Ideal Client:</span> <span className="text-gray-900">{IDEAL_CLIENT_LABELS[p.idealClient] || p.idealClient}</span></div>
                    )}
                    {p.clientPainPoint && (
                      <div><span className="text-gray-500">Client Pain:</span> <span className="text-gray-900">&ldquo;{p.clientPainPoint}&rdquo;</span></div>
                    )}
                    {p.pricing && (
                      <div><span className="text-gray-500">Pricing:</span> <span className="text-gray-900">{p.pricing}</span></div>
                    )}
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button
                      onClick={() => handleSummaryAction('confirm')}
                      disabled={loading}
                      className="flex-1 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
                    >
                      Looks good!
                    </button>
                    <button
                      onClick={() => handleSummaryAction('edit')}
                      disabled={loading}
                      className="flex-1 py-2 text-sm font-medium rounded-lg border transition-colors border-gray-300 text-gray-700 hover:bg-gray-100"
                    >
                      Let me edit
                    </button>
                  </div>
                </div>
              </div>
              );
            })()}
          </div>
          );
        })}

        {loading && (
          <div className="flex gap-3 justify-start">
            <BootsAvatarMark size={36} />
            <div className={`rounded-2xl rounded-bl-md px-4 py-3 ${isOnboarding ? 'bg-[var(--gold)]' : 'bg-gray-100'}`}>
              <div className="flex gap-1.5">
                <div className={`w-2 h-2 rounded-full animate-bounce [animation-delay:0ms] ${isOnboarding ? 'bg-[var(--navy)]' : 'bg-gray-400'}`} />
                <div className={`w-2 h-2 rounded-full animate-bounce [animation-delay:150ms] ${isOnboarding ? 'bg-[var(--navy)]' : 'bg-gray-400'}`} />
                <div className={`w-2 h-2 rounded-full animate-bounce [animation-delay:300ms] ${isOnboarding ? 'bg-[var(--navy)]' : 'bg-gray-400'}`} />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick-start chips for template mode */}
      {mode === 'template' && messages.length <= 1 && !loading && (
        <div className="px-4 pb-2">
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Proposal Template', value: 'I want to build a proposal template' },
              { label: 'Contract Template', value: 'I want to build a contract template' },
              { label: 'SOW Template', value: 'I want to build a statement of work template' },
              { label: 'Executive Summary', value: 'I want to build an executive summary template' },
            ].map((chip) => (
              <button
                key={chip.label}
                onClick={() => sendMessage(chip.value)}
                className="px-3 py-1.5 text-xs font-semibold rounded-full bg-[var(--gold)] text-[var(--navy)] hover:bg-[var(--gold-dark)] transition-colors"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick action buttons for builder mode */}
      {mode === 'builder' && messages.length <= 1 && (onSwitchToUpload || onSwitchToNotes) && (
        <div className="px-4 pb-2 flex gap-2">
          {onSwitchToUpload && (
            <button
              onClick={onSwitchToUpload}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
            >
              <Upload size={12} /> Upload PDF
            </button>
          )}
          {onSwitchToNotes && (
            <button
              onClick={onSwitchToNotes}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
            >
              <ClipboardList size={12} /> Paste notes
            </button>
          )}
        </div>
      )}

      {/* Bug 2 fix: pending free-text hint pill — shown when the user clicked
          "Other" on a quick-reply card and is now expected to type their
          answer. Disappears as soon as the user hits Send (handled in
          sendMessage) or clicks the × on the pill. */}
      {pendingFreeText && (
        <div className="px-4 pb-2">
          <div className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs border ${
              isOnboarding
                ? 'bg-white/10 border-white/20'
                : 'bg-[var(--gold)]/15 border-[var(--gold)]/40'
            }`}>
            <span className={`truncate ${isOnboarding ? 'text-white/80' : 'text-gray-700'}`}>
              <span className="font-semibold">Typing answer to:</span>{' '}
              {pendingFreeText.question.length > 80
                ? pendingFreeText.question.slice(0, 80) + '…'
                : pendingFreeText.question}
            </span>
            <button
              onClick={() => setPendingFreeText(null)}
              className={`flex-shrink-0 ${isOnboarding ? 'text-white/50 hover:text-white/80' : 'text-gray-500 hover:text-gray-700'}`}
              aria-label="Cancel free-text answer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Input bar */}
      <div className={`px-4 py-3 ${isOnboarding ? '' : 'border-t border-gray-200'}`}>
        <div className={`flex items-end gap-2 rounded-xl px-4 py-2 border transition-all ${
          isOnboarding
            ? 'bg-white/5 border-white/15 focus-within:border-[var(--gold)] focus-within:ring-1 focus-within:ring-[var(--gold)]/30'
            : 'bg-gray-50 border-gray-200 focus-within:border-[var(--gold)] focus-within:ring-1 focus-within:ring-[var(--gold)]/30'
        }`}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              // Auto-grow: reset height then set to scrollHeight (max 4 lines ~96px)
              e.target.style.height = 'auto';
              e.target.style.height = Math.min(e.target.scrollHeight, 96) + 'px';
            }}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder={
              isOnboarding ? 'Type a message...'
              : mode === 'builder' ? 'Describe your project...'
              : 'Ask Boots anything...'
            }
            disabled={loading}
            className={`flex-1 bg-transparent text-sm outline-none resize-none ${
              isOnboarding
                ? 'text-white placeholder-white/30'
                : 'text-gray-900 placeholder-gray-400'
            }`}
            style={{ height: 'auto', maxHeight: '96px', overflowY: 'auto' }}
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading}
            className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg bg-[var(--gold)] text-[var(--navy)] disabled:opacity-30 hover:bg-[var(--gold-dark)] transition-colors mb-0.5"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
}
