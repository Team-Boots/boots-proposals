'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase';
import { DollarSign, Zap, AlertTriangle, BarChart3, Users, Clock } from 'lucide-react';
import { PLATFORM_ADMIN_ORG_ID } from '@/lib/constants';

interface OrgBreakdown {
  org_id: string;
  org_name: string;
  plan: string;
  job_count: number;
  total_tokens: number;
  total_cost_cents: number;
}

interface JobTypeBreakdown {
  count: number;
  total_tokens: number;
  total_cost_cents: number;
}

interface UsageData {
  total_jobs: number;
  total_tokens: number;
  total_cost_cents: number;
  avg_cost_per_job: number;
  by_org: OrgBreakdown[];
  error_distribution: Record<string, number>;
  by_job_type: Record<string, JobTypeBreakdown>;
  recent_jobs: Array<{
    id: string;
    org_name: string;
    job_type: string;
    status: string;
    actual_tokens: number | null;
    actual_cost_cents: number | null;
    error_code: string | null;
    created_at: string;
  }>;
  period: string;
  launch?: {
    signup_count: number;
    signup_limit: number;
    waitlist_count: number;
  };
}

export default function AdminAiUsagePage() {
  const router = useRouter();
  const [data, setData] = useState<UsageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [period, setPeriod] = useState('30d');

  useEffect(() => {
    checkAdminAccess();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (authorized) fetchData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authorized, period]);

  async function checkAdminAccess() {
    const supabase = createBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace('/login'); return; }

    const { data: profile } = await supabase
      .from('profiles')
      .select('active_org_id')
      .eq('id', user.id)
      .single();

    if (profile?.active_org_id !== PLATFORM_ADMIN_ORG_ID) {
      router.replace('/proposals');
      return;
    }
    setAuthorized(true);
  }

  async function fetchData() {
    try {
      const res = await fetch(`/api/admin/ai-usage?period=${period}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }

  if (!authorized || loading) {
    return <div className="text-gray-500 text-center py-20">Loading...</div>;
  }

  if (!data) {
    return <div className="text-red-500 text-center py-20">Failed to load data</div>;
  }

  const sectionClass = 'bg-white border border-gray-100 shadow-sm rounded-xl p-6';
  const costDollars = (data.total_cost_cents / 100).toFixed(2);

  return (
    <div className="max-w-6xl mx-auto px-8 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">AI Usage Dashboard</h1>
        <div className="flex gap-2">
          {(['7d', '30d', '90d'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                period === p
                  ? 'bg-[var(--navy)] text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className={sectionClass}>
          <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
            <DollarSign size={16} />
            Total Cost
          </div>
          <p className="text-3xl font-bold text-gray-900">${costDollars}</p>
        </div>
        <div className={sectionClass}>
          <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
            <BarChart3 size={16} />
            Total Jobs
          </div>
          <p className="text-3xl font-bold text-gray-900">{data.total_jobs}</p>
        </div>
        <div className={sectionClass}>
          <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
            <Zap size={16} />
            Total Tokens
          </div>
          <p className="text-3xl font-bold text-gray-900">{data.total_tokens.toLocaleString()}</p>
        </div>
        <div className={sectionClass}>
          <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">
            <DollarSign size={16} />
            Avg Cost/Job
          </div>
          <p className="text-3xl font-bold text-gray-900">{data.avg_cost_per_job}¢</p>
        </div>
      </div>

      {/* Launch Signups */}
      {data.launch && (
        <section className={sectionClass}>
          <h2 className="text-gray-900 font-bold text-lg mb-4 flex items-center gap-2">
            <Users size={18} className="text-[var(--gold)]" />
            Launch Signups
          </h2>
          <div className="mb-3">
            <div className="flex justify-between text-sm mb-1">
              <span className="font-medium text-gray-700">
                {data.launch.signup_count} / {data.launch.signup_limit} spots filled
              </span>
              <span className="text-gray-500">
                {Math.round((data.launch.signup_count / data.launch.signup_limit) * 100)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="h-3 rounded-full transition-all"
                style={{
                  width: `${Math.min(100, (data.launch.signup_count / data.launch.signup_limit) * 100)}%`,
                  background: data.launch.signup_count >= data.launch.signup_limit
                    ? '#ef4444'
                    : 'var(--gold)',
                }}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Clock size={14} />
            {data.launch.waitlist_count} on waitlist
          </div>
        </section>
      )}

      {/* Cost by Job Type */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-4">Cost by Document Type</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-400 border-b border-gray-200">
              <th className="pb-2 font-medium">Job Type</th>
              <th className="pb-2 font-medium text-right">Jobs</th>
              <th className="pb-2 font-medium text-right">Tokens</th>
              <th className="pb-2 font-medium text-right">Cost</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(data.by_job_type).map(([type, stats]) => (
              <tr key={type} className="border-b border-gray-100 last:border-0">
                <td className="py-2.5 text-gray-700 font-medium">{formatJobType(type)}</td>
                <td className="py-2.5 text-gray-700 text-right">{stats.count}</td>
                <td className="py-2.5 text-gray-700 text-right">{stats.total_tokens.toLocaleString()}</td>
                <td className="py-2.5 text-gray-700 text-right">${(stats.total_cost_cents / 100).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Cost by Org */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-4">Cost by Organization</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-400 border-b border-gray-200">
              <th className="pb-2 font-medium">Organization</th>
              <th className="pb-2 font-medium">Plan</th>
              <th className="pb-2 font-medium text-right">Jobs</th>
              <th className="pb-2 font-medium text-right">Cost</th>
            </tr>
          </thead>
          <tbody>
            {data.by_org.map((org) => (
              <tr key={org.org_id} className="border-b border-gray-100 last:border-0">
                <td className="py-2.5 text-gray-700 font-medium">{org.org_name}</td>
                <td className="py-2.5">
                  <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded capitalize">
                    {org.plan}
                  </span>
                </td>
                <td className="py-2.5 text-gray-700 text-right">{org.job_count}</td>
                <td className="py-2.5 text-gray-700 text-right">${(org.total_cost_cents / 100).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Error Distribution */}
      {Object.keys(data.error_distribution).length > 0 && (
        <section className={sectionClass}>
          <h2 className="text-gray-900 font-bold text-lg mb-4 flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-500" />
            Error Distribution
          </h2>
          <div className="grid grid-cols-3 gap-4">
            {Object.entries(data.error_distribution)
              .sort(([, a], [, b]) => b - a)
              .map(([code, count]) => (
                <div key={code} className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-400 uppercase tracking-wide">{code.replace('_', ' ')}</p>
                  <p className="text-2xl font-bold text-gray-900">{count}</p>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Recent Jobs */}
      {data.recent_jobs.length > 0 && (
        <section className={sectionClass}>
          <h2 className="text-gray-900 font-bold text-lg mb-4">Recent Jobs (Last 50)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-400 border-b border-gray-200">
                  <th className="pb-2 font-medium">Org</th>
                  <th className="pb-2 font-medium">Type</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium text-right">Tokens</th>
                  <th className="pb-2 font-medium text-right">Cost</th>
                  <th className="pb-2 font-medium">Error</th>
                  <th className="pb-2 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {data.recent_jobs.map((job) => (
                  <tr key={job.id} className="border-b border-gray-100 last:border-0">
                    <td className="py-2 text-gray-700">{job.org_name}</td>
                    <td className="py-2 text-gray-700">{formatJobType(job.job_type)}</td>
                    <td className="py-2">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                        job.status === 'completed' ? 'bg-green-100 text-green-700' :
                        job.status === 'failed' ? 'bg-red-100 text-red-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {job.status}
                      </span>
                    </td>
                    <td className="py-2 text-gray-700 text-right">{job.actual_tokens?.toLocaleString() || '\u2014'}</td>
                    <td className="py-2 text-gray-700 text-right">
                      {job.actual_cost_cents != null ? `${job.actual_cost_cents}\u00A2` : '\u2014'}
                    </td>
                    <td className="py-2 text-gray-500 text-xs">{job.error_code || '\u2014'}</td>
                    <td className="py-2 text-gray-500 text-xs">{new Date(job.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function formatJobType(type: string): string {
  return type
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
