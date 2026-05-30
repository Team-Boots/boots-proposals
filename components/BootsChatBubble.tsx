// components/BootsChatBubble.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { X } from 'lucide-react';
import BootsChatPanel from './BootsChatPanel';
import { BootsAvatarMark } from './BootsLogo';
import { detectPageContext } from '@/lib/prompts/page-contexts';

// Pages where the bubble should NOT appear (public pages, auth pages)
const HIDDEN_PATHS = ['/', '/login', '/signup', '/pricing', '/terms', '/privacy'];

export default function BootsChatBubble() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const prevPathname = useRef(pathname);

  // Auto-open on /clients when no client is selected; close when one is selected
  useEffect(() => {
    if (pathname === '/clients') {
      setOpen(!searchParams.get('selected'));
    }
  }, [pathname, searchParams]);

  // Close panel when navigating away from /clients entirely
  useEffect(() => {
    if (prevPathname.current !== pathname) {
      if (pathname !== '/clients') {
        setOpen(false);
      }
      prevPathname.current = pathname;
    }
  }, [pathname]);

  // Hide on public/auth pages
  if (HIDDEN_PATHS.includes(pathname)) {
    return null;
  }

  // Don't render on pages that start with public share paths
  if (pathname.startsWith('/p/') || pathname.startsWith('/c/') || pathname.startsWith('/r/')) {
    return null;
  }

  // Trust Ladder Phase 5 — map the current pathname to a page context
  // so the chat panel can open with a contextual greeting and the
  // system prompt can bias toward page-relevant FAQ answers. Falls
  // back to null (default support behavior) on unmatched routes.
  const pageContext = detectPageContext(pathname);

  return (
    <>
      {/* Chat Panel Overlay */}
      {open && (
        <div className="fixed bottom-20 right-4 z-50 w-[400px] h-[560px] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden">
          <BootsChatPanel
            mode="support"
            documentType={null}
            pageContext={pageContext}
            onClose={() => setOpen(false)}
          />
        </div>
      )}

      {/* Floating Bubble */}
      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-4 right-4 z-50 w-14 h-14 rounded-full shadow-lg border-2 border-[var(--gold)] overflow-hidden hover:scale-110 transition-transform bg-white"
        title={open ? 'Close Boots' : 'Chat with Boots'}
      >
        {open ? (
          <div className="w-full h-full flex items-center justify-center bg-gray-100">
            <X size={20} className="text-gray-600" />
          </div>
        ) : (
          <BootsAvatarMark size={56} />
        )}
      </button>
    </>
  );
}
