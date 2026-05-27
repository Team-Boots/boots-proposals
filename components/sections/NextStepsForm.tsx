'use client';

import SectionAIToolbar from '../SectionAIToolbar';
import type { NextStepsSectionData } from '@/lib/sections/types';
import { inputClass, labelClass, textareaClass, type SectionFormProps } from './shared';

export default function NextStepsForm({
  data,
  proposalId,
  proposalContext,
  onChange,
}: SectionFormProps<NextStepsSectionData>) {
  return (
    <div className="space-y-4">
      <SectionAIToolbar
        proposalId={proposalId}
        sectionKey="next_steps"
        fieldKey="content"
        context={proposalContext}
        currentContent={data.steps.map((s, i) => `${i + 1}. ${s.title}`).join('\n')}
        onDraftGenerated={(content) => {
          try {
            const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
            const parsed = JSON.parse(cleaned) as Array<{ title: string; text: string }>;
            if (Array.isArray(parsed) && parsed.length > 0) {
              const steps = parsed.map((s) => ({ title: s.title ?? '', text: s.text ?? '' }));
              onChange({ ...data, steps });
            }
          } catch (error) {
            if (process.env.NODE_ENV !== 'production') {
              console.warn('Failed to parse AI-generated next steps JSON', error);
            }
          }
        }}
      />
      <div>
        <label className={labelClass}>Steps</label>
        {data.steps.map((step, i) => (
          <div key={i} className="bg-gray-50 border border-gray-100 p-3 rounded-lg mb-2 space-y-2">
            <input
              className={inputClass}
              value={step.title}
              placeholder="Step title"
              onChange={(e) => {
                const steps = [...data.steps];
                steps[i] = { ...step, title: e.target.value };
                onChange({ ...data, steps });
              }}
            />
            <textarea
              className={textareaClass}
              value={step.text}
              placeholder="Step description"
              onChange={(e) => {
                const steps = [...data.steps];
                steps[i] = { ...step, text: e.target.value };
                onChange({ ...data, steps });
              }}
            />
          </div>
        ))}
      </div>
      <div>
        <label className={labelClass}>Footer</label>
        <textarea
          className={textareaClass}
          value={data.footer}
          onChange={(e) => onChange({ ...data, footer: e.target.value })}
        />
      </div>
    </div>
  );
}
