import type { ReportData, OrgBranding } from '@/lib/types';
import SafeHtml from './SafeHtml';
import './report-renderer.css';

interface Props {
  data: ReportData;
  orgBranding?: OrgBranding;
}

export default function ReportRenderer({ data, orgBranding }: Props) {
  const colorOverrides: Record<string, string> = {};
  if (orgBranding?.primaryColor) colorOverrides['--gold'] = orgBranding.primaryColor;
  if (orgBranding?.secondaryColor) colorOverrides['--navy'] = orgBranding.secondaryColor;

  return (
    <div
      className="report-renderer"
      style={colorOverrides as React.CSSProperties}
    >
      {/* Cover / Header */}
      <div className="report-cover">
        <div className="report-cover-line" />
        <h1 className="report-title">{data.title || 'Untitled Report'}</h1>
        {data.subtitle && <p className="report-subtitle">{data.subtitle}</p>}
        <div className="report-meta">
          {data.client_name && <p><strong>Prepared for:</strong> {data.client_name}</p>}
          {data.author_name && <p><strong>Author:</strong> {data.author_name}</p>}
          {data.date && <p><strong>Date:</strong> {data.date}</p>}
          {data.version && <p><strong>Version:</strong> {data.version}</p>}
        </div>
      </div>

      {/* Table of Contents */}
      {data.sections.length > 0 && (
        <div className="report-toc">
          <h2>Table of Contents</h2>
          <ol>
            {data.sections.map((section, i) => (
              <li key={i}>
                <a href={`#section-${i}`}>{section.title}</a>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Sections */}
      {data.sections.map((section, i) => (
        <div key={i} id={`section-${i}`} className="report-section">
          <h2 className="report-section-title">
            <span className="report-section-number">{i + 1}.</span>
            {section.title}
          </h2>
          <div className="report-section-content">
            <SafeHtml html={section.content.replace(/\n/g, '<br />')} />
          </div>
        </div>
      ))}

      {/* Footer */}
      <div className="report-footer">
        <p>— End of Report —</p>
      </div>
    </div>
  );
}
