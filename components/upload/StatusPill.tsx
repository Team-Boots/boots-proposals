import type { FieldStatus } from '@/lib/upload-docs/deal-brief-schema';

interface Props {
  status: FieldStatus;
}

const STATUS_LABELS: Record<FieldStatus, string> = {
  found: 'Found',
  inferred: 'Inferred',
  missing: 'Missing',
};

const STATUS_CLASSES: Record<FieldStatus, string> = {
  found: 'border-[rgba(78,205,196,0.4)] bg-[rgba(78,205,196,0.12)] text-[var(--teal)]',
  inferred: 'border-[rgba(247,184,68,0.4)] bg-[rgba(247,184,68,0.15)] text-[var(--gold-dark)]',
  missing: 'border-[rgba(255,107,107,0.4)] bg-[rgba(255,107,107,0.1)] text-[var(--coral)]',
};

export function StatusPill({ status }: Props) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] ${STATUS_CLASSES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
