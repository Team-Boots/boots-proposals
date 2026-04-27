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
const REFRESH_EVENT = 'trust-ladder:refresh';

// Dispatch after any mutation that could complete a checklist item (client
// added/imported, service edited, brand saved, etc.) so the hook refetches
// without waiting for the 60s poll or a pathname change.
export function notifyTrustLadderChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(REFRESH_EVENT));
}

// Skip the /api/trust-ladder/status fetch when no Supabase session cookie is
// present. The checklist is mounted in the root layout so it runs on public
// marketing pages too — without this gate every unauthenticated visit fires a
// guaranteed-401 that clutters Vercel logs. @supabase/ssr stores the session
// as cookies named `sb-<project-ref>-auth-token`.
function hasSupabaseSessionCookie(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie
    .split(';')
    .some((c) => {
      const trimmed = c.trim();
      return trimmed.startsWith('sb-') && trimmed.includes('-auth-token');
    });
}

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
    if (!hasSupabaseSessionCookie()) {
      setUnauthenticated(true);
      setStatus(null);
      setError(null);
      setIsLoading(false);
      return;
    }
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
    if (unauthenticated) return;
    void fetchStatus();
  }, [fetchStatus, pathname, unauthenticated]);

  // Poll every 60s — latch off once the API has confirmed 401 so we don't
  // spam /api/trust-ladder/status from pages where a stale sb- auth cookie
  // exists but the session is invalid.
  useEffect(() => {
    if (unauthenticated) return;
    const interval = setInterval(() => { void fetchStatus(); }, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchStatus, unauthenticated]);

  // Refetch immediately when any mutation fires notifyTrustLadderChanged()
  useEffect(() => {
    const handler = () => {
      void fetchStatus();
    };
    window.addEventListener(REFRESH_EVENT, handler);
    return () => window.removeEventListener(REFRESH_EVENT, handler);
  }, [fetchStatus]);

  return {
    status,
    isLoading,
    unauthenticated,
    error,
    refetch: () => { void fetchStatus(); },
  };
}
