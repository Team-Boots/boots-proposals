'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type AutoSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface UseAutoSaveOptions<T = unknown> {
  /** The record ID (proposal or contract). Auto-save only activates when this is set. */
  id: string | null;
  /** The data to auto-save (will be deep-compared to skip no-op saves). */
  data: T;
  /** API endpoint pattern, e.g. '/api/proposals' or '/api/contracts'. The id is appended. */
  endpoint: string;
  /** Debounce delay in ms (default 5000). */
  delay?: number;
  /** Whether to create version snapshots (only for proposals). */
  createVersions?: boolean;
  /** Optional callback after successful save. */
  onSaved?: () => void;
}

interface UseAutoSaveReturn {
  status: AutoSaveStatus;
  lastSavedAt: Date | null;
  /** Force an immediate save (bypasses debounce). */
  saveNow: () => Promise<void>;
}

/**
 * Debounced auto-save hook for proposals and contracts.
 * Saves after `delay` ms of inactivity. Skips save if data hasn't changed.
 */
export function useAutoSave<T = unknown>({
  id,
  data,
  endpoint,
  delay = 5000,
  createVersions = false,
  onSaved,
}: UseAutoSaveOptions<T>): UseAutoSaveReturn {
  const [status, setStatus] = useState<AutoSaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  // Track last saved snapshot to avoid no-op saves
  const lastSavedSnapshot = useRef<string>('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dataRef = useRef(data);
  const idRef = useRef(id);

  // Keep refs in sync
  useEffect(() => {
    dataRef.current = data;
    idRef.current = id;
  }, [data, id]);

  const performSave = useCallback(async () => {
    const currentId = idRef.current;
    const currentData = dataRef.current;

    if (!currentId) return;

    const snapshot = JSON.stringify(currentData);
    if (snapshot === lastSavedSnapshot.current) return; // No changes

    setStatus('saving');
    try {
      const res = await fetch(`${endpoint}/${currentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: snapshot,
      });

      if (!res.ok) {
        setStatus('error');
        return;
      }

      lastSavedSnapshot.current = snapshot;
      setLastSavedAt(new Date());
      setStatus('saved');

      // Create version snapshot if enabled (proposals only)
      if (createVersions) {
        fetch(`${endpoint}/${currentId}/versions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ save_type: 'auto' }),
        }).catch(() => {}); // Fire-and-forget
      }

      onSaved?.();
    } catch {
      setStatus('error');
    }
  }, [endpoint, createVersions, onSaved]);

  // Debounced save on data change
  useEffect(() => {
    if (!id) return;

    const snapshot = JSON.stringify(data);
    if (snapshot === lastSavedSnapshot.current) return;

    // Data changed -- mark as unsaved and start debounce
    setTimeout(() => setStatus('idle'), 0);

    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void performSave();
    }, delay);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [id, data, delay, performSave]);

  // Initialize snapshot when id first becomes available (to prevent saving unchanged data)
  useEffect(() => {
    if (id && !lastSavedSnapshot.current) {
      lastSavedSnapshot.current = JSON.stringify(data);
    }
  }, [id, data]);

  const saveNow = useCallback(async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    await performSave();
  }, [performSave]);

  return { status, lastSavedAt, saveNow };
}
