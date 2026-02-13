import Link from 'next/link';

interface EmptyStateProps {
  resourceType: string;
  createRoute: string;
  createLabel?: string;
}

const MESSAGES: Record<string, string> = {
  proposal: "You don't have any proposals yet.",
  contract: "You don't have any contracts yet.",
  report: "You don't have any reports yet.",
  client: "You don't have any clients yet.",
  template: "You don't have any templates yet.",
};

export default function EmptyState({ resourceType, createRoute, createLabel }: EmptyStateProps) {
  const message = MESSAGES[resourceType] || `No ${resourceType}s found.`;
  const label = createLabel || `Create your first ${resourceType}`;

  return (
    <div className="text-center py-12">
      <p className="text-gray-900 mb-4" data-testid="empty-message">{message}</p>
      <Link
        href={createRoute}
        className="inline-block px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
        data-testid="empty-cta"
      >
        {label}
      </Link>
    </div>
  );
}
