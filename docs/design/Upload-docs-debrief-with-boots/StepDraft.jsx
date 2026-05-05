// Step 4 — Drafting → Done. Progress bar fills, then we show the
// "Draft created" panel with confidence, risk flags, and CTAs.

const DRAFT_STAGES = [
  { label: 'Loading client intel',     pct: 18, ms: 700 },
  { label: 'Composing executive summary', pct: 38, ms: 900 },
  { label: 'Building scope & deliverables', pct: 58, ms: 1000 },
  { label: 'Pricing options + assumptions', pct: 78, ms: 900 },
  { label: 'Final review by Boots',    pct: 96, ms: 800 },
  { label: 'Done',                     pct: 100, ms: 400 },
];

function StepDraft({ brief, onRestart }) {
  const [stage, setStage] = React.useState(0);
  const [done, setDone] = React.useState(false);

  React.useEffect(() => {
    if (stage >= DRAFT_STAGES.length) { setDone(true); return; }
    const t = setTimeout(() => setStage((s) => s + 1), DRAFT_STAGES[stage].ms);
    return () => clearTimeout(t);
  }, [stage]);

  if (!done) {
    const cur = DRAFT_STAGES[Math.min(stage, DRAFT_STAGES.length - 1)];
    return (
      <div className="fade-in">
        <div className="drafting-shell">
          <div className="drafting-glow" aria-hidden></div>
          <h2 className="drafting-title">Drafting your proposal</h2>
          <p className="drafting-sub">{cur.label}…</p>
          <div className="draft-progress">
            <div className="draft-progress-bar">
              <div className="draft-progress-fill" style={{ width: cur.pct + '%' }} />
            </div>
            <div className="draft-progress-meta">
              <span>{cur.pct}%</span>
              <span>~{Math.max(1, Math.ceil((100 - cur.pct) / 12))}s remaining</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Compute risk flags from missing fields
  const missing = [
    !brief.timeline.value && { ok: false, text: 'Timeline missing', meta: 'Not in source files' },
    !brief.pricing.value && { ok: false, text: 'Pricing model not confirmed', meta: 'Add before sending' },
    !brief.approval.value && { ok: false, text: 'Approval terms blank', meta: 'Boots will use your default MSA' },
  ].filter(Boolean);
  const found = [
    { ok: true, text: 'Scope and deliverables clear', meta: '3 items detected' },
    { ok: true, text: 'Client pain points cited with evidence', meta: '3 pains, 3 sources' },
    { ok: true, text: 'Budget signal captured', meta: 'Inferred from call' },
  ];
  const risks = [...found, ...missing];
  const confidence = Math.round(72 + (3 - missing.length) * 6); // 72-90

  return (
    <div className="fade-in">
      <div className="done-head">
        <div className="done-icon" aria-hidden></div>
        <div>
          <h1 className="done-title">Draft created — {brief.client.value}</h1>
          <p className="done-sub">
            Built from your files joined with what I know about your business. {missing.length} thing{missing.length === 1 ? '' : 's'} to look at before sending.
          </p>
        </div>
      </div>

      <div className="metrics">
        <div className="metric">
          <div className="metric-label">Proposal Readiness</div>
          <div className="metric-value teal">{confidence}%</div>
          <div className="metric-meta">
            {confidence >= 85 ? 'Ready to send after review' : 'Review missing details first'}
          </div>
        </div>
        <div className="metric">
          <div className="metric-label">Risk Flags</div>
          <div className={'metric-value ' + (missing.length ? 'coral' : 'teal')}>
            {missing.length}
          </div>
          <div className="metric-meta">
            {missing.length === 0 ? 'No blockers found' : 'Resolve before sending'}
          </div>
        </div>
        <div className="metric">
          <div className="metric-label">Sections drafted</div>
          <div className="metric-value gold">7</div>
          <div className="metric-meta">Summary, scope, pricing, terms…</div>
        </div>
      </div>

      <div className="risk-list">
        {risks.map((r, i) => (
          <div key={i} className="risk-row">
            <div className={'risk-icon ' + (r.ok ? 'ok' : 'warn')}>{r.ok ? '✓' : '!'}</div>
            <div className="risk-text">{r.text}</div>
            <div className="risk-meta">{r.meta}</div>
          </div>
        ))}
      </div>

      <div className="btn-row">
        <button className="btn btn-primary">
          Open proposal →
        </button>
        <button className="btn btn-secondary">
          Ask Boots to improve
        </button>
        <button className="helper-link" onClick={onRestart}>
          ← Start a new upload
        </button>
      </div>
    </div>
  );
}

window.StepDraft = StepDraft;
