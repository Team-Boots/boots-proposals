'use client';

import { useCallback, useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { UserPlus, Users, ChevronRight, Upload } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import ClientImporter from '@/components/clients/ClientImporter';
import type { ClientRecord, ServiceRecord } from '@/lib/types';

const colorMap: Record<string, string> = {
  blue: 'bg-blue-100 text-blue-700',
  purple: 'bg-purple-100 text-purple-700',
  amber: 'bg-amber-100 text-amber-700',
  teal: 'bg-teal-100 text-teal-700',
  pink: 'bg-pink-100 text-pink-700',
  indigo: 'bg-indigo-100 text-indigo-700',
  emerald: 'bg-emerald-100 text-emerald-700',
  red: 'bg-red-100 text-red-700',
  gray: 'bg-gray-100 text-gray-700',
};

const statusBadgeColors: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700',
  lead: 'bg-amber-50 text-amber-700',
  archived: 'bg-gray-100 text-gray-500',
};

export default function ClientsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--apple-gray)]"><div className="text-gray-500 text-center py-20">Loading...</div></div>}>
      <ClientsPageContent />
    </Suspense>
  );
}

function ClientsPageContent() {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showImporter, setShowImporter] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = searchParams.get('returnTo');

  const fetchClients = useCallback(async () => {
    const res = await fetch('/api/clients');
    if (res.ok) {
      setClients(await res.json());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchClients();

    fetch('/api/services')
      .then((res) => res.json())
      .then((data) => setServices(data))
      .catch(() => {});
  }, [fetchClients]);

  function getServiceBadge(serviceName: string) {
    const svc = services.find((s) => s.name === serviceName);
    const color = svc?.color || 'gray';
    return colorMap[color] || colorMap.gray;
  }

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="clients" />

      <main className="max-w-6xl mx-auto px-8 py-8">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-gray-900 font-bold text-xl">Clients</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowImporter(true)}
              className="flex items-center gap-2 px-4 py-2 border border-gray-200 text-gray-700 font-semibold text-sm rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Upload size={16} />
              Import CSV
            </button>
            <button
              onClick={() => router.push(returnTo ? `/clients/new?returnTo=${encodeURIComponent(returnTo)}` : '/clients/new')}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
            >
              <UserPlus size={16} />
              Add Client
            </button>
          </div>
        </div>

        {loading ? (
          <div className="text-gray-500 text-center py-20">Loading...</div>
        ) : clients.length === 0 ? (
          <div className="text-center py-20">
            <Users size={48} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-900 mb-4">No clients yet</p>
            <button
              onClick={() => router.push(returnTo ? `/clients/new?returnTo=${encodeURIComponent(returnTo)}` : '/clients/new')}
              className="px-6 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
            >
              Add Your First Client
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {clients.map((c) => (
              <div
                key={c.id}
                onClick={() => router.push(`/clients/${c.id}`)}
                className="bg-white border border-gray-100 shadow-sm rounded-xl p-6 hover:shadow-md hover:border-gray-200 transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between mb-3">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${statusBadgeColors[c.status]}`}>
                    {c.status}
                  </span>
                  <ChevronRight size={16} className="text-gray-300" />
                </div>

                <h3 className="text-gray-900 font-bold text-lg mb-1">{c.name}</h3>
                {c.location && (
                  <p className="text-gray-900 text-sm mb-2">{c.location}</p>
                )}
                {c.service_category && (
                  <span className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${getServiceBadge(c.service_category)}`}>
                    {c.service_category}
                  </span>
                )}
                {c.email && (
                  <p className="text-gray-500 text-xs mt-3">{c.email}</p>
                )}
              </div>
            ))}
          </div>
        )}

        {showImporter && (
          <ClientImporter
            onClose={() => setShowImporter(false)}
            onImported={() => fetchClients()}
          />
        )}
      </main>
    </div>
  );
}
