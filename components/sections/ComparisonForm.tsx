'use client';

import type { ComparisonSectionData } from '@/lib/sections/types';
import { inputClass, labelClass, textareaClass, type SectionFormProps } from './shared';

export default function ComparisonForm({
  data,
  onChange,
}: SectionFormProps<ComparisonSectionData>) {
  return (
    <div className="space-y-4">
      <div>
        <label className={labelClass}>Intro</label>
        <textarea
          className={textareaClass}
          value={data.intro}
          onChange={(e) => onChange({ ...data, intro: e.target.value })}
        />
      </div>
      <div>
        <label className={labelClass}>Comparison Rows</label>
        {data.rows.map((row, i) => (
          <div key={i} className="bg-gray-50 border border-gray-100 p-3 rounded-lg mb-2 space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <input
                className={inputClass}
                value={row.capability}
                placeholder="Capability"
                onChange={(e) => {
                  const rows = [...data.rows];
                  rows[i] = { ...row, capability: e.target.value };
                  onChange({ ...data, rows });
                }}
              />
              <input
                className={inputClass}
                value={row.enterprise}
                placeholder="Enterprise / Other"
                onChange={(e) => {
                  const rows = [...data.rows];
                  rows[i] = { ...row, enterprise: e.target.value };
                  onChange({ ...data, rows });
                }}
              />
              <div className="flex gap-2">
                <input
                  className={`${inputClass} flex-1`}
                  value={row.boots}
                  placeholder="Us"
                  onChange={(e) => {
                    const rows = [...data.rows];
                    rows[i] = { ...row, boots: e.target.value };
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
          </div>
        ))}
        <button
          className="text-xs text-[var(--gold)] hover:underline"
          onClick={() => onChange({ ...data, rows: [...data.rows, { capability: '', enterprise: '', boots: '' }] })}
        >
          + Add row
        </button>
      </div>
    </div>
  );
}
