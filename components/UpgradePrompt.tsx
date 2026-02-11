import Link from 'next/link';

interface UpgradePromptProps {
  resourceType: string;
  current: number;
  max: number;
  currentPlan: string;
  allowed?: boolean;
}

const NEXT_TIER: Record<string, string> = {
  free: 'Starter ($29/mo)',
  starter: 'Professional ($79/mo)',
  professional: 'Contact us',
};

const RESOURCE_LABELS: Record<string, string> = {
  ai_proposals: 'AI proposals',
  proposals: 'proposals',
  contracts: 'contracts',
  reports: 'reports',
  clients: 'clients',
  members: 'team members',
  templates: 'templates',
};

export default function UpgradePrompt({
  resourceType,
  current,
  max,
  currentPlan,
  allowed,
}: UpgradePromptProps) {
  if (allowed) return null;

  const label = RESOURCE_LABELS[resourceType] || resourceType;
  const nextTier = NEXT_TIER[currentPlan] || 'a higher plan';

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm text-amber-800 font-medium">
        You&apos;ve used {current}/{max} {label} this month.
        {' '}Upgrade to {nextTier} for more.
      </p>
      <Link
        href="/pricing"
        className="inline-block mt-2 px-4 py-1.5 bg-amber-500 text-white text-sm font-semibold rounded hover:bg-amber-600 transition-colors"
      >
        View Plans
      </Link>
    </div>
  );
}
