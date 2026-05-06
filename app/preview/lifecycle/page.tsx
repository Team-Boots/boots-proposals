import {
  LIFECYCLE_STAGES,
  LifecycleStepper,
  STAGE_META,
  StagePill,
  type LifecycleStage,
  type LifecycleStepperVariant,
  type StagePillVariant,
} from '@/components/lifecycle';

export const metadata = {
  title: 'Lifecycle Stepper Preview · Boots',
  robots: 'noindex',
};

const MOCK_TIMESTAMPS: Partial<Record<LifecycleStage, string>> = {
  generated: 'Apr 28 · 9:14a',
  reviewed: 'Apr 28 · 11:02a',
  sent: 'Apr 28 · 11:04a',
  viewed: 'Apr 29 · just now',
};

const VARIANTS: { id: LifecycleStepperVariant; label: string; note: string }[] = [
  { id: 'linear', label: 'Linear (default)', note: 'Used at the top of Proposal Detail.' },
  { id: 'kanban', label: 'Kanban tiles', note: 'Used as a wide section header on the Pipeline.' },
  { id: 'timeline', label: 'Vertical timeline', note: 'Used in the Proposal Detail right rail.' },
];

const SIDE_STATE_PILLS: { variant: StagePillVariant; label: string }[] = [
  { variant: 'changes', label: 'Changes requested' },
  { variant: 'approved', label: 'Approved' },
  { variant: 'rfp', label: 'RFP' },
  { variant: 'lost', label: 'Lost' },
  { variant: 'completed', label: 'Completed' },
];

export default function LifecyclePreviewPage() {
  return (
    <main
      className="min-h-screen px-6 py-10"
      style={{ background: 'var(--bg-app, var(--apple-gray))' }}
    >
      <div className="mx-auto max-w-6xl space-y-12">
        <header className="space-y-2">
          <div className="ds-eyebrow">PR 1 · DESIGN PREVIEW</div>
          <h1 className="ds-h3" style={{ color: 'var(--navy)' }}>
            Lifecycle stepper + stage pill
          </h1>
          <p className="ds-body-sm">
            Local-only route for visual QA. Not linked from the portal nav. Compare each variant
            against{' '}
            <code className="ds-code">docs/architecture/lifecycle-stepper.png</code> /{' '}
            <code className="ds-code">vertical-timeline.png</code>.
          </p>
        </header>

        {VARIANTS.map(({ id, label, note }) => (
          <section key={id} className="space-y-4">
            <div className="flex items-baseline gap-3">
              <h2 className="ds-h5" style={{ color: 'var(--navy)' }}>
                {label}
              </h2>
              <span className="ds-helper">{note}</span>
            </div>

            <div className="space-y-3">
              {LIFECYCLE_STAGES.map((stage) => (
                <div key={stage} className="space-y-1">
                  <div className="ds-eyebrow ds-eyebrow-muted">
                    Current stage: {STAGE_META[stage].label.toLowerCase()}
                  </div>
                  <LifecycleStepper
                    currentStage={stage}
                    variant={id}
                    timestamps={MOCK_TIMESTAMPS}
                  />
                </div>
              ))}
            </div>
          </section>
        ))}

        <section className="space-y-4">
          <div className="flex items-baseline gap-3">
            <h2 className="ds-h5" style={{ color: 'var(--navy)' }}>
              Stage pills
            </h2>
            <span className="ds-helper">
              Lifecycle stages (top row) + side states (bottom row).
            </span>
          </div>

          <div
            className="rounded-2xl bg-white p-5"
            style={{ border: '1px solid var(--border-default)' }}
          >
            <div className="ds-eyebrow ds-eyebrow-muted mb-2">LIFECYCLE STAGES</div>
            <div className="flex flex-wrap gap-2 mb-5">
              {LIFECYCLE_STAGES.map((stage) => (
                <StagePill key={stage} stage={stage} />
              ))}
            </div>

            <div className="ds-eyebrow ds-eyebrow-muted mb-2">SIDE STATES</div>
            <div className="flex flex-wrap gap-2">
              {SIDE_STATE_PILLS.map(({ variant, label }) => (
                <StagePill key={variant} variant={variant} label={label} />
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
