'use client';

// V2 proposal renderer (Phase 4b).
//
// Iterates `proposal.sections` (array) and dispatches per `section.type`,
// instead of the legacy renderer's hardcoded section JSX in canonical order.
// Section numbers (01, 02, …) are computed from array position, not the
// section's type — drag-reorder in the V2 editor reflects in the rendered
// output.
//
// Cover stays as row metadata (Option B from the design Q&A) and renders
// from `data.project_name` / `data.client_name` / etc, not from the array.
//
// The CSS + class names are shared with the legacy renderer so flag-OFF and
// flag-ON output match byte-for-byte for any proposal whose sections array
// is in canonical order with default labels.

import type { OrgBranding, ProposalData } from '@/lib/types';
import type { Section, SectionsArray } from '@/lib/sections/types';
import { BRAND } from '@/config/brand';
import { ProposalIcon } from './icons';
import SafeHtml from './SafeHtml';
import './proposal-renderer.css';

interface ProposalRendererV2Props {
  data: ProposalData;
  sections: SectionsArray;
  orgBranding?: OrgBranding;
}

export default function ProposalRendererV2({ data, sections, orgBranding }: ProposalRendererV2Props) {
  const companyName = orgBranding?.companyName || BRAND.companyName;

  const colorOverrides: Record<string, string> = {};
  if (orgBranding?.primaryColor) colorOverrides['--gold'] = orgBranding.primaryColor;
  if (orgBranding?.secondaryColor) colorOverrides['--navy'] = orgBranding.secondaryColor;

  return (
    <div className="proposal" style={colorOverrides as React.CSSProperties}>
      {/* COVER (always first, from row metadata) */}
      <div className="cover" data-section="Cover">
        <div className="cover-brand">
          {orgBranding?.logoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={orgBranding.logoUrl} alt={companyName} style={{ maxHeight: '40px', objectFit: 'contain' }} />
          ) : (
            <div className="cover-brand-icon">{BRAND.logoInitial}</div>
          )}
          <div className="cover-brand-text">{companyName}</div>
        </div>

        {data.images?.cover && (
          <div className="proposal-image-container cover-hero">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={data.images.cover} alt="" className="proposal-image" />
          </div>
        )}

        <h1 className="cover-title">
          <span className="highlight">{data.project_name}</span>
          <br />
          Project Proposal
        </h1>

        <p className="cover-subtitle">{data.subtitle}</p>

        <div className="cover-meta">
          <div className="cover-meta-item">
            <span className="cover-meta-label">Prepared For</span>
            <span className="cover-meta-value">{data.prepared_for}</span>
          </div>
          <div className="cover-meta-item">
            <span className="cover-meta-label">Prepared By</span>
            <span className="cover-meta-value">{companyName}</span>
          </div>
          <div className="cover-meta-item">
            <span className="cover-meta-label">Date</span>
            <span className="cover-meta-value">{data.date}</span>
          </div>
          <div className="cover-meta-item">
            <span className="cover-meta-label">Version</span>
            <span className="cover-meta-value">{data.version}</span>
          </div>
        </div>

        <div className="cover-footer">
          <SafeHtml html={data.cover_footer_text} tag="span" className="cover-footer-text" />
          <span className="cover-confidential">Confidential</span>
        </div>
      </div>

      {/* Sections, in array order */}
      {sections.map((section, idx) => (
        <SectionBlock
          key={section.id}
          section={section}
          number={idx + 1}
          data={data}
          companyName={companyName}
        />
      ))}

      {orgBranding?.showWatermark !== false && (
        <div style={{ textAlign: 'center', padding: '16px', color: '#aaa', fontSize: '11px' }}>
          Powered by Boots AI
        </div>
      )}

      <div style={{ textAlign: 'center', padding: '24px 16px', color: '#999', fontSize: '11px', lineHeight: '1.5' }}>
        This proposal was generated with AI assistance and should be reviewed for accuracy before use.
      </div>
    </div>
  );
}

function sectionNumber(n: number): string {
  return String(n).padStart(2, '0');
}

function SectionBlock({
  section,
  number,
  data,
  companyName,
}: {
  section: Section;
  number: number;
  data: ProposalData;
  companyName: string;
}) {
  const num = sectionNumber(number);

  switch (section.type) {
    case 'summary':
      return (
        <div className="section" data-section={section.label}>
          <div className="section-number">{num} &mdash; {section.label}</div>
          <h2 className="section-title">Overview</h2>
          <div className="section-divider" />
          {section.data.overview_paragraphs.map((p, i) => (
            <div key={i}>
              {i > 0 && <br />}
              <SafeHtml html={p} tag="p" className="section-text" />
            </div>
          ))}
          <div className="summary-grid">
            {section.data.cards.map((card, i) => (
              <div className="summary-card" key={i}>
                <div className="summary-card-icon">
                  <ProposalIcon name={card.icon} />
                </div>
                <div className="summary-card-title">{card.title}</div>
                <SafeHtml html={card.text} tag="div" className="summary-card-text" />
              </div>
            ))}
          </div>
        </div>
      );

    case 'problem':
      return (
        <div className="section-gray" data-section={section.label}>
          <div className="section-inner">
            <div className="section-number">{num} &mdash; {section.label}</div>
            <h2 className="section-title">{section.data.title}</h2>
            <div className="section-divider" />
            {section.data.paragraphs.map((p, i) => (
              <div key={i}>
                {i > 0 && <br />}
                <SafeHtml html={p} tag="p" className="section-text" />
              </div>
            ))}
          </div>
        </div>
      );

    case 'features':
      return (
        <div className="section" data-section={section.label}>
          <div className="section-inner">
            <div className="section-number" style={{ color: 'var(--gold)' }}>{num} &mdash; {section.label}</div>
            <h2 className="section-title">What We&rsquo;re Building</h2>
            <div className="section-divider" />
            <SafeHtml html={section.data.intro} tag="p" className="section-text" />
            <div className="features-grid">
              {section.data.items.map((feature, i) => (
                <div className="feature-card" key={i}>
                  <div className="feature-card-number">{String(i + 1).padStart(2, '0')}</div>
                  <div className="feature-card-title">{feature.title}</div>
                  <SafeHtml html={feature.text} tag="div" className="feature-card-text" />
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    case 'architecture':
      return (
        <div className="section" data-section={section.label}>
          <div className="section-number">{num} &mdash; {section.label}</div>
          <h2 className="section-title">System Design</h2>
          <div className="section-divider" />
          <SafeHtml html={section.data.intro} tag="p" className="section-text" />
          <div className="arch-container">
            <div className="arch-label">High Level Architecture</div>
            <div className="arch-diagram">
              {section.data.rows.map((row, ri) => (
                <div key={ri}>
                  {ri > 0 && <div className="arch-arrow-down">&darr;</div>}
                  <div className="arch-row">
                    {row.boxes.map((box, bi) => (
                      <span key={bi} style={{ display: 'contents' }}>
                        {bi > 0 && <span className="arch-arrow">&rarr;</span>}
                        <div className={`arch-box ${box.type}`}>
                          {box.label}
                          <SafeHtml html={box.sub} tag="div" className="arch-box-sub" />
                        </div>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <SafeHtml html={section.data.note} tag="div" className="arch-note" />
          </div>
          {data.images?.architecture && (
            <div className="proposal-image-container" style={{ marginTop: '32px' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={data.images.architecture} alt="Architecture diagram" className="proposal-image" />
            </div>
          )}
        </div>
      );

    case 'tech_stack':
      return (
        <div className="section-gray" data-section={section.label}>
          <div className="section-inner">
            <div className="section-number">{num} &mdash; {section.label}</div>
            <h2 className="section-title">Built With</h2>
            <div className="section-divider" />
            <div className="tech-grid">
              {section.data.map((tech, i) => (
                <div className="tech-item" key={i}>
                  <div className="tech-item-name">{tech.name}</div>
                  <div className="tech-item-role">{tech.role}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    case 'timeline':
      return (
        <div className="section" data-section={section.label}>
          <div className="section-number">{num} &mdash; {section.label}</div>
          <h2 className="section-title">Project Phases</h2>
          <div className="section-divider" />
          <div className="timeline">
            {section.data.map((phase, i) => (
              <div className="timeline-item" key={i}>
                <div className={`timeline-dot${phase.completed ? ' completed' : ''}`} />
                <div className="timeline-phase">{phase.phase}</div>
                <div className="timeline-title">
                  <SafeHtml html={phase.title} tag="span" />
                  {phase.completed && <span className="completed-badge">Completed</span>}
                </div>
                <SafeHtml html={phase.duration} tag="div" className="timeline-duration" />
                <ul className="timeline-details">
                  {phase.details.map((detail, j) => (
                    <SafeHtml key={j} html={detail} tag="li" />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      );

    case 'pricing':
      return (
        <div className="section" data-section={section.label}>
          <div className="section-inner">
            <div className="section-number" style={{ color: 'var(--gold)' }}>{num} &mdash; {section.label}</div>
            <h2 className="section-title">Project Pricing</h2>
            <div className="section-divider" />
            <SafeHtml html={section.data.intro} tag="p" className="section-text" />
            <table className="pricing-table">
              <thead>
                <tr>
                  <th style={{ width: '35%' }}>Phase / Deliverable</th>
                  <th style={{ width: '35%' }}>Includes</th>
                  <th style={{ width: '30%', textAlign: 'right' }}>Investment</th>
                </tr>
              </thead>
              <tbody>
                {section.data.rows.map((row, i) => (
                  <tr key={i}>
                    <td>
                      <strong style={{ color: 'var(--navy)' }}>{row.phase}</strong>
                      {row.note && <SafeHtml html={row.note} tag="div" className="pricing-note" />}
                    </td>
                    <SafeHtml html={row.includes} tag="td" />
                    <td style={{ textAlign: 'right' }}>
                      <SafeHtml html={row.amount} tag="span" className="pricing-amount" />
                    </td>
                  </tr>
                ))}
                <tr className="total-row">
                  <td><strong>{section.data.total_label}</strong></td>
                  <td></td>
                  <td style={{ textAlign: 'right' }}><SafeHtml html={section.data.total_amount} tag="strong" /></td>
                </tr>
              </tbody>
            </table>
            <br /><br />
            {section.data.notes.map((note, i) => (
              <div key={i}>
                {i > 0 && <br />}
                <SafeHtml html={note} tag="p" className="section-text" style={{ fontSize: '13px' }} />
              </div>
            ))}
          </div>
        </div>
      );

    case 'about':
      return (
        <div className="section" data-section={section.label}>
          <div className="section-number">{num} &mdash; {section.label}</div>
          <h2 className="section-title">{companyName}</h2>
          <div className="section-divider" />
          {data.images?.about && (
            <div className="proposal-image-container about-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={data.images.about} alt="Team" className="proposal-image" style={{ borderRadius: '12px' }} />
            </div>
          )}
          {section.data.paragraphs.map((p, i) => (
            <div key={i}>
              {i > 0 && <br />}
              <SafeHtml html={p} tag="p" className="section-text" />
            </div>
          ))}
          <div className="about-highlight">
            {section.data.stats.map((stat, i) => (
              <div className="about-stat" key={i}>
                <div className="about-stat-number">{stat.number}</div>
                <div className="about-stat-label">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      );

    case 'next_steps':
      return (
        <div className="section-dark" data-section={section.label}>
          <div className="section-inner">
            <div className="section-number" style={{ color: 'var(--gold)' }}>{num} &mdash; {section.label}</div>
            <h2 className="section-title">How to Proceed</h2>
            <div className="section-divider" />
            <div className="steps-list">
              {section.data.steps.map((step, i) => (
                <div className="step-item" key={i}>
                  <div className="step-number">{i + 1}</div>
                  <div>
                    <SafeHtml html={step.title} tag="div" className="step-content-title" />
                    <SafeHtml html={step.text} tag="div" className="step-content-text" />
                  </div>
                </div>
              ))}
            </div>
            <br /><br />
            <SafeHtml
              html={section.data.footer}
              tag="p"
              style={{ textAlign: 'center', color: 'rgba(255,255,255,0.35)', fontSize: '13px' }}
            />
          </div>
        </div>
      );

    case 'comparison':
      return (
        <div className="section-gray" data-section={section.label}>
          <div className="section-inner">
            <div className="section-number">{num} &mdash; {section.label}</div>
            <h2 className="section-title">Why Us</h2>
            <div className="section-divider" />
            <SafeHtml html={section.data.intro} tag="p" className="section-text" />
            <table className="comparison-table">
              <thead>
                <tr>
                  <th style={{ width: '35%' }}>Capability</th>
                  <th style={{ width: '30%' }}>Enterprise Agency Approach</th>
                  <th style={{ width: '35%' }} className="boots-col">{companyName}</th>
                </tr>
              </thead>
              <tbody>
                {section.data.rows.map((row, i) => (
                  <tr key={i}>
                    <SafeHtml html={row.capability} tag="td" />
                    <SafeHtml html={row.enterprise} tag="td" />
                    <SafeHtml html={row.boots} tag="td" className="boots-col" />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
  }
}
