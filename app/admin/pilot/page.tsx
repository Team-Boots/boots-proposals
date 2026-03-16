'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase';
import { PLATFORM_ADMIN_ORG_ID } from '@/lib/constants';

interface OrgRow {
  id: string;
  name: string;
  is_test: boolean;
  plan: string;
  created_at: string;
  owner_name?: string;
  owner_email?: string;
  proposal_count: number;
}

interface WaitlistRow {
  id: string;
  email: string;
  source: string;
  created_at: string;
}

interface Stats {
  total_orgs: number;
  real_orgs: number;
  test_orgs: number;
  waitlist_count: number;
}

interface PilotData {
  orgs: OrgRow[];
  waitlist: WaitlistRow[];
  launch_limit: number;
  stats: Stats;
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white border rounded-lg p-4 text-center">
      <div className="text-sm text-gray-500">{label}</div>
      <input
        readOnly
        tabIndex={-1}
        value={value}
        className="w-full text-center text-2xl font-bold bg-transparent border-none outline-none pointer-events-none"
        aria-label={`${label}: ${value}`}
      />
    </div>
  );
}

export default function AdminPilotPage() {
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [data, setData] = useState<PilotData | null>(null);
  const [limitValue, setLimitValue] = useState<string>('');
  const [saving, setSaving] = useState(false);

  // Auth gating
  useEffect(() => {
    const supabase = createBrowserClient();
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setIsAdmin(false);
        return;
      }
      const { data: profile } = await supabase
        .from('profiles')
        .select('active_org_id')
        .eq('id', user.id)
        .single();

      if (profile?.active_org_id === PLATFORM_ADMIN_ORG_ID) {
        setIsAdmin(true);
      } else {
        setIsAdmin(false);
        router.push('/dashboard');
      }
    })();
  }, [router]);

  async function fetchData() {
    const res = await fetch('/api/admin/pilot', {
      credentials: 'include',
    });
    if (res.ok) {
      const json = await res.json();
      setData(json);
      setLimitValue(String(json.launch_limit));
    }
  }

  // Fetch data
  useEffect(() => {
    if (isAdmin !== true) return;
    fetchData();
  }, [isAdmin]);

  async function handleToggleTest(orgId: string, currentIsTest: boolean) {
    await fetch('/api/admin/pilot', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'set_test', org_id: orgId, is_test: !currentIsTest }),
    });
    fetchData();
  }

  async function handleSaveLimit() {
    const num = Number(limitValue);
    if (!num || num <= 0) return;
    setSaving(true);
    await fetch('/api/admin/pilot', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'set_limit', limit: num }),
    });
    setSaving(false);
    fetchData();
  }

  if (isAdmin === null) {
    return <div className="p-8 text-center text-gray-500">Loading...</div>;
  }

  if (!isAdmin) {
    return <div className="p-8 text-center text-gray-500">Redirecting...</div>;
  }

  if (!data) {
    return <div className="p-8 text-center text-gray-500">Loading pilot data...</div>;
  }

  return (
    <div className="max-w-6xl mx-auto p-8">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Pilot Control</h1>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4 mb-8" data-testid="pilot-stats">
        <StatCard label="Total Orgs" value={data.stats.total_orgs} />
        <StatCard label="Real Pilot Users" value={data.stats.real_orgs} />
        <StatCard label="Test Orgs" value={data.stats.test_orgs} />
        <StatCard label="Waitlist" value={data.stats.waitlist_count} />
      </div>

      {/* Launch limit control */}
      <div className="bg-white border rounded-lg p-4 mb-8 flex items-center gap-4">
        <label className="text-sm font-medium text-gray-700">Launch Limit:</label>
        <input
          type="number"
          value={limitValue}
          onChange={(e) => setLimitValue(e.target.value)}
          className="w-24 border rounded px-3 py-1.5 text-sm"
          min={1}
        />
        <button
          onClick={handleSaveLimit}
          disabled={saving}
          className="px-4 py-1.5 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>

      {/* Orgs table */}
      <h2 className="text-lg font-semibold text-gray-900 mb-3">Organizations</h2>
      <div className="bg-white border rounded-lg overflow-hidden mb-8">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-2 font-medium text-gray-600">Name</th>
              <th className="text-left px-4 py-2 font-medium text-gray-600">Owner Email</th>
              <th className="text-left px-4 py-2 font-medium text-gray-600">Plan</th>
              <th className="text-right px-4 py-2 font-medium text-gray-600">Proposals</th>
              <th className="text-center px-4 py-2 font-medium text-gray-600">Is Test</th>
            </tr>
          </thead>
          <tbody>
            {data.orgs.map((org) => (
              <tr key={org.id} className="border-b last:border-0">
                <td className="px-4 py-2">{org.name}</td>
                <td className="px-4 py-2">{org.owner_email || '-'}</td>
                <td className="px-4 py-2">{org.plan}</td>
                <td className="px-4 py-2 text-right">{org.proposal_count}</td>
                <td className="px-4 py-2 text-center">
                  <input
                    type="checkbox"
                    checked={org.is_test}
                    onChange={() => handleToggleTest(org.id, org.is_test)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Waitlist table */}
      <h2 className="text-lg font-semibold text-gray-900 mb-3">Waitlist</h2>
      <div className="bg-white border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-2 font-medium text-gray-600">Email</th>
              <th className="text-left px-4 py-2 font-medium text-gray-600">Source</th>
            </tr>
          </thead>
          <tbody>
            {data.waitlist.map((w) => (
              <tr key={w.id} className="border-b last:border-0">
                <td className="px-4 py-2">{w.email}</td>
                <td className="px-4 py-2">{w.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
