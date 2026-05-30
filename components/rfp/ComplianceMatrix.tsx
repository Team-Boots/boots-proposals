'use client';

import { Download, RefreshCw, Send } from 'lucide-react';
import BootsLogo from '@/components/BootsLogo';
import {
  RFP_STATUS_LABELS,
  RFP_STATUS_PILL_CLASS,
  countByStatus,
  readinessPercent,
  type RfpRequirement,
  type RfpStatus,
  type RfpStatusCounts,
} from './types';

export interface ComplianceMatrixProps {
  proposalId: string;
  buyerName?: string;
  rfpName?: string;
  requirements: readonly RfpRequirement[];
  onExport?: () => void;
  onSubmit?: () => void;
  onRegenerate?: () => void;
}

export function ComplianceMatrix({
  buyerName,
  rfpName,
  requirements,
  onExport,
  onSubmit,
  onRegenerate,
}: ComplianceMatrixProps) {
  const counts = countByStatus(requirements);
  const readiness = readinessPercent(counts);
  const mappedCount = requirements.filter((r) => r.mappedSection !== null).length;

  return (
    <div className="space-y-5">
      <MatrixHeader
        total={requirements.length}
        mapped={mappedCount}
        onExport={onExport}
        onSubmit={onSubmit}
      />
      <ReadinessKpiStrip readiness={readiness} counts={counts} />
      <BrainBanner
        rfpName={rfpName ?? (buyerName ? `${buyerName} RFP` : '47-page RFP')}
        gapCount={counts.gap}
        onRegenerate={onRegenerate}
      />
      <MatrixTable requirements={requirements} />
    </div>
  );
}

function MatrixHeader({
  total,
  mapped,
  onExport,
  onSubmit,
}: {
  total: number;
  mapped: number;
  onExport?: () => void;
  onSubmit?: () => void;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <div className="ds-eyebrow ds-eyebrow-muted">RFP COMPLIANCE</div>
        <h1 className="text-2xl font-bold text-[var(--navy)] mt-0.5">Compliance matrix</h1>
        <p className="text-[13px] text-gray-600 mt-1 max-w-2xl">
          {total} requirements extracted from the RFP. Map each one to a proposal
          section before submission. {mapped} of {total} mapped so far.
        </p>
      </div>
      <div className="flex items-end gap-2">
        <div className="flex flex-col items-stretch gap-1">
          <button
            type="button"
            onClick={onExport}
            disabled
            aria-disabled="true"
            className="flex items-center gap-1.5 px-3 py-2 text-[12px] font-bold text-gray-400 bg-white border border-gray-200 rounded-md cursor-not-allowed"
          >
            <Download size={13} strokeWidth={2.5} />
            Export matrix
          </button>
          <span className="text-[10px] text-gray-400 text-center italic">Coming soon</span>
        </div>
        <div className="flex flex-col items-stretch gap-1">
          <button
            type="button"
            onClick={onSubmit}
            disabled
            aria-disabled="true"
            className="flex items-center gap-1.5 px-3 py-2 text-[12px] font-bold text-gray-400 bg-white border border-gray-200 rounded-md cursor-not-allowed"
          >
            <Send size={13} strokeWidth={2.5} />
            Submit response
          </button>
          <span className="text-[10px] text-gray-400 text-center italic">Coming soon</span>
        </div>
      </div>
    </header>
  );
}

interface KpiTile {
  label: string;
  value: string;
  hint: string;
  bg: string;
  border: string;
  eyebrow: string;
  isHero?: boolean;
}

function ReadinessKpiStrip({
  readiness,
  counts,
}: {
  readiness: number;
  counts: RfpStatusCounts;
}) {
  const tiles: KpiTile[] = [
    {
      label: 'Readiness score',
      value: `${readiness}%`,
      hint: 'Met / applicable',
      bg: 'bg-[rgba(247,184,68,0.12)]',
      border: 'border-[rgba(247,184,68,0.4)]',
      eyebrow: 'text-[var(--gold-dark)]',
      isHero: true,
    },
    {
      label: 'Met',
      value: String(counts.met),
      hint: 'Mapped & confirmed',
      bg: 'bg-[rgba(78,205,196,0.12)]',
      border: 'border-[rgba(78,205,196,0.3)]',
      eyebrow: 'text-[#0e7e76]',
    },
    {
      label: 'Gap',
      value: String(counts.gap),
      hint: 'Needs evidence',
      bg: 'bg-[rgba(255,107,107,0.12)]',
      border: 'border-[rgba(255,107,107,0.3)]',
      eyebrow: 'text-[#c0392b]',
    },
    {
      label: 'Verify',
      value: String(counts.verify),
      hint: 'Confirm before send',
      bg: 'bg-[rgba(247,184,68,0.18)]',
      border: 'border-[rgba(247,184,68,0.5)]',
      eyebrow: 'text-[var(--gold-dark)]',
    },
    {
      label: 'Pending',
      value: String(counts.pending),
      hint: 'Awaiting input',
      bg: 'bg-[var(--gray-100)]',
      border: 'border-gray-200',
      eyebrow: 'text-[var(--gray-600)]',
    },
    {
      label: 'N/A',
      value: String(counts.na),
      hint: 'Does not apply',
      bg: 'bg-[var(--gray-100)]',
      border: 'border-gray-200',
      eyebrow: 'text-[var(--gray-600)]',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {tiles.map((t) => (
        <div
          key={t.label}
          className={`rounded-xl border px-4 py-3 ${t.bg} ${t.border}`}
        >
          <div className={`text-[11px] uppercase tracking-wide font-semibold ${t.eyebrow}`}>
            {t.label}
          </div>
          <div
            className={`font-bold text-[var(--navy)] mt-1 leading-none ${
              t.isHero ? 'text-3xl' : 'text-2xl'
            }`}
          >
            {t.value}
          </div>
          <div className="text-[11px] text-gray-600 mt-1">{t.hint}</div>
        </div>
      ))}
    </div>
  );
}

function BrainBanner({
  rfpName,
  gapCount,
  onRegenerate,
}: {
  rfpName: string;
  gapCount: number;
  onRegenerate?: () => void;
}) {
  return (
    <div className="rounded-xl bg-[var(--navy)] text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-start gap-3 min-w-0">
        <BootsLogo size="sm" variant="light" />
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--gold)]">
            Boots Brain — extracted from {rfpName}
          </div>
          <p className="text-[13px] mt-1 text-white/90">
            I pulled line-item requirements and matched most to existing proposal
            sections.{' '}
            {gapCount > 0
              ? `${gapCount} genuine ${gapCount === 1 ? 'gap needs' : 'gaps need'} your attention before submission.`
              : 'No gaps detected — review verifies before submission.'}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRegenerate}
        className="flex items-center gap-1.5 px-3 py-2 text-[12px] font-bold text-[var(--navy)] bg-[var(--gold)] hover:bg-[var(--gold-dark)] rounded-md transition-colors"
      >
        <RefreshCw size={13} strokeWidth={2.5} />
        Regenerate
      </button>
    </div>
  );
}

function MatrixTable({ requirements }: { requirements: readonly RfpRequirement[] }) {
  return (
    <div className="rounded-xl bg-white border border-gray-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <Th>ID</Th>
              <Th>Category</Th>
              <Th className="min-w-[280px]">Requirement</Th>
              <Th>Mapped section</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {requirements.map((r) => (
              <tr key={r.id} className="hover:bg-gray-50/60 transition-colors">
                <td className="px-4 py-3 align-top">
                  <span className="text-[12px] font-mono font-semibold text-[var(--navy)]">
                    {r.code}
                  </span>
                </td>
                <td className="px-4 py-3 align-top">
                  <span className="text-[12px] text-gray-600">{r.category}</span>
                </td>
                <td className="px-4 py-3 align-top">
                  <div className="text-[13px] text-[var(--navy)]">{r.requirement}</div>
                  {r.evidence && (
                    <div className="text-[11px] italic text-gray-500 mt-1">
                      {r.evidence}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 align-top">
                  {r.mappedSection ? (
                    <span className="text-[12px] text-[var(--navy)]">{r.mappedSection}</span>
                  ) : (
                    <span className="text-[12px] italic text-[#c0392b]">Unmapped</span>
                  )}
                </td>
                <td className="px-4 py-3 align-top">
                  <ComplianceStatusPill
                    status={r.status}
                    brainConfidence={r.brainConfidence}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <th
      className={`px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-gray-500 ${className}`}
    >
      {children}
    </th>
  );
}

function ComplianceStatusPill({
  status,
  brainConfidence,
}: {
  status: RfpStatus;
  brainConfidence?: number | null;
}) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <span className={`pill ${RFP_STATUS_PILL_CLASS[status]}`}>
        <span className="dot" />
        {RFP_STATUS_LABELS[status]}
      </span>
      {typeof brainConfidence === 'number' && (
        <span className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold rounded bg-[var(--navy)] text-white">
          BRAIN {Math.round(brainConfidence)}%
        </span>
      )}
    </div>
  );
}
