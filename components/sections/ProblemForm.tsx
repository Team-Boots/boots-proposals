'use client';

import SectionAIToolbar from '../SectionAIToolbar';
import type { ProblemSectionData } from '@/lib/sections/types';
import { inputClass, labelClass, textareaClass, type SectionFormProps } from './shared';

export default function ProblemForm({
  data,
  proposalId,
  proposalContext,
  onChange,
}: SectionFormProps<ProblemSectionData>) {
  return (
    <div className="space-y-6">
      <div>
        <label className={labelClass}>Section Title</label>
        <input
          className={inputClass}
          value={data.title}
          onChange={(e) => onChange({ ...data, title: e.target.value })}
        />
      </div>
      <div>
        <label className={labelClass}>Paragraphs</label>
        <div className="space-y-3 mt-2">
          {data.paragraphs.map((p, i) => (
            <div key={i} className="bg-gray-50 border border-gray-100 rounded-lg p-3">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-gray-600 font-medium">Paragraph {i + 1}</span>
                <button
                  className="text-red-400 hover:text-red-600 text-xs"
                  onClick={() => onChange({ ...data, paragraphs: data.paragraphs.filter((_, j) => j !== i) })}
                >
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
                  const paras = [...data.paragraphs];
                  paras[i] = content;
                  onChange({ ...data, paragraphs: paras });
                }}
              />
              <textarea
                className={textareaClass}
                value={p}
                onChange={(e) => {
                  const paras = [...data.paragraphs];
                  paras[i] = e.target.value;
                  onChange({ ...data, paragraphs: paras });
                }}
              />
            </div>
          ))}
        </div>
        <button
          className="text-xs text-[var(--gold)] hover:underline mt-3"
          onClick={() => onChange({ ...data, paragraphs: [...data.paragraphs, ''] })}
        >
          + Add paragraph
        </button>
      </div>
    </div>
  );
}
