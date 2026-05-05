'use client';

import { Fragment } from 'react';

interface StepIndicatorProps {
  step: 1 | 2 | 3 | 4;
}

const DOTS: Array<1 | 2 | 3 | 4> = [1, 2, 3, 4];

export function StepIndicator({ step }: StepIndicatorProps) {
  return (
    <div
      className="mb-7 flex items-center"
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={4}
      aria-valuenow={step}
    >
      {DOTS.map((n, i) => {
        const state: 'done' | 'active' | 'pending' =
          n < step ? 'done' : n === step ? 'active' : 'pending';
        const lineState = state;
        const dotBg =
          state === 'done'
            ? 'bg-[var(--gold)] text-[var(--navy)]'
            : state === 'active'
              ? 'bg-[var(--navy)] text-white shadow-[0_0_0_4px_rgba(21,33,52,0.08)]'
              : 'bg-[var(--gray-200)] text-[var(--gray-500)]';

        return (
          <Fragment key={n}>
            <div
              className={`grid h-8 w-8 flex-none place-items-center rounded-full text-sm font-bold transition-all ${dotBg}`}
              aria-current={state === 'active' ? 'step' : undefined}
            >
              {state === 'done' ? '✓' : n}
            </div>
            {i < DOTS.length - 1 && (
              <div
                className={`relative h-0.5 flex-1 overflow-hidden ${
                  lineState === 'done' ? 'bg-[var(--gold)]' : 'bg-[var(--gray-200)]'
                }`}
              >
                {lineState === 'active' && (
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(90deg, var(--gold) 50%, var(--gray-200) 50%)',
                    }}
                  />
                )}
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
