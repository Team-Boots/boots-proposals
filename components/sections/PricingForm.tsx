'use client';

import SectionAIToolbar from '../SectionAIToolbar';
import type { PricingSectionData } from '@/lib/sections/types';
import { inputClass, labelClass, textareaClass, type SectionFormProps } from './shared';

export default function PricingForm({
  data,
  proposalId,
  proposalContext,
  onChange,
}: SectionFormProps<PricingSectionData>) {
  return (
    <div className="space-y-4">
      <SectionAIToolbar
        proposalId={proposalId}
        sectionKey="investment_resources"
        fieldKey="intro"
        context={proposalContext}
        currentContent={data.intro}
        onDraftGenerated={(content) => onChange({ ...data, intro: content })}
      />
      <div>
        <label className={labelClass}>Intro</label>
        <textarea
          className={textareaClass}
          value={data.intro}
          onChange={(e) => onChange({ ...data, intro: e.target.value })}
        />
      </div>
      <div>
        <label className={labelClass}>Pricing Rows</label>
        {data.rows.map((row, i) => (
          <div key={i} className="bg-gray-50 border border-gray-100 p-3 rounded-lg mb-2 space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <input
                className={inputClass}
                value={row.phase}
                placeholder="Phase name"
                onChange={(e) => {
                  const rows = [...data.rows];
                  rows[i] = { ...row, phase: e.target.value };
                  onChange({ ...data, rows });
                }}
              />
              <input
                className={inputClass}
                value={row.includes}
                placeholder="What's included"
                onChange={(e) => {
                  const rows = [...data.rows];
                  rows[i] = { ...row, includes: e.target.value };
                  onChange({ ...data, rows });
                }}
              />
              <div className="flex gap-2">
                <input
                  className={`${inputClass} flex-1`}
                  value={row.amount}
                  placeholder="$X,XXX"
                  onChange={(e) => {
                    const rows = [...data.rows];
                    rows[i] = { ...row, amount: e.target.value };
                    onChange({ ...data, rows });
                  }}
                />
                <button
                  className="text-red-400 hover:text-red-600 text-xs px-2"
                  onClick={() => onChange({ ...data, rows: data.rows.filter((_, j) => j !== i) })}
                >
                  &times;
                </button>
              </div>
            </div>
            <input
              className={inputClass}
              value={row.note || ''}
              placeholder="Note (optional)"
              onChange={(e) => {
                const rows = [...data.rows];
                rows[i] = { ...row, note: e.target.value };
                onChange({ ...data, rows });
              }}
            />
          </div>
        ))}
        <button
          className="text-xs text-[var(--gold)] hover:underline"
          onClick={() => onChange({ ...data, rows: [...data.rows, { phase: '', includes: '', amount: '', note: '' }] })}
        >
          + Add row
        </button>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelClass}>Total Label</label>
          <input
            className={inputClass}
            value={data.total_label}
            onChange={(e) => onChange({ ...data, total_label: e.target.value })}
          />
        </div>
        <div>
          <label className={labelClass}>Total Amount</label>
          <input
            className={inputClass}
            value={data.total_amount}
            onChange={(e) => onChange({ ...data, total_amount: e.target.value })}
          />
        </div>
      </div>
      <div>
        <label className={labelClass}>Notes (HTML)</label>
        {data.notes.map((note, i) => (
          <textarea
            key={i}
            className={`${textareaClass} mb-2`}
            value={note}
            onChange={(e) => {
              const notes = [...data.notes];
              notes[i] = e.target.value;
              onChange({ ...data, notes });
            }}
          />
        ))}
        <button
          className="text-xs text-[var(--gold)] hover:underline"
          onClick={() => onChange({ ...data, notes: [...data.notes, ''] })}
        >
          + Add note
        </button>
      </div>
    </div>
  );
}
