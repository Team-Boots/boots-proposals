// Inline callout that surfaces what Boots Brain flagged about a proposal.
// Returns null when no signal is present so the card never renders empty.
//
// Action buttons (acknowledge/dismiss) are intentionally omitted: no API
// endpoints exist for those today. Text-only callout — interactivity is a
// later PR, surfaced through the same defer-pattern PR 2b used for the RFP
// filter.

import { Sparkles, AlertTriangle } from 'lucide-react';

export interface RiskFlagProps {
  needsHumanReview: boolean;
  failedStep: string | null;
  risksToAddress: string[];
  gaps: string[];
}

export function RiskFlag({
  needsHumanReview,
  failedStep,
  risksToAddress,
  gaps,
}: RiskFlagProps) {
  const hasFailed = !!failedStep;
  const hasRisks = risksToAddress.length > 0;
  const hasGaps = gaps.length > 0;
  const anySignal = needsHumanReview || hasFailed || hasRisks || hasGaps;

  if (!anySignal) return null;

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles size={14} className="text-amber-700 shrink-0" aria-hidden="true" />
        <h3 className="text-[12px] font-bold uppercase tracking-wide text-amber-800">
          Boots Brain flagged
        </h3>
      </div>

      <ul className="space-y-1.5 text-[12px] text-amber-900">
        {needsHumanReview && (
          <li className="flex items-start gap-2">
            <AlertTriangle size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>Needs human review before sending.</span>
          </li>
        )}

        {hasFailed && (
          <li className="flex items-start gap-2">
            <AlertTriangle size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Generation halted at <span className="font-semibold">{failedStep}</span>.
            </span>
          </li>
        )}

        {hasRisks && (
          <li>
            <div className="font-semibold mb-0.5">Strategist concerns</div>
            <ul className="list-disc list-inside space-y-0.5">
              {risksToAddress.map((risk, i) => (
                <li key={i}>{risk}</li>
              ))}
            </ul>
          </li>
        )}

        {hasGaps && (
          <li>
            <div className="font-semibold mb-0.5">Reviewer gaps</div>
            <ul className="list-disc list-inside space-y-0.5">
              {gaps.map((gap, i) => (
                <li key={i}>{gap}</li>
              ))}
            </ul>
          </li>
        )}
      </ul>
    </div>
  );
}
