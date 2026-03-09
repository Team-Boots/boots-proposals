'use client';

import { ProposalData } from '@/lib/types';
import type { OrgBranding } from '@/lib/types';
import { ProposalIcon } from './icons';
import { BRAND } from '@/config/brand';
import SafeHtml from './SafeHtml';
import './proposal-renderer.css';

interface ProposalRendererProps {
  data: ProposalData;
  orgBranding?: OrgBranding;
}

export default function ProposalRenderer({ data, orgBranding }: ProposalRendererProps) {
  const companyName = orgBranding?.companyName || BRAND.companyName;

  // Only override CSS variables when custom colors are provided.
  // Setting --navy: var(--navy) would create a self-referencing cycle,
  // making all navy colors disappear. Omit the property to inherit the global value.
  const colorOverrides: Record<string, string> = {};
  if (orgBranding?.primaryColor) colorOverrides['--gold'] = orgBranding.primaryColor;
  if (orgBranding?.secondaryColor) colorOverrides['--navy'] = orgBranding.secondaryColor;

  return (
    <div
      className="proposal"
      style={colorOverrides as React.CSSProperties}
    >
      {/* COVER */}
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

      {/* EXECUTIVE SUMMARY */}
      <div className="section" data-section="Summary">
        <div className="section-number">01 &mdash; Executive Summary</div>
        <h2 className="section-title">Overview</h2>
        <div className="section-divider" />

        {data.executive_summary.overview_paragraphs.map((p, i) => (
          <div key={i}>
            {i > 0 && <br />}
            <SafeHtml html={p} tag="p" className="section-text" />
          </div>
        ))}

        <div className="summary-grid">
          {data.executive_summary.cards.map((card, i) => (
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

      {/* PROBLEM / WHY SECTION */}
      <div className="section-gray" data-section="Problem">
        <div className="section-inner">
          <div className="section-number">
            02 &mdash; {data.problem_section.title === 'Our Advantage' ? 'Why Boots' : 'The Problem'}
          </div>
          <h2 className="section-title">{data.problem_section.title}</h2>
          <div className="section-divider" />

          {data.problem_section.paragraphs.map((p, i) => (
            <div key={i}>
              {i > 0 && <br />}
              <SafeHtml html={p} tag="p" className="section-text" />
            </div>
          ))}

          {data.comparison && (
            <table className="comparison-table">
              <thead>
                <tr>
                  <th style={{ width: '35%' }}>Capability</th>
                  <th style={{ width: '30%' }}>Enterprise Agency Approach</th>
                  <th style={{ width: '35%' }} className="boots-col">{companyName}</th>
                </tr>
              </thead>
              <tbody>
                {data.comparison.rows.map((row, i) => (
                  <tr key={i}>
                    <SafeHtml html={row.capability} tag="td" />
                    <SafeHtml html={row.enterprise} tag="td" />
                    <SafeHtml html={row.boots} tag="td" className="boots-col" />
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* FEATURES */}
      <div className="section" data-section="Features">
        <div className="section-inner">
          <div className="section-number" style={{ color: 'var(--gold)' }}>03 &mdash; Proposed Solution</div>
          <h2 className="section-title">What We&rsquo;re Building</h2>
          <div className="section-divider" />

          <SafeHtml html={data.features.intro} tag="p" className="section-text" />

          <div className="features-grid">
            {data.features.items.map((feature, i) => (
              <div className="feature-card" key={i}>
                <div className="feature-card-number">{String(i + 1).padStart(2, '0')}</div>
                <div className="feature-card-title">{feature.title}</div>
                <SafeHtml html={feature.text} tag="div" className="feature-card-text" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ARCHITECTURE */}
      <div className="section" data-section="Architecture">
        <div className="section-number">04 &mdash; Architecture</div>
        <h2 className="section-title">System Design</h2>
        <div className="section-divider" />

        <SafeHtml html={data.architecture.intro} tag="p" className="section-text" />

        <div className="arch-container">
          <div className="arch-label">High Level Architecture</div>
          <div className="arch-diagram">
            {data.architecture.rows.map((row, ri) => (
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
          <SafeHtml html={data.architecture.note} tag="div" className="arch-note" />
        </div>

        {data.images?.architecture && (
          <div className="proposal-image-container" style={{ marginTop: '32px' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={data.images.architecture} alt="Architecture diagram" className="proposal-image" />
          </div>
        )}
      </div>

      {/* TECH STACK */}
      <div className="section-gray" data-section="Tech Stack">
        <div className="section-inner">
          <div className="section-number">05 &mdash; Technology Stack</div>
          <h2 className="section-title">Built With</h2>
          <div className="section-divider" />

          <div className="tech-grid">
            {data.tech_stack.map((tech, i) => (
              <div className="tech-item" key={i}>
                <div className="tech-item-name">{tech.name}</div>
                <div className="tech-item-role">{tech.role}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* TIMELINE */}
      <div className="section" data-section="Timeline">
        <div className="section-number">06 &mdash; Timeline</div>
        <h2 className="section-title">Project Phases</h2>
        <div className="section-divider" />

        <div className="timeline">
          {data.timeline.map((phase, i) => (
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

      {/* PRICING */}
      <div className="section" data-section="Pricing">
        <div className="section-inner">
          <div className="section-number" style={{ color: 'var(--gold)' }}>07 &mdash; Investment</div>
          <h2 className="section-title">Project Pricing</h2>
          <div className="section-divider" />

          <SafeHtml html={data.pricing.intro} tag="p" className="section-text" />

          <table className="pricing-table">
            <thead>
              <tr>
                <th style={{ width: '35%' }}>Phase / Deliverable</th>
                <th style={{ width: '35%' }}>Includes</th>
                <th style={{ width: '30%', textAlign: 'right' }}>Investment</th>
              </tr>
            </thead>
            <tbody>
              {data.pricing.rows.map((row, i) => (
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
                <td><strong>{data.pricing.total_label}</strong></td>
                <td></td>
                <td style={{ textAlign: 'right' }}><SafeHtml html={data.pricing.total_amount} tag="strong" /></td>
              </tr>
            </tbody>
          </table>

          <br /><br />

          {data.pricing.notes.map((note, i) => (
            <div key={i}>
              {i > 0 && <br />}
              <SafeHtml html={note} tag="p" className="section-text" style={{ fontSize: '13px' }} />
            </div>
          ))}
        </div>
      </div>

      {/* ABOUT */}
      <div className="section" data-section="About">
        <div className="section-number">08 &mdash; About</div>
        <h2 className="section-title">{companyName}</h2>
        <div className="section-divider" />

        {data.images?.about && (
          <div className="proposal-image-container about-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={data.images.about} alt="Team" className="proposal-image" style={{ borderRadius: '12px' }} />
          </div>
        )}

        {data.about_section.paragraphs.map((p, i) => (
          <div key={i}>
            {i > 0 && <br />}
            <SafeHtml html={p} tag="p" className="section-text" />
          </div>
        ))}

        <div className="about-highlight">
          {data.about_section.stats.map((stat, i) => (
            <div className="about-stat" key={i}>
              <div className="about-stat-number">{stat.number}</div>
              <div className="about-stat-label">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* NEXT STEPS */}
      <div className="section-dark" data-section="Next Steps">
        <div className="section-inner">
          <div className="section-number" style={{ color: 'var(--gold)' }}>09 &mdash; Next Steps</div>
          <h2 className="section-title">How to Proceed</h2>
          <div className="section-divider" />

          <div className="steps-list">
            {data.next_steps.steps.map((step, i) => (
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
            html={data.next_steps.footer}
            tag="p"
            style={{ textAlign: 'center', color: 'rgba(255,255,255,0.35)', fontSize: '13px' }}
          />
        </div>
      </div>

      {/* Watermark */}
      {orgBranding?.showWatermark !== false && (
        <div style={{ textAlign: 'center', padding: '16px', color: '#aaa', fontSize: '11px' }}>
          Powered by Boots AI
        </div>
      )}

      {/* AI Disclaimer */}
      <div style={{ textAlign: 'center', padding: '24px 16px', color: '#999', fontSize: '11px', lineHeight: '1.5' }}>
        This proposal was generated with AI assistance and should be reviewed for accuracy before use.
      </div>
    </div>
  );
}
