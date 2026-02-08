'use client';

import { useRouter } from 'next/navigation';
import { Plus, LogOut } from 'lucide-react';
import { BRAND } from '@/config/brand';

type ActiveTab = 'proposals' | 'clients' | 'services' | 'contracts' | 'reports';

interface Props {
  activeTab: ActiveTab;
}

export default function PortalHeader({ activeTab }: Props) {
  const router = useRouter();

  async function handleLogout() {
    await fetch('/api/auth', { method: 'DELETE' });
    router.push('/login');
  }

  const tabClass = (tab: ActiveTab) =>
    `px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors ${
      activeTab === tab
        ? 'bg-[var(--gold)] text-[var(--navy)]'
        : 'text-white/50 hover:text-white hover:bg-white/10'
    }`;

  return (
    <header className="border-b border-white/10 px-8 py-4">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <img
              src={BRAND.logoUrl}
              alt={BRAND.companyShort}
              className="w-8 h-8 rounded-lg object-cover"
            />
            <span className="text-sm font-bold text-[var(--gold)] tracking-[2px] uppercase">
              {BRAND.portalName}
            </span>
          </div>
          <div className="flex items-center gap-1 ml-4">
            <button onClick={() => router.push('/clients')} className={tabClass('clients')}>
              Clients
            </button>
            <button onClick={() => router.push('/proposals')} className={tabClass('proposals')}>
              Proposals
            </button>
            <button onClick={() => router.push('/contracts')} className={tabClass('contracts')}>
              Contracts
            </button>
            <button onClick={() => router.push('/reports')} className={tabClass('reports')}>
              Reports
            </button>
            <button onClick={() => router.push('/services')} className={tabClass('services')}>
              Services
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/new')}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
          >
            <Plus size={16} />
            New Proposal
          </button>
          <button
            onClick={handleLogout}
            className="p-2 text-white/40 hover:text-white/80 transition-colors"
            title="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}
