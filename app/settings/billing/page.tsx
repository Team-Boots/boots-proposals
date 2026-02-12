'use client';

import { useEffect, useState } from 'react';
import PortalHeader from '@/components/PortalHeader';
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

export default function BillingPage() {
  const [org, setOrg] = useState<OrgBilling | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [limits, setLimits] = useState<Limits | null>(null);
  const [loading, setLoading] = useState(true);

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

  if (loading) {
    return (
      <>
        <PortalHeader />
        <div className="max-w-3xl mx-auto p-6">
          <p className="text-gray-500">Loading billing information...</p>
        </div>
      </>
    );
  }

  return (
    <>
      <PortalHeader />
      <div className="max-w-3xl mx-auto p-6 space-y-8">
        <h1 className="text-2xl font-bold text-gray-900">Billing</h1>

        {/* Current Plan */}
        <section className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-2">Current Plan</h2>
          <div className="flex items-center gap-3 mb-4">
            <span className="text-2xl font-bold text-gray-900" data-testid="plan-name">
              {planLabel}
            </span>
            <span className="text-sm text-gray-500 bg-gray-100 px-2 py-1 rounded" data-testid="plan-status">
              {statusLabel}
            </span>
          </div>
          {org?.stripe_subscription_id && (
            <button
              onClick={handleChangePlan}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
              data-testid="change-plan-btn"
            >
              Change Plan
            </button>
          )}
          {!org?.stripe_subscription_id && org?.plan === 'free' && (
            <a
              href="/pricing"
              className="inline-block px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              Upgrade
            </a>
          )}
        </section>

        {/* Usage */}
        {usageItems.length > 0 && (
          <section className="bg-white border border-gray-200 rounded-lg p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Usage</h2>
            <UsageWidget items={usageItems} />
          </section>
        )}

        {/* Invoice History */}
        <section className="bg-white border border-gray-200 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Invoice History</h2>
          {invoices.length === 0 ? (
            <p className="text-gray-500" data-testid="no-invoices">No invoices yet</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b">
                  <th className="pb-2">Date</th>
                  <th className="pb-2">Amount</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2"></th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} className="border-b last:border-0" data-testid="invoice-row">
                    <td className="py-2">{new Date(inv.created_at).toLocaleDateString()}</td>
                    <td className="py-2">
                      ${(inv.amount_cents / 100).toFixed(2)} {inv.currency.toUpperCase()}
                    </td>
                    <td className="py-2 capitalize">{inv.status}</td>
                    <td className="py-2">
                      {inv.invoice_url && (
                        <a href={inv.invoice_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                          Receipt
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
    </>
  );
}
