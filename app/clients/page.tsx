'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus, Users } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import type { ClientRecord, ServiceRecord } from '@/lib/types';

const colorMap: Record<string, string> = {
  blue: 'bg-blue-500/20 text-blue-400',
  purple: 'bg-purple-500/20 text-purple-400',
  amber: 'bg-amber-500/20 text-amber-400',
  teal: 'bg-teal-500/20 text-teal-400',
  pink: 'bg-pink-500/20 text-pink-400',
  indigo: 'bg-indigo-500/20 text-indigo-400',
  emerald: 'bg-emerald-500/20 text-emerald-400',
  red: 'bg-red-500/20 text-red-400',
  gray: 'bg-gray-500/20 text-gray-400',
};

const statusBadgeColors: Record<string, string> = {
  active: 'bg-emerald-500/20 text-emerald-400',
  lead: 'bg-[var(--gold)]/20 text-[var(--gold)]',
  archived: 'bg-gray-600/20 text-gray-500',
};

export default function ClientsPage() {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchClients();
    fetch('/api/services')
      .then((res) => res.json())
      .then((data) => setServices(data))
      .catch(() => {});
  }, []);

  function getServiceBadge(serviceName: string) {
    const svc = services.find((s) => s.name === serviceName);
    const color = svc?.color || 'gray';
    return colorMap[color] || colorMap.gray;
  }

  async function fetchClients() {
    const res = await fetch('/api/clients');
    if (res.ok) {
      setClients(await res.json());
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-[var(--navy)]">
      <PortalHeader activeTab="clients" />

      <main className="max-w-6xl mx-auto px-8 py-8">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-white font-bold text-xl">Clients</h2>
          <button
            onClick={() => router.push('/clients/new')}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
          >
            <UserPlus size={16} />
            Add Client
          </button>
        </div>

        {loading ? (
          <div className="text-white/40 text-center py-20">Loading...</div>
        ) : clients.length === 0 ? (
          <div className="text-center py-20">
            <Users size={48} className="mx-auto text-white/20 mb-4" />
            <p className="text-white/40 mb-4">No clients yet</p>
            <button
              onClick={() => router.push('/clients/new')}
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
                className="bg-white/5 border border-white/10 rounded-xl p-6 hover:border-[var(--gold)]/30 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between mb-3">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${statusBadgeColors[c.status]}`}>
                    {c.status}
                  </span>
                </div>

                <h3 className="text-white font-bold text-lg mb-1">{c.name}</h3>
                {c.location && (
                  <p className="text-white/40 text-sm mb-2">{c.location}</p>
                )}
                {c.service_category && (
                  <span className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${getServiceBadge(c.service_category)}`}>
                    {c.service_category}
                  </span>
                )}
                {c.email && (
                  <p className="text-white/30 text-xs mt-3">{c.email}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
