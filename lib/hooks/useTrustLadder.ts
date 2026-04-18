'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export interface TrustLadderStatus {
  brain: boolean;
  clients: boolean;
  branding: boolean;
  services: boolean;
  chatFaq: boolean;
  proposals: boolean;
  templates: boolean;
  plan: string;
}

export interface UseTrustLadderResult {
  status: TrustLadderStatus | null;
  isLoading: boolean;
  unauthenticated: boolean;
  error: string | null;
  refetch: () => void;
}

const POLL_INTERVAL_MS = 60_000;

// useTrustLadder — fetches /api/trust-ladder/status on mount, on pathname
// change, and every 60s while mounted. Returns `unauthenticated: true` if the
// API replies 401 so the caller can hide the checklist on public pages.
export function useTrustLadder(): UseTrustLadderResult {
  const pathname = usePathname();
  const [status, setStatus] = useState<TrustLadderStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchStatus = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch('/api/trust-ladder/status', {
        signal: controller.signal,
        cache: 'no-store',
      });
      if (res.status === 401) {
        setUnauthenticated(true);
        setStatus(null);
        setError(null);
        return;
      }
      if (!res.ok) {
        setError(`status ${res.status}`);
        return;
      }
      const data = (await res.json()) as TrustLadderStatus;
      setUnauthenticated(false);
      setStatus(data);
      setError(null);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'fetch failed');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch on mount + on pathname change
  useEffect(() => {
    fetchStatus();
  }, [fetchStatus, pathname]);

  // Poll every 60s
  useEffect(() => {
    const interval = setInterval(fetchStatus, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  return { status, isLoading, unauthenticated, error, refetch: fetchStatus };
}
