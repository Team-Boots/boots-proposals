'use client';

import { useEffect, useRef, useCallback } from 'react';

interface Props {
  documentType: 'proposal' | 'contract' | 'report';
  documentId: string;
  slug: string;
}

function detectDeviceType(): string {
  if (typeof navigator === 'undefined') return '';
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk/i.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'mobile';
  return 'desktop';
}

export default function ViewTracker({ documentType, documentId, slug }: Props) {
  const viewIdRef = useRef<string | null>(null);
  const sectionsRef = useRef<Set<string>>(new Set());
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!startTimeRef.current) startTimeRef.current = Date.now();
  }, []);

  const sendHeartbeat = useCallback(async (final = false) => {
    if (!viewIdRef.current) return;
    if (!startTimeRef.current) return;
    const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
    try {
      await fetch(`/api/track/${viewIdRef.current}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          duration_seconds: elapsed,
          sections_viewed: Array.from(sectionsRef.current),
        }),
        // Use keepalive for final beacon on unload
        ...(final ? { keepalive: true } : {}),
      });
    } catch {
      // Silently fail — analytics should never break the page
    }
  }, []);

  useEffect(() => {
    // Create the initial page view
    async function createView() {
      try {
        const res = await fetch('/api/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            document_type: documentType,
            document_id: documentId,
            slug,
            device_type: detectDeviceType(),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          viewIdRef.current = data.id || null;
        }
      } catch {
        // Silent fail
      }
    }
    createView();

    // 30-second heartbeat
    const heartbeatInterval = setInterval(() => {
      sendHeartbeat();
    }, 30000);

    // Track section visibility via IntersectionObserver
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const sectionName = entry.target.getAttribute('data-section');
            if (sectionName) {
              sectionsRef.current.add(sectionName);
            }
          }
        });
      },
      { threshold: 0.3 },
    );

    // Observe sections after a short delay (let page render)
    const observeTimeout = setTimeout(() => {
      document.querySelectorAll('[data-section]').forEach((el) => {
        observer.observe(el);
      });
    }, 1000);

    // Final heartbeat on page unload
    function handleBeforeUnload() {
      sendHeartbeat(true);
    }
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(heartbeatInterval);
      clearTimeout(observeTimeout);
      observer.disconnect();
      window.removeEventListener('beforeunload', handleBeforeUnload);
      sendHeartbeat(true);
    };
  }, [documentType, documentId, slug, sendHeartbeat]);

  return null;
}
