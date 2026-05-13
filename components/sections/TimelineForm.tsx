'use client';

import SectionAIToolbar from '../SectionAIToolbar';
import TimelinePhaseBuilder from '../TimelinePhaseBuilder';
import type { TimelineSectionData } from '@/lib/sections/types';
import type { TimelinePhase } from '@/lib/types';
import { labelClass, type SectionFormProps } from './shared';

export default function TimelineForm({
  data,
  proposalId,
  proposalContext,
  onChange,
}: SectionFormProps<TimelineSectionData>) {
  return (
    <div className="space-y-4">
      <SectionAIToolbar
        proposalId={proposalId}
        sectionKey="timeline"
        fieldKey="phases"
        context={proposalContext}
        currentContent={data.map((p) => `${p.phase}: ${p.title}`).join('\n')}
        onDraftGenerated={(content) => {
          try {
            const cleaned = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
            const phases = JSON.parse(cleaned) as TimelinePhase[];
            if (Array.isArray(phases)) onChange(phases);
          } catch { /* AI returned invalid JSON — ignore */ }
        }}
      />
      <label className={labelClass}>Timeline Phases</label>
      <TimelinePhaseBuilder value={data} onChange={onChange} />
    </div>
  );
}
