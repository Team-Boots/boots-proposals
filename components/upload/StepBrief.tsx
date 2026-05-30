'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Quote } from 'lucide-react';
import { StatusPill } from '@/components/upload/StatusPill';
import {
  DEAL_BRIEF_FIELD_LABELS,
  countMissingFields,
  isListField,
  type DealBrief,
} from '@/lib/upload-docs/deal-brief-schema';

interface Props {
  brief: DealBrief;
  onApprove: (brief: DealBrief) => void;
  onBack: () => void;
}

const FIELD_ORDER: (keyof DealBrief)[] = [
  'clientName',
  'primaryContact',
  'projectGoal',
  'painPoints',
  'deliverables',
  'budgetSignal',
  'timeline',
  'pricingModel',
  'approvalTerms',
];

const FULL_WIDTH_FIELDS = new Set<keyof DealBrief>(['projectGoal', 'painPoints', 'deliverables']);

const FIELD_PLACEHOLDERS: Partial<Record<keyof DealBrief, string>> = {
  clientName: 'e.g. Acme Dental',
  primaryContact: 'e.g. Michelle Park, Owner',
  projectGoal: 'One-paragraph summary of what they want to accomplish.',
  painPoints: 'One per line — what hurts today?',
  deliverables: 'One per line — what needs to ship?',
  budgetSignal: 'e.g. ~$25k, or "around 20-30k"',
  timeline: 'e.g. 6 weeks, kickoff in May',
  pricingModel: 'Fixed / retainer / milestone-based / hourly',
  approvalTerms: 'Signer name, deposit %, NET terms',
};

export function StepBrief({ brief: initialBrief, onApprove, onBack }: Props) {
  const [brief, setBrief] = useState<DealBrief>(initialBrief);
  const missingCount = useMemo(() => countMissingFields(brief), [brief]);

  function updateString(key: keyof DealBrief, value: string) {
    setBrief((prev) => {
      if (isListField(key)) return prev;
      return { ...prev, [key]: { ...prev[key], value } };
    });
  }
  function updateList(key: keyof DealBrief, raw: string) {
    setBrief((prev) => {
      if (!isListField(key)) return prev;
      const items = raw.split('\n').map((s) => s.trim()).filter(Boolean);
      return { ...prev, [key]: { ...prev[key], value: items } };
    });
  }

  return (
    <div className="animate-fade-in-up">
      <div className="mb-5">
        <h2 className="mb-2 text-[22px] font-extrabold tracking-tight text-[var(--navy)]">
          Review the Deal Brief
        </h2>
        <p className="max-w-[600px] text-sm leading-relaxed text-[var(--gray-500)]">
          Boots pulled this from your files. Edit anything that&apos;s off, fill in what&apos;s
          missing, then approve to draft the proposal.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {FIELD_ORDER.map((key) => {
          const field = brief[key];
          const fullWidth = FULL_WIDTH_FIELDS.has(key);
          const isMissing = field.status === 'missing';
          return (
            <div
              key={key}
              className={fullWidth ? 'md:col-span-2' : ''}
              data-testid={`brief-field-${key}`}
            >
              <div className="mb-1.5 flex items-center gap-2">
                <label
                  htmlFor={`brief-${key}`}
                  className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--gray-600)]"
                >
                  {DEAL_BRIEF_FIELD_LABELS[key]}
                </label>
                <StatusPill status={field.status} />
              </div>
              {isListField(key) ? (
                <textarea
                  id={`brief-${key}`}
                  value={(field.value as string[]).join('\n')}
                  onChange={(e) => updateList(key, e.target.value)}
                  placeholder={FIELD_PLACEHOLDERS[key]}
                  rows={Math.max(3, (field.value as string[]).length + 1)}
                  className={`w-full resize-y rounded-[10px] border bg-white px-3 py-2 text-sm leading-relaxed text-[var(--navy)] outline-none transition-colors focus:border-[var(--gold)] ${
                    isMissing
                      ? 'border-dashed border-[var(--coral)] focus:border-[var(--coral)]'
                      : 'border-[var(--gray-200)]'
                  }`}
                />
              ) : key === 'projectGoal' ? (
                <textarea
                  id={`brief-${key}`}
                  value={field.value as string}
                  onChange={(e) => updateString(key, e.target.value)}
                  placeholder={FIELD_PLACEHOLDERS[key]}
                  rows={3}
                  className={`w-full resize-y rounded-[10px] border bg-white px-3 py-2 text-sm leading-relaxed text-[var(--navy)] outline-none transition-colors focus:border-[var(--gold)] ${
                    isMissing
                      ? 'border-dashed border-[var(--coral)] focus:border-[var(--coral)]'
                      : 'border-[var(--gray-200)]'
                  }`}
                />
              ) : (
                <input
                  id={`brief-${key}`}
                  type="text"
                  value={field.value as string}
                  onChange={(e) => updateString(key, e.target.value)}
                  placeholder={FIELD_PLACEHOLDERS[key]}
                  className={`w-full rounded-[10px] border bg-white px-3 py-2 text-sm text-[var(--navy)] outline-none transition-colors focus:border-[var(--gold)] ${
                    isMissing
                      ? 'border-dashed border-[var(--coral)] focus:border-[var(--coral)]'
                      : 'border-[var(--gray-200)]'
                  }`}
                />
              )}
              {field.evidence && (
                <p className="mt-1.5 flex items-start gap-1.5 text-[11px] italic leading-snug text-[var(--gray-500)]">
                  <Quote size={11} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>{field.evidence}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>

      {missingCount > 0 && (
        <div className="mt-6 rounded-[10px] border-l-4 border-[var(--coral)] bg-[rgba(255,107,107,0.06)] px-4 py-3">
          <p className="text-sm font-semibold text-[var(--navy)]">
            {missingCount} missing detail{missingCount === 1 ? '' : 's'} — these aren&apos;t in your files.
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--gray-600)]">
            Fill them in now for a tighter first draft, or approve as-is and Boots will mark them as
            risk flags on the proposal.
          </p>
        </div>
      )}

      <div className="mt-7 flex flex-wrap items-center gap-3.5">
        <button
          type="button"
          onClick={() => onApprove(brief)}
          data-testid="brief-approve-cta"
          className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--gold)] px-5 py-2.5 text-sm font-bold text-[var(--navy)] shadow-sm transition-all hover:bg-[var(--gold-dark)]"
        >
          Approve &amp; draft proposal
          <ArrowRight size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--gray-200)] bg-white px-5 py-2.5 text-sm font-bold text-[var(--navy)] transition-colors hover:border-[var(--gold)] hover:text-[var(--gold-dark)]"
        >
          <ArrowLeft size={14} aria-hidden="true" /> Re-upload files
        </button>
      </div>
    </div>
  );
}
