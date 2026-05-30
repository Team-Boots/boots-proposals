'use client';

import Image from 'next/image';
import { Download } from 'lucide-react';
import { BRAND } from '@/config/brand';
import type { OrgBranding } from '@/lib/types';

export interface BuyerHeaderProps {
  projectName: string;
  orgName: string;
  orgBranding?: OrgBranding;
}

export default function BuyerHeader({ projectName, orgName, orgBranding }: BuyerHeaderProps) {
  const logoUrl = orgBranding?.logoUrl || BRAND.logoUrl;
  const sellerName = orgBranding?.companyName || orgName;

  function handlePrint() {
    document.title = `${projectName} - ${BRAND.meta.proposalSuffix}`;
    window.print();
  }

  return (
    <header
      className="sticky top-0 z-40 bg-white print:hidden"
      style={{ borderBottom: '1px solid var(--border-default)' }}
    >
      <div className="mx-auto max-w-[960px] px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Image
            src={logoUrl}
            alt={sellerName}
            width={32}
            height={32}
            className="rounded-md object-cover flex-none"
            unoptimized
          />
          <div className="text-[12px] truncate" style={{ color: 'var(--fg-muted)' }}>
            Proposal from{' '}
            <span className="font-bold" style={{ color: 'var(--navy)' }}>
              {sellerName}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={handlePrint}
          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold rounded-md transition-colors"
          style={{ color: 'var(--navy)', background: 'var(--gray-100)' }}
        >
          <Download size={13} strokeWidth={2.5} />
          Save PDF
        </button>
      </div>
    </header>
  );
}
