'use client';

import { Loader2, Plug, Unplug, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import type { ProviderSummary } from '@/lib/integrations/types';

interface Props {
  summary: ProviderSummary;
  busy: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

function StatusBadge({ status }: { status: ProviderSummary['status'] }) {
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-green-700 bg-green-50 rounded-full">
        <CheckCircle2 size={12} /> Active
      </span>
    );
  }
  if (status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-amber-700 bg-amber-50 rounded-full">
        <Clock size={12} /> Pending
      </span>
    );
  }
  if (status === 'error' || status === 'expired') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-red-700 bg-red-50 rounded-full">
        <AlertCircle size={12} /> {status === 'expired' ? 'Expired' : 'Error'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-gray-500 bg-gray-50 rounded-full">
      Not connected
    </span>
  );
}

function formatRelative(iso: string | null): string {
  if (!iso) return 'Never';
  const ms = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function ProviderCard({ summary, busy, onConnect, onDisconnect }: Props) {
  const { displayName, status, statusMessage, lastSyncedAt, itemsCount, oauthConfigured, enabled } = summary;
  const isConnected = status === 'active' || status === 'pending' || status === 'error' || status === 'expired';
  const canConnect = enabled && oauthConfigured && !isConnected;
  const canDisconnect = isConnected;
  const connectTitle = !enabled
    ? 'Coming soon'
    : !oauthConfigured
      ? 'OAuth credentials not configured'
      : undefined;

  return (
    <div
      className="bg-white border border-gray-100 shadow-sm rounded-xl p-5 flex items-center justify-between gap-4"
      data-testid={`provider-card-${summary.provider}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 mb-1">
          <h3 className="text-gray-900 font-semibold text-base truncate">{displayName}</h3>
          {!enabled && status === 'not_connected' ? (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-gray-600 bg-gray-100 rounded-full"
              data-testid={`coming-soon-${summary.provider}`}
            >
              Coming soon
            </span>
          ) : (
            <StatusBadge status={status} />
          )}
        </div>
        <div className="text-xs text-gray-500 space-y-0.5">
          {status === 'active' && (
            <p>
              Last synced {formatRelative(lastSyncedAt)} · {itemsCount} item{itemsCount === 1 ? '' : 's'}
            </p>
          )}
          {status === 'pending' && <p>Waiting for OAuth callback…</p>}
          {(status === 'error' || status === 'expired') && statusMessage && (
            <p className="text-red-600">{statusMessage}</p>
          )}
          {status === 'not_connected' && !enabled && (
            <p>This integration is not yet available.</p>
          )}
          {status === 'not_connected' && enabled && !oauthConfigured && (
            <p className="text-amber-700">OAuth credentials not yet configured for {displayName}.</p>
          )}
          {status === 'not_connected' && enabled && oauthConfigured && (
            <p>Not connected yet.</p>
          )}
        </div>
      </div>

      <div className="shrink-0">
        {canDisconnect ? (
          <button
            type="button"
            onClick={onDisconnect}
            disabled={busy}
            className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
            data-testid={`disconnect-${summary.provider}`}
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Unplug size={14} />}
            Disconnect
          </button>
        ) : (
          <button
            type="button"
            onClick={onConnect}
            disabled={busy || !canConnect}
            className="flex items-center gap-1.5 px-3 py-2 text-sm font-bold text-[var(--navy)] bg-[var(--gold)] rounded-lg hover:bg-[var(--gold-dark)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            data-testid={`connect-${summary.provider}`}
            title={connectTitle}
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Plug size={14} />}
            Connect
          </button>
        )}
      </div>
    </div>
  );
}
