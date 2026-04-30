'use client';

import type { ContractData, OrgBranding } from '@/lib/types';
import { IP_OPTIONS, MAINTENANCE_TIERS } from '@/lib/types';
import { BRAND } from '@/config/brand';
import SafeHtml from './SafeHtml';
import './contract-renderer.css';

interface ContractRendererProps {
  data: ContractData;
  orgBranding?: OrgBranding;
}

export default function ContractRenderer({ data, orgBranding }: ContractRendererProps) {
  // Prefer the typed column when present; fall back to the legacy text column
  // so rows that haven't been dual-written yet still render.
  const effectiveDateSource = data.effective_on ?? data.effective_date;
  const effectiveDate = effectiveDateSource
    ? new Date(effectiveDateSource + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : '_______________';

  const totalValueDisplay = data.total_value_amount !== null && data.total_value_amount !== undefined
    ? data.total_value_amount.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 })
    : data.total_value;

  const colorOverrides: Record<string, string> = {};
  if (orgBranding?.primaryColor) colorOverrides['--gold'] = orgBranding.primaryColor;
  if (orgBranding?.secondaryColor) colorOverrides['--navy'] = orgBranding.secondaryColor;

  return (
    <div
      className="contract"
      style={colorOverrides as React.CSSProperties}
    >
      {/* HEADER */}
      <div className="contract-header">
        <div className="contract-brand">{orgBranding?.companyName || BRAND.companyName}</div>
        <h1 className="contract-title">Services Agreement</h1>
        <div className="contract-star">&#9733;</div>
      </div>

      {/* 1. PARTIES */}
      <div className="contract-section">
        <h2 className="contract-section-heading">1. Parties</h2>
        <p className="contract-text">
          This Services Agreement (&ldquo;Agreement&rdquo;) is entered into as of{' '}
          <strong>{effectiveDate}</strong> by and between:
        </p>
        <p className="contract-text">
          <strong>Provider:</strong> {data.provider_name}<br />
          <strong>Client:</strong> {data.client_name || '_______________'}<br />
          <strong>Project:</strong> {data.project_name || '_______________'}
        </p>
      </div>

      {/* 2. SCOPE OF WORK */}
      <div className="contract-section">
        <h2 className="contract-section-heading">2. Scope of Work</h2>
        <p className="contract-text">
          Provider agrees to deliver the following services and deliverables as outlined below.
          Any work not explicitly described in this section is considered out of scope and will
          require a separate Change Order (see Section 7).
        </p>
        {data.scope_description ? (
          <div className="contract-scope">
            <SafeHtml html={data.scope_description} tag="p" className="contract-text" />
          </div>
        ) : !data.scope_deliverables?.length ? (
          <p className="contract-text contract-placeholder">[Scope of work to be defined]</p>
        ) : null}
        {data.scope_deliverables && data.scope_deliverables.length > 0 && (
          <div className="contract-deliverables">
            <p className="contract-text"><strong>Deliverables:</strong></p>
            <ul className="contract-list deliverables-list">
              {data.scope_deliverables.filter(Boolean).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* 3. PAYMENT TERMS */}
      <div className="contract-section">
        <h2 className="contract-section-heading">3. Payment Terms</h2>
        {totalValueDisplay && (
          <p className="contract-text">
            <strong>Total Contract Value:</strong> {totalValueDisplay}
          </p>
        )}
        <p className="contract-text">Payment shall be structured as follows:</p>
        <table className="contract-table">
          <thead>
            <tr>
              <th>Milestone</th>
              <th>Percentage</th>
              <th>Trigger</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Deposit</td>
              <td>{data.payment_deposit}</td>
              <td>Due upon signing</td>
            </tr>
            <tr>
              <td>Prototype Approval</td>
              <td>{data.payment_prototype}</td>
              <td>Due upon prototype delivery and approval</td>
            </tr>
            <tr>
              <td>Final Delivery</td>
              <td>{data.payment_final}</td>
              <td>Due upon project completion and handoff</td>
            </tr>
          </tbody>
        </table>
        {data.payment_methods && (
          <p className="contract-text">
            <strong>Accepted Payment Methods:</strong> {data.payment_methods}
          </p>
        )}
        {data.late_fee_terms && (
          <p className="contract-text">
            <strong>Late Payment:</strong> {data.late_fee_terms}
          </p>
        )}
      </div>

      {/* 4. INTELLECTUAL PROPERTY & OWNERSHIP */}
      <div className="contract-section">
        <h2 className="contract-section-heading">4. Intellectual Property &amp; Ownership</h2>
        <p className="contract-text">
          <strong>Option {data.ip_option}:</strong> {IP_OPTIONS[data.ip_option]}
        </p>
        <p className="contract-text">
          Provider retains the right to use general knowledge, techniques, and non-proprietary
          components developed during this project for future work.
        </p>
        {data.ip_details && (
          <SafeHtml html={data.ip_details} tag="p" className="contract-text" />
        )}
      </div>

      {/* 5. REVISIONS */}
      <div className="contract-section">
        <h2 className="contract-section-heading">5. Revisions</h2>
        <p className="contract-text">
          This Agreement includes <strong>{data.revision_rounds} rounds</strong> of revisions
          at each major milestone. Additional revisions beyond the included rounds will be billed
          at <strong>{data.revision_rate}</strong>.
        </p>
        <p className="contract-text">
          A &ldquo;revision round&rdquo; is defined as a single set of consolidated feedback
          submitted in writing within the review window.
        </p>
      </div>

      {/* 6. TIMELINE */}
      <div className="contract-section">
        <h2 className="contract-section-heading">6. Timeline</h2>
        <p className="contract-text">
          The estimated project timeline is{' '}
          <strong>{data.timeline_days ? `${data.timeline_days} days` : '_____ days'}</strong>{' '}
          from the receipt of the initial deposit. Client will have a{' '}
          <strong>{data.prototype_review_days}-business-day</strong> review window upon
          prototype delivery.
        </p>
        <p className="contract-text">
          Timelines are estimates and may be adjusted based on Client responsiveness,
          scope changes, or unforeseen technical challenges. Provider will communicate any
          anticipated delays promptly.
        </p>
      </div>

      {/* 7. CHANGE ORDERS */}
      <div className="contract-section">
        <h2 className="contract-section-heading">7. Change Orders</h2>
        <p className="contract-text">
          Any work outside the defined Scope of Work requires a written Change Order signed
          by both parties. Each Change Order will include a description of the additional work,
          associated cost, and revised timeline.
        </p>
      </div>

      {/* 8. THIRD-PARTY INTEGRATIONS */}
      <div className="contract-section">
        <h2 className="contract-section-heading">8. Third-Party Integrations</h2>
        <p className="contract-text">
          If the project requires third-party services, APIs, or platforms (e.g., hosting,
          telephony, AI model access), the Client is responsible for all associated costs and
          account provisioning unless otherwise specified in the Scope of Work.
        </p>
      </div>

      {/* 9. MAINTENANCE & SUPPORT */}
      <div className="contract-section">
        <h2 className="contract-section-heading">9. Maintenance &amp; Support</h2>
        {data.maintenance_tier === 'none' ? (
          <p className="contract-text">
            No ongoing maintenance plan is included with this Agreement. Post-delivery support
            can be arranged under a separate Maintenance Agreement.
          </p>
        ) : (
          <>
            <p className="contract-text">
              <strong>Selected Tier:</strong> {MAINTENANCE_TIERS[data.maintenance_tier]}
            </p>
            {data.maintenance_rate && (
              <p className="contract-text">
                <strong>Monthly Rate:</strong> {data.maintenance_rate}
              </p>
            )}
            <p className="contract-text">
              Maintenance includes bug fixes, minor updates, and monitoring as defined in the
              selected tier. Major feature additions or redesigns are not included and require
              a separate Change Order or new Agreement.
            </p>
          </>
        )}
      </div>

      {/* 10. CONFIDENTIALITY */}
      <div className="contract-section">
        <h2 className="contract-section-heading">10. Confidentiality</h2>
        <p className="contract-text">
          Both parties agree to keep confidential any proprietary information shared during the
          course of this engagement. This obligation survives termination of this Agreement for
          a period of <strong>{data.confidentiality_years} years</strong>.
        </p>
        <p className="contract-text">
          Provider may reference the project in its portfolio and marketing materials unless
          Client opts out in writing prior to project completion.
        </p>
      </div>

      {/* 11. TERMINATION */}
      <div className="contract-section">
        <h2 className="contract-section-heading">11. Termination</h2>
        <p className="contract-text">
          Either party may terminate this Agreement with{' '}
          <strong>{data.termination_notice_days} days</strong> written notice. Upon termination:
        </p>
        <ul className="contract-list">
          <li>The initial deposit is non-refundable.</li>
          <li>Client shall pay for all work completed up to the termination date.</li>
          <li>Provider shall deliver all completed work product to the Client.</li>
        </ul>
      </div>

      {/* 12. DISPUTE RESOLUTION */}
      <div className="contract-section">
        <h2 className="contract-section-heading">12. Dispute Resolution</h2>
        <p className="contract-text">
          In the event of a dispute, both parties agree to first attempt resolution through
          good-faith negotiation. If unresolved within 30 days, the dispute shall be submitted
          to binding arbitration in the State of {data.governing_state}.
        </p>
      </div>

      {/* 13. GOVERNING LAW */}
      <div className="contract-section">
        <h2 className="contract-section-heading">13. Governing Law</h2>
        <p className="contract-text">
          This Agreement shall be governed by and construed in accordance with the laws of the
          State of {data.governing_state}.
        </p>
      </div>

      {/* 14. SIGNATURES */}
      <div className="contract-section contract-signatures">
        <h2 className="contract-section-heading">14. Signatures</h2>
        <p className="contract-text">
          By signing below, both parties acknowledge that they have read, understand, and agree
          to the terms outlined in this Agreement.
        </p>

        <div className="signature-blocks">
          <div className="signature-block">
            <div className="signature-label">Provider</div>
            <div className="signature-line" />
            <div className="signature-name">{data.provider_name}</div>
            <div className="signature-detail">Signature</div>
            <div className="signature-line short" />
            <div className="signature-detail">Date</div>
          </div>

          <div className="signature-block">
            <div className="signature-label">Client</div>
            <div className="signature-line" />
            <div className="signature-name">{data.client_name || '_______________'}</div>
            <div className="signature-detail">Signature</div>
            <div className="signature-line short" />
            <div className="signature-detail">Date</div>
          </div>
        </div>
      </div>

      {/* Watermark */}
      {orgBranding?.showWatermark !== false && (
        <div style={{ textAlign: 'center', padding: '16px', color: '#aaa', fontSize: '11px' }}>
          Powered by Boots AI
        </div>
      )}
    </div>
  );
}
