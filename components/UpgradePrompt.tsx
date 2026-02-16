'use client';

import Link from 'next/link';
import { X } from 'lucide-react';

interface UpgradePromptProps {
  resource: string;
  current: number;
  max: number;
  monthly?: boolean;
  onDismiss: () => void;
}

export default function UpgradePrompt({ resource, current, max, monthly, onDismiss }: UpgradePromptProps) {
  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
      <div className="flex-1">
        <p className="text-sm font-medium text-amber-900">
          You&apos;ve used {current}/{max} {resource}{monthly ? ' this month' : ''}
        </p>
        <p className="text-sm text-amber-700 mt-1">
          Upgrade your plan for more capacity.
        </p>
        <Link
          href="/pricing"
          className="inline-block mt-2 text-sm font-semibold text-[var(--navy)] bg-[var(--gold)] px-3 py-1.5 rounded-md hover:bg-[var(--gold-dark)] transition-colors"
        >
          View Plans
        </Link>
      </div>
      <button
        onClick={onDismiss}
        aria-label="Dismiss"
        className="text-amber-400 hover:text-amber-600 transition-colors"
      >
        <X size={16} />
      </button>
    </div>
  );
}
