'use client';

import { useCallback, useEffect, useRef, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Users,
  Upload,
  Phone,
  Mail,
  MessageSquare,
  Building2,
  Home,
} from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import ClientImporter from '@/components/clients/ClientImporter';
import ClientDetailPanel from '@/components/clients/ClientDetailPanel';
import ClientAddMenu from '@/components/clients/ClientAddMenu';
import type { ClientRecord } from '@/lib/types';

export default function ClientsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--apple-gray)]">
          <div className="text-gray-500 text-center py-20">Loading...</div>
        </div>
      }
    >
      <ClientsPageContent />
    </Suspense>
  );
}

function ClientsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = searchParams.get('returnTo');
  const selectedFromUrl = searchParams.get('selected');

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showImporter, setShowImporter] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(
    selectedFromUrl,
  );

  // Sync selection from ?selected= only when the URL actually changes — not
  // when local state changes — so clicking a different card doesn't get
  // immediately reverted back to the URL's value.
  const lastUrlSelectedRef = useRef<string | null>(selectedFromUrl);
  useEffect(() => {
    if (selectedFromUrl !== lastUrlSelectedRef.current) {
      lastUrlSelectedRef.current = selectedFromUrl;
      if (selectedFromUrl) setSelectedClientId(selectedFromUrl);
    }
  }, [selectedFromUrl]);

  const fetchClients = useCallback(async () => {
    const res = await fetch('/api/clients');
    if (res.ok) {
      setClients(await res.json());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  const newClientHref = returnTo
    ? `/clients/new?returnTo=${encodeURIComponent(returnTo)}`
    : '/clients/new';

  return (
    <div className="min-h-screen bg-[var(--apple-gray)] flex flex-col">
      <PortalHeader activeTab="clients" />

      <div className="flex flex-1 overflow-hidden">
        {/* Left panel — client list */}
        <aside className="w-[380px] shrink-0 bg-white border-r border-gray-200 flex flex-col">
          <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-gray-900 font-bold">Customers</h2>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowImporter(true)}
                className="p-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-md"
                aria-label="Import CSV"
              >
                <Upload size={16} />
              </button>
              <ClientAddMenu newClientHref={newClientHref} />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="text-gray-500 text-center py-12 text-sm">Loading...</div>
            ) : clients.length === 0 ? (
              <div className="text-center py-12 px-5">
                <Users size={36} className="mx-auto text-gray-300 mb-3" />
                <p className="text-gray-900 text-sm mb-3">No clients yet</p>
                <button
                  onClick={() => router.push(newClientHref)}
                  className="px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-xs rounded-lg hover:bg-[var(--gold-dark)]"
                >
                  Add Your First Client
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {clients.map((c) => {
                  const isSelected = c.id === selectedClientId;
                  const TypeIcon = c.type === 'Commercial' ? Building2 : Home;
                  const typeColor =
                    c.type === 'Commercial' ? 'text-orange-600' : 'text-emerald-600';
                  return (
                    <li
                      key={c.id}
                      className={`px-5 py-3 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50 border-l-2 border-blue-400'
                          : 'hover:bg-gray-50 border-l-2 border-transparent'
                      }`}
                    >
                      <div onClick={() => setSelectedClientId(c.id)}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold text-gray-900 truncate">{c.name}</span>
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium rounded ${typeColor} bg-white border border-current`}
                          >
                            <TypeIcon size={10} />
                            {c.type}
                          </span>
                        </div>
                        {c.company && (
                          <p className="text-xs text-gray-500 truncate">{c.company}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 mt-2">
                        {c.phone && (
                          <>
                            <a
                              href={`tel:${c.phone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-white rounded"
                              aria-label="Call"
                            >
                              <Phone size={12} />
                            </a>
                            <a
                              href={`sms:${c.phone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-white rounded"
                              aria-label="Text"
                            >
                              <MessageSquare size={12} />
                            </a>
                          </>
                        )}
                        {c.email && (
                          <a
                            href={`mailto:${c.email}`}
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-white rounded"
                            aria-label="Email"
                          >
                            <Mail size={12} />
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Right panel — detail */}
        <main className="flex-1 overflow-y-auto bg-[var(--apple-gray)]">
          {selectedClientId ? (
            <ClientDetailPanel
              key={selectedClientId}
              clientId={selectedClientId}
              onClientUpdated={() => {
                fetchClients();
                setSelectedClientId(null);
              }}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-400 text-sm">
              Select a client to view details
            </div>
          )}
        </main>
      </div>

      {showImporter && (
        <ClientImporter
          onClose={() => setShowImporter(false)}
          onImported={() => fetchClients()}
        />
      )}
    </div>
  );
}
