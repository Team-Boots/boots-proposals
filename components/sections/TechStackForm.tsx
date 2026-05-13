'use client';

import type { TechStackSectionData } from '@/lib/sections/types';
import { inputClass, labelClass, type SectionFormProps } from './shared';

export default function TechStackForm({
  data,
  onChange,
}: SectionFormProps<TechStackSectionData>) {
  return (
    <div className="space-y-4">
      <label className={labelClass}>Technologies</label>
      {data.map((t, i) => (
        <div key={i} className="flex gap-2 mb-2">
          <input
            className={`${inputClass} flex-1`}
            value={t.name}
            placeholder="Technology name"
            onChange={(e) => {
              const stack = [...data];
              stack[i] = { ...t, name: e.target.value };
              onChange(stack);
            }}
          />
          <input
            className={`${inputClass} flex-1`}
            value={t.role}
            placeholder="Role"
            onChange={(e) => {
              const stack = [...data];
              stack[i] = { ...t, role: e.target.value };
              onChange(stack);
            }}
          />
          <button
            className="text-red-400 hover:text-red-600 text-xs px-2"
            onClick={() => onChange(data.filter((_, j) => j !== i))}
          >
            &times;
          </button>
        </div>
      ))}
      <button
        className="text-xs text-[var(--gold)] hover:underline"
        onClick={() => onChange([...data, { name: '', role: '' }])}
      >
        + Add technology
      </button>
    </div>
  );
}
