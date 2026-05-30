'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { User, CreditCard, Palette, Brain, Users, Plug, Wallet, ArrowLeft } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';

const NAV_ITEMS = [
  { href: '/settings', label: 'General', icon: User },
  { href: '/settings/branding', label: 'Branding', icon: Palette },
  { href: '/settings/payments', label: 'Pricing & Payments', icon: Wallet },
  { href: '/settings/billing', label: 'Billing', icon: CreditCard },
  { href: '/settings/brain', label: 'Brain', icon: Brain },
  { href: '/settings/integrations', label: 'Integrations', icon: Plug },
  { href: '/settings/team', label: 'Team', icon: Users },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader />

      <main className="max-w-5xl mx-auto px-8 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link
            href="/dashboard"
            className="text-gray-400 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft size={18} />
          </Link>
          <h1 className="text-xl font-bold text-gray-900">Settings</h1>
        </div>

        <div className="flex gap-8">
          {/* Sidebar */}
          <nav className="w-48 shrink-0 space-y-1">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const isActive = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                    isActive
                      ? 'bg-[var(--gold)]/10 text-[var(--gold)]'
                      : 'text-gray-700 hover:text-gray-900 hover:bg-gray-100'
                  }`}
                >
                  <Icon size={15} />
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Content */}
          <div className="flex-1 min-w-0">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
