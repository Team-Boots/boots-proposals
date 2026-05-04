'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Plug } from 'lucide-react';
import toast from 'react-hot-toast';
import ProviderCard from '@/components/integrations/ProviderCard';
import type { ProviderSummary } from '@/lib/integrations/types';
import { PROVIDER_KEYS, type ProviderKey } from '@/lib/integrations/providers';

const OAUTH_ERROR_COPY: Record<string, string> = {
  access_denied: 'You declined the connection request.',
  server_error: 'The provider reported a server error. Try again.',
  temporarily_unavailable: 'The provider is temporarily unavailable. Try again later.',
  provider_error: 'The provider returned an unexpected error.',
  invalid_provider: 'Unknown integration provider.',
  invalid_state: 'The OAuth session could not be validated. Please reconnect.',
  state_expired: 'The OAuth session expired. Please reconnect.',
  provider_mismatch: 'OAuth provider mismatch. Please reconnect.',
  cross_org: 'That connection belongs to another organization.',
  missing_params: 'The OAuth callback was missing required parameters.',
  exchange_failed: 'Could not exchange the OAuth code for a token.',
  vault_failed: 'Could not store the credential securely. Please try again.',
  activate_failed: 'Could not activate the connection. Please try again.',
  job_failed: 'Connected, but could not schedule the initial sync.',
  enqueue_failed: 'Connected, but could not queue the initial sync.',
};

function IntegrationsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [providers, setProviders] = useState<ProviderSummary[] | null>(null);
  const [availableForOrg, setAvailableForOrg] = useState<boolean>(true);
  const [busyProvider, setBusyProvider] = useState<ProviderKey | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/integrations', { cache: 'no-store' });
    if (!res.ok) {
      toast.error('Failed to load integrations');
      return;
    }
    const data: { providers: ProviderSummary[]; availableForOrg: boolean } = await res.json();
    setProviders(data.providers);
    setAvailableForOrg(data.availableForOrg);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const connected = searchParams.get('connected');
    const errorCode = searchParams.get('error');
    const errorProvider = searchParams.get('provider');

    if (connected) {
      toast.success(`${connected.replace('_', ' ')} connected. Initial sync queued.`);
    }

    if (errorCode) {
      const copy = OAUTH_ERROR_COPY[errorCode] ?? `Connection failed (${errorCode}).`;
      const safeProvider =
        errorProvider && (PROVIDER_KEYS as readonly string[]).includes(errorProvider)
          ? errorProvider
          : null;
      toast.error(safeProvider ? `${safeProvider}: ${copy}` : copy);
    }

    if (connected || errorCode) {
      router.replace('/settings/integrations');
    }
  }, [searchParams, router]);

  const handleConnect = useCallback(async (provider: ProviderKey) => {
    setBusyProvider(provider);
    try {
      const res = await fetch(`/api/integrations/${provider}/connect`, { method: 'POST' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.error || 'Could not start OAuth flow');
        return;
      }
      if (body.authUrl) {
        window.location.href = body.authUrl;
        return;
      }
      toast.error('Missing auth URL from server');
    } finally {
      setBusyProvider(null);
    }
  }, []);

  const handleDisconnect = useCallback(
    async (provider: ProviderKey) => {
      const confirmed = window.confirm(
        `Disconnect ${provider.replace('_', ' ')}? Existing data stays; no future syncs.`,
      );
      if (!confirmed) return;

      setBusyProvider(provider);
      try {
        const res = await fetch(`/api/integrations/${provider}/disconnect`, { method: 'POST' });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(body.error || 'Disconnect failed');
          return;
        }
        toast.success(`${provider.replace('_', ' ')} disconnected`);
        await load();
      } finally {
        setBusyProvider(null);
      }
    },
    [load],
  );

  if (!providers) {
    return <div className="text-gray-500 text-center py-20">Loading…</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Plug size={22} className="text-[var(--gold)]" />
        <h2 className="text-xl font-bold text-gray-900">Integrations</h2>
      </div>

      <section className="bg-white border border-gray-100 shadow-sm rounded-xl p-5">
        <p className="text-sm text-gray-600">
          Connect your tools so Boots can learn from real client data. We pull contacts,
          deals, documents, and invoices — never sending copies to anyone else.
        </p>
      </section>

      {!availableForOrg && (
        <section className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
          Integrations are coming soon. You&apos;ll be notified when they&apos;re available for your account.
        </section>
      )}

      <div className="space-y-3">
        {providers.map((summary) => (
          <ProviderCard
            key={summary.provider}
            summary={summary}
            busy={busyProvider === summary.provider}
            onConnect={() => handleConnect(summary.provider)}
            onDisconnect={() => handleDisconnect(summary.provider)}
          />
        ))}
      </div>
    </div>
  );
}

export default function IntegrationsSettingsPage() {
  return (
    <Suspense fallback={<div className="text-gray-500 text-center py-20">Loading…</div>}>
      <IntegrationsContent />
    </Suspense>
  );
}
