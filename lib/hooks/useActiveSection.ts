'use client';

// Scroll-spy for the proposal detail TOC. Watches every element matching
// `[data-section="<key>"]` (ProposalRenderer emits these on each section) and
// returns the key of the section closest to the top of the viewport.
//
// The rootMargin '-20% 0px -60% 0px' carves out a horizontal band 20-40% from
// the top of the viewport. A section is "active" once its top edge crosses
// into that band, mirroring how docs sites (Vercel, Linear, Stripe) light up
// their sidebars — the section the reader is "currently on" rather than the
// last one they scrolled past.

import { useEffect, useMemo, useState } from 'react';

export function useActiveSection(keys: readonly string[]): string | null {
  const keysKey = useMemo(() => keys.join('|'), [keys]);
  const [active, setActive] = useState<string | null>(keys[0] ?? null);

  useEffect(() => {
    if (typeof window === 'undefined' || keys.length === 0) return;

    const visible = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const key = entry.target.getAttribute('data-section');
          if (!key) continue;
          if (entry.isIntersecting) {
            visible.set(key, entry.intersectionRatio);
          } else {
            visible.delete(key);
          }
        }

        let bestKey: string | null = null;
        let bestRatio = -1;
        for (const k of keys) {
          const r = visible.get(k);
          if (r !== undefined && r > bestRatio) {
            bestRatio = r;
            bestKey = k;
          }
        }
        if (bestKey !== null) setActive(bestKey);
      },
      {
        rootMargin: '-20% 0px -60% 0px',
        threshold: [0, 0.25, 0.5, 0.75, 1],
      },
    );

    const els: Element[] = [];
    for (const key of keys) {
      const el = document.querySelector(`[data-section="${CSS.escape(key)}"]`);
      if (el) {
        observer.observe(el);
        els.push(el);
      }
    }

    return () => {
      for (const el of els) observer.unobserve(el);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keysKey]);

  return active;
}
