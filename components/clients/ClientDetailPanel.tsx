'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Building2,
  Home,
  Phone,
  Mail,
  MessageSquare,
  Pencil,
  Trash2,
  Plus,
  Loader2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { ClientQuote, ClientRecord } from '@/lib/types';
import type { LatestIntelRunPayload } from '@/app/api/clients/[id]/latest-intel-run/route';
import ClientQuoteForm from './ClientQuoteForm';
import ClientIntelSection from './ClientIntelSection';
import ClientIntelFindingsPanel from './ClientIntelFindingsPanel';

interface ClientDetailPanelProps {
  clientId: string;
  onClientUpdated: () => void;
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
};

const COLLAPSED_ROW_COUNT = 3;

function formatCurrency(value: number | null): string {
  if (value == null) return '—';
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ClientDetailPanel({ clientId, onClientUpdated }: ClientDetailPanelProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryRunId = searchParams.get('run');
  const [client, setClient] = useState<ClientRecord | null>(null);
  const [quotes, setQuotes] = useState<ClientQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [partialError, setPartialError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [editingQuote, setEditingQuote] = useState<ClientQuote | null>(null);
  const [showNewQuote, setShowNewQuote] = useState(false);
  const [latestRun, setLatestRun] = useState<LatestIntelRunPayload | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setPartialError(null);
    const [clientRes, quotesRes] = await Promise.allSettled([
      fetch(`/api/clients/${clientId}`),
      fetch(`/api/client-quotes?client_id=${clientId}`),
    ]);

    if (clientRes.status === 'fulfilled' && clientRes.value.ok) {
      setClient(await clientRes.value.json());
    } else {
      setClient(null);
    }

    if (quotesRes.status === 'fulfilled' && quotesRes.value.ok) {
      setQuotes(await quotesRes.value.json());
    } else {
      setQuotes([]);
      setPartialError('Could not load quotes for this client.');
    }

    setLoading(false);
  }, [clientId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleDeleteClient() {
    if (!client) return;
    if (!confirm(`Delete "${client.name}"? This will also delete all of their quotes.`)) return;
    const res = await fetch(`/api/clients/${client.id}`, { method: 'DELETE' });
    if (res.ok) {
      onClientUpdated();
    } else {
      alert('Failed to delete client.');
    }
  }

  async function handleDeleteQuote(quoteId: string) {
    if (!confirm('Delete this quote?')) return;
    const res = await fetch(`/api/client-quotes/${quoteId}`, { method: 'DELETE' });
    if (res.ok) {
      fetchData();
    } else {
      alert('Failed to delete quote.');
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <Loader2 size={20} className="animate-spin" />
      </div>
    );
  }

  if (!client) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        Client not found.
      </div>
    );
  }

  const visibleQuotes = expanded ? quotes : quotes.slice(0, COLLAPSED_ROW_COUNT);
  const TypeIcon = client.type === 'Commercial' ? Building2 : Home;
  const typeColor = client.type === 'Commercial' ? 'text-orange-600' : 'text-emerald-600';
  const typeBg = client.type === 'Commercial' ? 'bg-orange-50' : 'bg-emerald-50';

  return (
    <div className="p-6 space-y-6" data-testid="client-detail-panel">
      {/* Info card */}
      <div className="bg-white border border-gray-200 rounded-lg p-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{client.name}</h2>
            <p className="text-xs text-gray-400 font-mono mt-0.5">{client.id}</p>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => router.push(`/clients/${client.id}`)}
              className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-md"
              aria-label="Edit client"
            >
              <Pencil size={16} />
            </button>
            <button
              onClick={handleDeleteClient}
              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md"
              aria-label="Delete client"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-3">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 ${typeBg} ${typeColor} border border-current rounded-md text-xs font-medium`}>
            <TypeIcon size={12} />
            {client.type}
          </span>
          {client.company && (
            <span className="text-sm text-gray-700">{client.company}</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          {client.phone && (
            <div className="flex items-center gap-2">
              <span className="text-gray-700">{client.phone}</span>
              <a
                href={`tel:${client.phone}`}
                className="p-1 text-gray-400 hover:text-blue-600 rounded"
                aria-label="Call"
              >
                <Phone size={14} />
              </a>
              <a
                href={`sms:${client.phone}`}
                className="p-1 text-gray-400 hover:text-blue-600 rounded"
                aria-label="Text"
              >
                <MessageSquare size={14} />
              </a>
            </div>
          )}
          {client.email && (
            <div className="flex items-center gap-2">
              <span className="text-gray-700 truncate">{client.email}</span>
              <a
                href={`mailto:${client.email}`}
                className="p-1 text-gray-400 hover:text-blue-600 rounded"
                aria-label="Email"
              >
                <Mail size={14} />
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Client intelligence — Spine-2, reads client_memory + falls back to psychographics */}
      <ClientIntelSection
        clientId={client.id}
        clientWebsite={client.website_url}
        onLatestRunChange={setLatestRun}
      />

      {(() => {
        const findingsRunId =
          queryRunId || (latestRun?.status === 'awaiting_review' ? latestRun.id : null);
        if (!findingsRunId) return null;
        return (
          <ClientIntelFindingsPanel
            key={findingsRunId}
            runId={findingsRunId}
          />
        );
      })()}

      {/* Related quotes */}
      <div className="bg-white border border-gray-200 rounded-lg">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900">Related Quotes</h3>
          <button
            onClick={() => setShowNewQuote(true)}
            className="flex items-center gap-1 text-sm font-medium text-[var(--gold-dark)] hover:underline"
          >
            <Plus size={14} /> Add
          </button>
        </div>

        {partialError && (
          <div className="px-5 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-800">
            {partialError}
          </div>
        )}

        {quotes.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-gray-500">
            No quotes yet. Click <span className="font-medium">Add</span> to create one.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
                  <tr>
                    <th className="text-left px-4 py-2 font-medium">Service</th>
                    <th className="text-left px-4 py-2 font-medium">Status</th>
                    <th className="text-right px-4 py-2 font-medium">Quote</th>
                    <th className="text-left px-4 py-2 font-medium">Q/P</th>
                    <th className="px-4 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {visibleQuotes.map((q) => (
                    <tr
                      key={q.id}
                      className="border-t border-gray-100 hover:bg-gray-50 cursor-pointer"
                      onClick={() => setEditingQuote(q)}
                    >
                      <td className="px-4 py-2.5 text-gray-900">
                        <div className="font-medium truncate max-w-xs">{q.service || '—'}</div>
                        {q.service_description && (
                          <div className="text-xs text-gray-500 truncate max-w-xs">
                            {q.service_description}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium border ${
                            STATUS_COLORS[q.status] || 'bg-gray-50 text-gray-600 border-gray-200'
                          }`}
                        >
                          {q.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right text-gray-900 tabular-nums">
                        {formatCurrency(q.discounted_quote)}
                      </td>
                      <td className="px-4 py-2.5 text-gray-600">{q.quote_type[0]}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteQuote(q.id);
                          }}
                          className="p-1 text-gray-400 hover:text-red-600 rounded"
                          aria-label="Delete quote"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {quotes.length > COLLAPSED_ROW_COUNT && (
              <button
                onClick={() => setExpanded((v) => !v)}
                className="w-full flex items-center justify-center gap-1 px-5 py-2 text-xs font-medium text-gray-500 hover:text-gray-900 hover:bg-gray-50 border-t border-gray-200"
              >
                {expanded ? (
                  <>
                    <ChevronUp size={12} /> Collapse
                  </>
                ) : (
                  <>
                    <ChevronDown size={12} /> Show {quotes.length - COLLAPSED_ROW_COUNT} more
                  </>
                )}
              </button>
            )}
          </>
        )}
      </div>

      {showNewQuote && (
        <ClientQuoteForm
          client={client}
          onClose={() => setShowNewQuote(false)}
          onSaved={() => {
            fetchData();
            setShowNewQuote(false);
          }}
        />
      )}
      {editingQuote && (
        <ClientQuoteForm
          client={client}
          quote={editingQuote}
          onClose={() => setEditingQuote(null)}
          onSaved={() => {
            fetchData();
            setEditingQuote(null);
          }}
        />
      )}
    </div>
  );
}
