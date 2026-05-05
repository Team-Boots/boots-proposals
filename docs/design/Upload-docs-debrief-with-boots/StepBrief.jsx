// Step 3 — Deal Brief review. Editable fields with found / inferred /
// missing badges. Missing-info callout asks user to fill or skip.

const DEFAULT_BRIEF = {
  client: { value: 'Acme Dental', status: 'found', evidence: 'From call transcript line 4' },
  contact: { value: 'Dr. Sarah Chen — Practice Owner', status: 'found' },
  goal: {
    value: 'Build an AI-powered patient acquisition system to replace manual ad management and lead follow-up.',
    status: 'found',
  },
  pains: {
    value: [
      { text: 'Spending 10+ hrs/week managing Google/Meta ads with no clear attribution.', evidence: 'Transcript 14:22' },
      { text: 'Lost leads — no system to follow up after first contact.', evidence: 'Transcript 19:08' },
      { text: 'Inconsistent intake — patients describe symptoms differently across channels.', evidence: 'RFP §2.1' },
    ],
    status: 'found',
  },
  deliverables: {
    value: [
      { text: 'Patient intake automation (web + SMS)', evidence: 'RFP §3.1' },
      { text: 'Ad attribution dashboard', evidence: 'RFP §3.2' },
      { text: 'Lead follow-up sequences (Boots agent)', evidence: 'Transcript 24:11' },
    ],
    status: 'found',
  },
  budget: { value: '~$25,000', status: 'inferred', evidence: 'User said "around 25" on the call — confirm' },
  timeline: { value: '', status: 'missing' },
  pricing: { value: '', status: 'missing' },
  approval: { value: '', status: 'missing' },
};

const STATUS_BADGE = {
  found: { label: 'FOUND', cls: 'found' },
  inferred: { label: 'INFERRED', cls: 'inferred' },
  missing: { label: 'MISSING', cls: 'missing' },
};

function BriefField({ label, field, onChange, multiline, placeholder }) {
  const badge = STATUS_BADGE[field.status];
  const isMissing = field.status === 'missing';
  return (
    <div className={'brief-field' + (isMissing ? ' missing' : '')}>
      <div className="brief-label">
        <span>{label}</span>
        {badge && <span className={'badge ' + badge.cls}>{badge.label}</span>}
      </div>
      {multiline ? (
        <textarea
          className="brief-input"
          rows={3}
          value={field.value}
          placeholder={placeholder}
          onChange={(e) => onChange({ ...field, value: e.target.value })}
        />
      ) : (
        <input
          className="brief-input"
          value={field.value}
          placeholder={placeholder}
          onChange={(e) => onChange({ ...field, value: e.target.value })}
        />
      )}
      {field.evidence && (
        <div style={{ fontSize: 11, color: 'var(--gray-400)', marginTop: 6, fontStyle: 'italic' }}>
          {field.evidence}
        </div>
      )}
    </div>
  );
}

function BriefList({ label, items, status }) {
  const badge = STATUS_BADGE[status];
  return (
    <div className="brief-field">
      <div className="brief-label">
        <span>{label}</span>
        {badge && <span className={'badge ' + badge.cls}>{badge.label}</span>}
      </div>
      <ul className={'brief-list' + (status === 'missing' ? ' missing' : '')}>
        {items.map((it, i) => (
          <li key={i}>
            <div>
              {it.text}
              {it.evidence && <span className="li-evidence">{it.evidence}</span>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StepBrief({ brief, setBrief, onApprove, onBack }) {
  const update = (k) => (next) => setBrief({ ...brief, [k]: next });
  const missingCount = Object.values(brief).filter((f) => f.status === 'missing' && !f.value).length;

  return (
    <div className="fade-in">
      <div className="card-head">
        <h1 className="card-title">Here's what I extracted</h1>
        <p className="card-sub">
          Review what Boots found. Edit anything that's wrong, fill in the missing details, or skip ahead and I'll flag them on the draft.
        </p>
      </div>

      <div className="brief-grid">
        <BriefField label="Client" field={brief.client} onChange={update('client')} />
        <BriefField label="Primary contact" field={brief.contact} onChange={update('contact')} />

        <div className="full">
          <BriefField label="Project goal" field={brief.goal} onChange={update('goal')} multiline />
        </div>

        <div className="full">
          <BriefList label="Pain points" items={brief.pains.value} status={brief.pains.status} />
        </div>

        <div className="full">
          <BriefList label="Deliverables detected" items={brief.deliverables.value} status={brief.deliverables.status} />
        </div>

        <BriefField label="Budget signal" field={brief.budget} onChange={update('budget')} />
        <BriefField
          label="Timeline"
          field={brief.timeline}
          onChange={update('timeline')}
          placeholder="e.g. 6 weeks, kickoff in May"
        />
        <BriefField
          label="Pricing model"
          field={brief.pricing}
          onChange={update('pricing')}
          placeholder="Fixed, retainer, milestone…"
        />
        <BriefField
          label="Approval terms"
          field={brief.approval}
          onChange={update('approval')}
          placeholder="Who signs, deposit %, NET terms"
        />
      </div>

      {missingCount > 0 && (
        <div className="missing-callout">
          <div className="missing-callout-icon">!</div>
          <div className="missing-callout-body">
            <div className="missing-callout-title">
              {missingCount} missing detail{missingCount === 1 ? '' : 's'} — these aren't in your files.
            </div>
            <div className="missing-callout-text">
              Fill them in now for a tighter first draft, or approve as-is and I'll mark them as risk flags on the proposal so you can spot them before sending.
            </div>
          </div>
        </div>
      )}

      <div className="btn-row">
        <button className="btn btn-primary" onClick={onApprove}>
          Approve &amp; draft proposal →
        </button>
        <button className="btn btn-secondary" onClick={onBack}>
          ← Re-upload files
        </button>
        <button className="helper-link" onClick={onApprove}>
          Skip — draft anyway, I'll fix later
        </button>
      </div>
    </div>
  );
}

window.StepBrief = StepBrief;
window.DEFAULT_BRIEF = DEFAULT_BRIEF;
