'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import UsageWidget from '@/components/UsageWidget';

interface OrgBilling {
  plan: string;
  stripe_subscription_id: string | null;
}

interface Subscription {
  status: string;
  current_period_end: string | null;
}

interface Invoice {
  id: string;
  amount_cents: number;
  currency: string;
  status: string;
  invoice_url: string | null;
  created_at: string;
}

interface UsageData {
  ai_proposals_this_month: number;
  total_proposals: number;
  total_contracts: number;
  total_reports: number;
  total_clients: number;
  total_members: number;
  total_templates: number;
}

interface Limits {
  ai_proposals_per_month: number;
  max_proposals: number;
  max_contracts: number;
  max_reports: number;
  max_clients: number;
  max_members: number;
  max_templates: number;
}

export default function BillingPageWrapper() {
  return (
    <Suspense fallback={<div className="text-gray-500 text-center py-20">Loading...</div>}>
      <BillingPage />
    </Suspense>
  );
}

function BillingPage() {
  const searchParams = useSearchParams();
  const [org, setOrg] = useState<OrgBilling | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [limits, setLimits] = useState<Limits | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSuccess, setShowSuccess] = useState(searchParams.get('success') === 'true');

  useEffect(() => {
    if (showSuccess) {
      const timer = setTimeout(() => setShowSuccess(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [showSuccess]);

  useEffect(() => {
    fetchBillingData();
  }, []);

  async function fetchBillingData() {
    try {
      const res = await fetch('/api/billing');
      if (res.ok) {
        const data = await res.json();
        setOrg(data.org);
        setSubscription(data.subscription);
        setInvoices(data.invoices || []);
        setUsage(data.usage);
        setLimits(data.limits);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleChangePlan() {
    const res = await fetch('/api/billing/portal', { method: 'POST' });
    if (res.ok) {
      const { url } = await res.json();
      window.location.href = url;
    }
  }

  const planLabel = org?.plan
    ? org.plan.charAt(0).toUpperCase() + org.plan.slice(1)
    : 'Free';

  const statusLabel = subscription?.status || 'No active subscription';

  const usageItems = usage && limits
    ? [
        { label: 'AI Proposals (this month)', current: usage.ai_proposals_this_month, max: limits.ai_proposals_per_month },
        { label: 'Total Proposals', current: usage.total_proposals, max: limits.max_proposals },
        { label: 'Contracts', current: usage.total_contracts, max: limits.max_contracts },
        { label: 'Reports', current: usage.total_reports, max: limits.max_reports },
        { label: 'Clients', current: usage.total_clients, max: limits.max_clients },
        { label: 'Team Members', current: usage.total_members, max: limits.max_members },
      ]
    : [];

  const sectionClass = 'bg-white border border-gray-100 shadow-sm rounded-xl p-6';

  if (loading) {
    return <div className="text-gray-500 text-center py-20">Loading...</div>;
  }

  return (
    <div className="space-y-8">
      {showSuccess && (
        <div
          data-testid="success-banner"
          className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg text-sm font-medium"
        >
          Plan upgraded successfully!
        </div>
      )}

      {/* Current Plan */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-4">Current Plan</h2>
        <div className="flex items-center gap-3 mb-4">
          <span className="text-2xl font-bold text-[var(--gold)]" data-testid="plan-name">
            {planLabel}
          </span>
          <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-1 rounded" data-testid="plan-status">
            {statusLabel}
          </span>
        </div>
        {subscription?.current_period_end && (
          <p className="text-xs text-gray-400 mb-4">
            Current period ends {new Date(subscription.current_period_end).toLocaleDateString()}
          </p>
        )}
        {org?.stripe_subscription_id && (
          <button
            onClick={handleChangePlan}
            className="px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
            data-testid="change-plan-btn"
          >
            Manage Subscription
          </button>
        )}
        {!org?.stripe_subscription_id && org?.plan === 'free' && (
          <a
            href="/pricing"
            className="inline-block px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
          >
            Upgrade
          </a>
        )}
      </section>

      {/* Usage */}
      {usageItems.length > 0 && (
        <section className={sectionClass}>
          <h2 className="text-gray-900 font-bold text-lg mb-4">Usage</h2>
          <UsageWidget items={usageItems} />
        </section>
      )}

      {/* Invoice History */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-4">Invoice History</h2>
        {invoices.length === 0 ? (
          <p className="text-gray-400" data-testid="no-invoices">No invoices yet</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-400 border-b border-gray-200">
                <th className="pb-2 font-medium">Date</th>
                <th className="pb-2 font-medium">Amount</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2"></th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-b border-gray-100 last:border-0" data-testid="invoice-row">
                  <td className="py-2.5 text-gray-700">{new Date(inv.created_at).toLocaleDateString()}</td>
                  <td className="py-2.5 text-gray-700">
                    ${(inv.amount_cents / 100).toFixed(2)} {inv.currency.toUpperCase()}
                  </td>
                  <td className="py-2.5 text-gray-700 capitalize">{inv.status}</td>
                  <td className="py-2.5">
                    {inv.invoice_url && (
                      <a
                        href={inv.invoice_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-[var(--gold)] hover:text-[var(--gold-dark)] text-xs"
                      >
                        <ExternalLink size={12} /> Receipt
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
