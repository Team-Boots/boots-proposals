'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Brain } from 'lucide-react';

// Mirrors proxy.ts:6-21 / proxy.ts:24-38. Kept inline rather than importing
// from proxy.ts (protected file) — if proxy adds a new public path, update here too.
const PUBLIC_PATHS = new Set<string>([
  '/',
  '/products',
  '/solutions',
  '/trust',
  '/pricing',
  '/signup',
  '/verify-email',
  '/login',
  '/forgot-password',
  '/reset-password',
  '/privacy',
  '/terms',
  '/sitemap.xml',
  '/robots.txt',
]);

const PUBLIC_PREFIXES = [
  '/p/',
  '/c/',
  '/r/',
  '/blog',
  '/docs',
  '/auth/',
  '/api/auth/',
  '/api/health',
  '/api/track',
  '/api/webhooks/',
  '/api/public/',
  '/_next/',
  '/favicon',
];

function isPublicPath(pathname: string | null): boolean {
  if (!pathname) return true;
  if (PUBLIC_PATHS.has(pathname)) return true;
  return PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

type ReadinessResponse = {
  pct: number;
  breakdown: Record<string, boolean>;
};

export default function FloatingReadinessWidget() {
  const pathname = usePathname();
  const [pct, setPct] = useState<number | null>(null);

  const hidden = isPublicPath(pathname);

  useEffect(() => {
    if (hidden) return;

    let cancelled = false;
    fetch('/api/brain/readiness', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ReadinessResponse | null) => {
        if (!cancelled && data && typeof data.pct === 'number') {
          setPct(data.pct);
        }
      })
      .catch(() => {
        // Decorative widget — silent on error
      });

    return () => {
      cancelled = true;
    };
  }, [hidden, pathname]);

  if (hidden || pct === null) return null;

  return (
    <Link
      href="/brain"
      aria-label={`Brain readiness ${pct}%`}
      className="fixed bottom-24 left-6 z-40 flex items-center gap-2 px-4 py-2.5 rounded-full shadow-lg transition-transform hover:scale-105"
      style={{
        backgroundColor: '#0D1521',
        border: '1px solid #F7B844',
        color: '#F7B844',
      }}
    >
      <Brain size={18} />
      <span className="text-sm font-semibold">Brain {pct}%</span>
    </Link>
  );
}
