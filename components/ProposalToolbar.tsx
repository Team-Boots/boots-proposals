'use client';

import { Download } from 'lucide-react';
import { BRAND } from '@/config/brand';

export default function ProposalToolbar({ projectName }: { projectName: string }) {
  function handleExport() {
    document.title = `${projectName} - ${BRAND.meta.proposalSuffix}`;
    window.print();
  }

  return (
    <div className="proposal-toolbar fixed bottom-6 right-6 z-50 print:hidden">
      <button
        onClick={handleExport}
        className="flex items-center gap-2 px-5 py-3 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-full shadow-lg hover:bg-[var(--gold-dark)] transition-all hover:scale-105"
      >
        <Download size={16} strokeWidth={2.5} />
        Export PDF
      </button>
    </div>
  );
}
