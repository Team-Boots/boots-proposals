'use client';

import type { TimelinePhase } from '@/lib/types';

interface TimelinePhaseBuilderProps {
  value: TimelinePhase[];
  onChange: (phases: TimelinePhase[]) => void;
}

const MAX_PHASES = 10;

const inputClass =
  'w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--gold)] focus:border-transparent bg-white';
const labelClass = 'block text-xs font-medium text-gray-500 mb-1';

function emptyPhase(): TimelinePhase {
  return { phase: '', title: '', duration: '', details: [], completed: false };
}

export default function TimelinePhaseBuilder({ value, onChange }: TimelinePhaseBuilderProps) {
  const phases = value.length > 0 ? value : [emptyPhase()];

  function updatePhase(index: number, patch: Partial<TimelinePhase>) {
    const updated = phases.map((p, i) => (i === index ? { ...p, ...patch } : p));
    onChange(updated);
  }

  function addPhase() {
    if (phases.length >= MAX_PHASES) return;
    onChange([...phases, emptyPhase()]);
  }

  function removePhase(index: number) {
    if (phases.length <= 1) return;
    onChange(phases.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-3">
      {phases.map((phase, i) => (
        <div key={i} className="bg-gray-50 border border-gray-100 rounded-lg p-3 space-y-3">
          <div className="flex gap-2 items-start">
            <div className="w-24 shrink-0">
              <label className={labelClass}>Phase</label>
              <input
                className={inputClass}
                value={phase.phase}
                placeholder="Phase 1"
                onChange={(e) => updatePhase(i, { phase: e.target.value })}
              />
            </div>
            <div className="flex-1">
              <label className={labelClass}>Title</label>
              <input
                className={inputClass}
                value={phase.title}
                placeholder="Discovery & Planning"
                onChange={(e) => updatePhase(i, { title: e.target.value })}
              />
            </div>
            <div className="w-28 shrink-0">
              <label className={labelClass}>Duration</label>
              <input
                className={inputClass}
                value={phase.duration}
                placeholder="2 weeks"
                onChange={(e) => updatePhase(i, { duration: e.target.value })}
              />
            </div>
            {phases.length > 1 && (
              <button
                type="button"
                onClick={() => removePhase(i)}
                className="mt-5 text-gray-300 hover:text-red-500 transition-colors text-lg leading-none"
                aria-label="Remove phase"
              >
                &times;
              </button>
            )}
          </div>

          <div>
            <label className={labelClass}>Milestones / Deliverables (one per line)</label>
            <textarea
              className={`${inputClass} min-h-[80px] resize-y`}
              value={phase.details.join('\n')}
              placeholder={'Requirements doc\nData audit\nProject kickoff plan'}
              onChange={(e) =>
                updatePhase(i, {
                  details: e.target.value.split('\n').filter((l) => l.trim().length > 0),
                })
              }
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer w-fit">
            <input
              type="checkbox"
              checked={phase.completed ?? false}
              onChange={(e) => updatePhase(i, { completed: e.target.checked })}
              className="accent-[var(--gold)]"
            />
            Mark as completed
          </label>
        </div>
      ))}

      {phases.length < MAX_PHASES && (
        <button
          type="button"
          onClick={addPhase}
          className="text-sm text-[var(--gold)] hover:underline"
        >
          + Add Phase
        </button>
      )}
    </div>
  );
}
