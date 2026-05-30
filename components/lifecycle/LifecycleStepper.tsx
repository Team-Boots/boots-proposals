import { Check } from 'lucide-react';
import {
  LIFECYCLE_STAGES,
  STAGE_META,
  stageIndex,
  type LifecycleStage,
} from './types';

export type LifecycleStepperVariant = 'linear' | 'kanban' | 'timeline';

export interface LifecycleStepperProps {
  currentStage: LifecycleStage;
  timestamps?: Partial<Record<LifecycleStage, string>>;
  variant?: LifecycleStepperVariant;
  className?: string;
  // Optional subset of stages to render (e.g. buyer-facing slice).
  // Defaults to all canonical stages. State math always uses canonical
  // indices via stageIndex(), so a sliced view still highlights correctly.
  stages?: readonly LifecycleStage[];
}

type StepState = 'done' | 'current' | 'future';

function stepState(stageIdx: number, currentIdx: number): StepState {
  if (stageIdx < currentIdx) return 'done';
  if (stageIdx === currentIdx) return 'current';
  return 'future';
}

export function LifecycleStepper({
  currentStage,
  timestamps,
  variant = 'linear',
  className,
  stages = LIFECYCLE_STAGES,
}: LifecycleStepperProps) {
  const currentIdx = stageIndex(currentStage);

  if (variant === 'timeline') {
    return (
      <div
        className={['rounded-2xl bg-white p-5 border', className].filter(Boolean).join(' ')}
        style={{ borderColor: 'var(--border-default)' }}
      >
        <div className="ds-eyebrow ds-eyebrow-muted mb-3">LIFECYCLE</div>
        <div className="flex flex-col gap-2">
          {stages.map((stage, i) => {
            const meta = STAGE_META[stage];
            const state = stepState(stageIndex(stage), currentIdx);
            const dotBg =
              state === 'done' ? '#0e7e76' : state === 'current' ? 'var(--gold)' : 'var(--gray-100)';
            const dotFg =
              state === 'future' ? 'var(--gray-400)' : state === 'done' ? '#fff' : 'var(--navy)';
            const labelColor = state === 'future' ? 'var(--gray-400)' : 'var(--navy)';
            return (
              <div key={stage} className="flex items-center gap-3">
                <div
                  className="grid place-items-center rounded-full font-bold flex-none"
                  style={{
                    width: 26,
                    height: 26,
                    background: dotBg,
                    color: dotFg,
                    fontSize: 11,
                  }}
                  aria-hidden="true"
                >
                  {state === 'done' ? <Check size={12} strokeWidth={3} /> : i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <div
                    className="text-[13px] font-bold truncate"
                    style={{ color: labelColor }}
                  >
                    {meta.label}
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--fg-muted)' }}>
                    {timestamps?.[stage] ?? meta.meta}
                  </div>
                </div>
                {state === 'current' && <span className="pill pill-review">Pending</span>}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (variant === 'kanban') {
    return (
      <div
        className={['grid gap-2', className].filter(Boolean).join(' ')}
        style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}
      >
        {stages.map((stage, i) => {
          const meta = STAGE_META[stage];
          const state = stepState(stageIndex(stage), currentIdx);
          const eyebrowText =
            state === 'done' ? '✓ DONE' : state === 'current' ? 'NOW' : `STEP ${i + 1}`;
          return (
            <div
              key={stage}
              className="rounded-[10px] px-3 py-2.5"
              style={{
                background: state === 'current' ? 'var(--gold)' : 'var(--white)',
                border: `1px solid ${state === 'current' ? 'var(--gold-dark)' : 'var(--border-default)'}`,
                opacity: state === 'future' ? 0.55 : 1,
              }}
            >
              <div
                className="ds-eyebrow"
                style={{ color: state === 'current' ? 'var(--navy)' : 'var(--fg-muted)' }}
              >
                {eyebrowText}
              </div>
              <div
                className="text-[13px] font-bold mt-1"
                style={{ color: 'var(--navy)' }}
              >
                {meta.label}
              </div>
              <div
                className="text-[11px] mt-0.5"
                style={{ color: state === 'current' ? 'rgba(21,33,52,0.7)' : 'var(--fg-muted)' }}
              >
                {timestamps?.[stage] ?? meta.meta}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // linear (default)
  return (
    <div className={['lifecycle', className].filter(Boolean).join(' ')}>
      {stages.map((stage, i) => {
        const meta = STAGE_META[stage];
        const state = stepState(stageIndex(stage), currentIdx);
        return (
          <div key={stage} className={`lc-step lc-${state}`}>
            <div className="lc-num">
              {state === 'done' ? (
                <span className="lc-check" aria-hidden="true">
                  <Check size={9} strokeWidth={3} />
                </span>
              ) : (
                <span>{String(i + 1).padStart(2, '0')}</span>
              )}
              {state === 'current' && <span style={{ color: 'var(--navy)' }}>NOW</span>}
            </div>
            <div className="lc-label">{meta.label}</div>
            <div className="lc-meta">{timestamps?.[stage] ?? meta.meta}</div>
          </div>
        );
      })}
    </div>
  );
}
