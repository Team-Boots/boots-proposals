'use client';

import SectionAIToolbar from '../SectionAIToolbar';
import type { FeaturesSectionData } from '@/lib/sections/types';
import { inputClass, labelClass, textareaClass, type SectionFormProps } from './shared';

export default function FeaturesForm({
  data,
  proposalId,
  proposalContext,
  onChange,
}: SectionFormProps<FeaturesSectionData>) {
  return (
    <div className="space-y-4">
      <SectionAIToolbar
        proposalId={proposalId}
        sectionKey="implementation_scope"
        fieldKey="intro"
        context={proposalContext}
        currentContent={data.intro}
        onDraftGenerated={(content) => onChange({ ...data, intro: content })}
      />
      <div>
        <label className={labelClass}>Intro Text</label>
        <textarea
          className={textareaClass}
          value={data.intro}
          onChange={(e) => onChange({ ...data, intro: e.target.value })}
        />
      </div>
      <div>
        <label className={labelClass}>Feature Cards</label>
        {data.items.map((f, i) => (
          <div key={i} className="bg-gray-50 border border-gray-100 p-3 rounded-lg mb-2 space-y-2">
            <div className="flex gap-2">
              <input
                className={`${inputClass} flex-1`}
                value={f.title}
                placeholder="Feature title"
                onChange={(e) => {
                  const items = [...data.items];
                  items[i] = { ...f, title: e.target.value };
                  onChange({ ...data, items });
                }}
              />
              <button
                className="text-red-400 hover:text-red-600 text-xs px-2"
                onClick={() => onChange({ ...data, items: data.items.filter((_, j) => j !== i) })}
              >
                Remove
              </button>
            </div>
            <textarea
              className={textareaClass}
              value={f.text}
              placeholder="Feature description"
              onChange={(e) => {
                const items = [...data.items];
                items[i] = { ...f, text: e.target.value };
                onChange({ ...data, items });
              }}
            />
          </div>
        ))}
        <button
          className="text-xs text-[var(--gold)] hover:underline"
          onClick={() => onChange({ ...data, items: [...data.items, { title: '', text: '' }] })}
        >
          + Add feature
        </button>
      </div>
    </div>
  );
}
