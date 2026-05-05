'use client';

import { useEffect, useRef } from 'react';

export interface SampleBundleFile {
  name: string;
  kind: string;
  url: string;
  mimeType: string;
}

export interface SampleBundle {
  id: string;
  title: string;
  sub: string;
  files: SampleBundleFile[];
}

// Sample bundles preload demo files into the dropzone so the rest of the
// flow can run without typing. The files at /upload-samples/* are TXT-only
// in PR 1 (extraction is mocked); PR 2 will swap in real PDFs/DOCX before
// extract_deal_brief is wired to a real parser.
export const SAMPLE_BUNDLES: SampleBundle[] = [
  {
    id: 'acme-dental',
    title: 'Acme Dental — discovery call',
    sub: 'Transcript (38 min) + RFP brief (3 pages)',
    files: [
      {
        name: 'acme-dental-discovery.txt',
        kind: 'TXT',
        url: '/upload-samples/acme-dental/acme-dental-discovery.txt',
        mimeType: 'text/plain',
      },
      {
        name: 'acme-dental-rfp-v2.txt',
        kind: 'TXT',
        url: '/upload-samples/acme-dental/acme-dental-rfp-v2.txt',
        mimeType: 'text/plain',
      },
    ],
  },
  {
    id: 'eola-tap',
    title: 'Eola Tap House — meeting notes',
    sub: 'Notes from 2nd call + last-year SOW',
    files: [
      {
        name: 'eola-tap-call-notes.txt',
        kind: 'TXT',
        url: '/upload-samples/eola-tap/eola-tap-call-notes.txt',
        mimeType: 'text/plain',
      },
      {
        name: 'eola-tap-sow-2025.txt',
        kind: 'TXT',
        url: '/upload-samples/eola-tap/eola-tap-sow-2025.txt',
        mimeType: 'text/plain',
      },
    ],
  },
  {
    id: 'glow-med-spa',
    title: 'Glow Med Spa — RFP',
    sub: 'Inbound RFP, 6 pages',
    files: [
      {
        name: 'glow-med-spa-rfp.txt',
        kind: 'TXT',
        url: '/upload-samples/glow-med-spa/glow-med-spa-rfp.txt',
        mimeType: 'text/plain',
      },
    ],
  },
];

interface SampleFilesModalProps {
  open: boolean;
  onClose: () => void;
  onPick: (bundle: SampleBundle) => void;
}

export function SampleFilesModal({ open, onClose, onPick }: SampleFilesModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-[rgba(21,33,52,0.45)] p-5 animate-fade-in-up"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sample-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          id="sample-modal-title"
          className="mb-1 text-lg font-extrabold tracking-tight text-[var(--navy)]"
        >
          Use sample files
        </h3>
        <p className="mb-4 text-[13px] text-[var(--gray-500)]">
          Pick a bundle and I&apos;ll preload it so you can see the flow end-to-end.
        </p>
        <div className="mb-4 flex flex-col gap-2">
          {SAMPLE_BUNDLES.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onPick(b)}
              className="flex items-start gap-3 rounded-[10px] border border-[var(--gray-200)] bg-white p-3 text-left transition-all hover:border-[var(--gold)] hover:bg-[rgba(247,184,68,0.03)]"
            >
              <div className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-[rgba(247,184,68,0.1)] text-[10px] font-extrabold tracking-wider text-[var(--gold-dark)]">
                {b.files[0].kind}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold text-[var(--navy)]">{b.title}</div>
                <div className="text-[11px] text-[var(--gray-500)]">{b.sub}</div>
              </div>
            </button>
          ))}
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="rounded-[10px] border border-[var(--gray-200)] bg-white px-5 py-2.5 text-sm font-bold text-[var(--navy)] transition-colors hover:border-[var(--gold)] hover:text-[var(--gold-dark)]"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
