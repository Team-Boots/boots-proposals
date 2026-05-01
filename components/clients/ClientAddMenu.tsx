'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { UserPlus, Pencil, Sparkles } from 'lucide-react';

interface Props {
  newClientHref: string;
}

export default function ClientAddMenu({ newClientHref }: Props) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-1 px-3 py-1.5 bg-[var(--gold)] text-[var(--navy)] font-bold text-xs rounded-md hover:bg-[var(--gold-dark)]"
        data-testid="client-add-menu-trigger"
      >
        <UserPlus size={14} /> Add
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-64 bg-white border border-gray-200 rounded-lg shadow-lg z-20 overflow-hidden"
          data-testid="client-add-menu"
        >
          <Link
            href={newClientHref}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex items-start gap-3 px-3 py-2.5 hover:bg-gray-50 border-b border-gray-100"
            data-testid="client-add-manual"
          >
            <Pencil size={14} className="text-gray-500 mt-0.5 flex-shrink-0" />
            <div>
              <div className="text-[13px] font-semibold text-gray-900">Create manually</div>
              <div className="text-[11px] text-gray-600 leading-snug">
                Type the name, contact, and notes yourself.
              </div>
            </div>
          </Link>
          <button
            type="button"
            role="menuitem"
            disabled
            aria-disabled="true"
            title="Available once Spine-2 wires research runs to clients"
            className="w-full flex items-start gap-3 px-3 py-2.5 text-left opacity-60 cursor-not-allowed"
            data-testid="client-add-with-boots"
          >
            <Sparkles size={14} className="text-[var(--gold-dark)] mt-0.5 flex-shrink-0" />
            <div>
              <div className="text-[13px] font-semibold text-gray-900 flex items-center gap-1.5">
                Create with Boots
                <span className="text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded">
                  Coming soon
                </span>
              </div>
              <div className="text-[11px] text-gray-600 leading-snug">
                Boots researches the prospect from a website or name and builds the intel automatically.
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
