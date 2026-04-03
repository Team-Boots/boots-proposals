// components/BootsChatBubble.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import BootsChatPanel from './BootsChatPanel';
import { BootsAvatarMark } from './BootsLogo';

// Pages where the bubble should NOT appear (public pages, auth pages)
const HIDDEN_PATHS = ['/', '/login', '/signup', '/pricing', '/terms', '/privacy'];
// Pages where chat is embedded inline instead (handled by the editor itself)
const INLINE_PATHS = ['/proposals/new', '/contracts/new'];

function detectMode(pathname: string): { mode: 'builder' | 'support'; documentType: 'proposal' | 'contract' | null } {
  if (pathname.startsWith('/proposals/') && pathname !== '/proposals/new') {
    return { mode: 'support', documentType: null };
  }
  if (pathname.startsWith('/contracts/') && pathname !== '/contracts/new') {
    return { mode: 'support', documentType: null };
  }
  return { mode: 'support', documentType: null };
}

export default function BootsChatBubble() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const prevPathname = useRef(pathname);

  // Close panel only when the user navigates to a different page
  useEffect(() => {
    if (prevPathname.current !== pathname) {
      setOpen(false);
      prevPathname.current = pathname;
    }
  }, [pathname]);

  // Hide on public/auth pages and pages with inline chat
  if (HIDDEN_PATHS.includes(pathname) || INLINE_PATHS.includes(pathname)) {
    return null;
  }

  // Don't render on pages that start with public share paths
  if (pathname.startsWith('/p/') || pathname.startsWith('/c/') || pathname.startsWith('/r/')) {
    return null;
  }

  const { mode, documentType } = detectMode(pathname);

  return (
    <>
      {/* Chat Panel Overlay */}
      {open && (
        <div className="fixed bottom-20 right-4 z-50 w-[400px] h-[560px] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#F7B844] bg-[#F7B844]">
            <span className="text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Boots Support</span>
          </div>
          <BootsChatPanel
            mode={mode}
            documentType={documentType}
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
