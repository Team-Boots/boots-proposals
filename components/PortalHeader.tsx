'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, LogOut, Settings, CreditCard, ChevronDown, BarChart3, Shield, SlidersHorizontal } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase';
import { BRAND } from '@/config/brand';
import { PLATFORM_ADMIN_ORG_ID } from '@/lib/constants';
import BootsLogo from '@/components/BootsLogo';

type ActiveTab = 'dashboard' | 'proposals' | 'clients' | 'services' | 'contracts' | 'reports' | 'templates';

interface Props {
  activeTab?: ActiveTab;
  userName?: string;
  userEmail?: string;
  plan?: string;
}

export default function PortalHeader({ activeTab, userName: propName, userEmail: propEmail, plan: propPlan }: Props) {
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [userName, setUserName] = useState(propName);
  const [userEmail, setUserEmail] = useState(propEmail);
  const [plan, setPlan] = useState(propPlan);
  const [orgId, setOrgId] = useState<string | null>(null);

  useEffect(() => {
    if (propName && propPlan) return; // Skip fetch if props provided
    const supabase = createBrowserClient();
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      if (!propEmail) setUserEmail(user.email || '');
      const { data: profile } = await supabase
        .from('profiles')
        .select('active_org_id, full_name')
        .eq('id', user.id)
        .single();
      if (!propName) setUserName(user.user_metadata?.full_name || profile?.full_name || '');
      if (profile?.active_org_id) setOrgId(profile.active_org_id);
      if (!propPlan) {
        if (profile?.active_org_id) {
          const { data: org } = await supabase
            .from('organizations')
            .select('plan')
            .eq('id', profile.active_org_id)
            .single();
          if (org) setPlan(org.plan);
        }
      }
    })();
  }, [propName, propEmail, propPlan]);

  async function handleLogout() {
    // Clear client-side Supabase session (localStorage tokens + cookies)
    try {
      const supabase = createBrowserClient();
      await supabase.auth.signOut();
    } catch { /* still redirect */ }

    // Also clear via server API for belt-and-suspenders
    try {
      await fetch('/api/auth', { method: 'DELETE' });
    } catch { /* still redirect */ }

    document.cookie = 'x-onboarding-complete=; path=/; max-age=0';
    try { localStorage.removeItem('boots_presignup_profile'); } catch { /* ignore */ }
    window.location.href = '/login';
  }

  const tabClass = (tab: ActiveTab) =>
    `px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors ${
      activeTab === tab
        ? 'bg-[var(--gold)] text-[var(--navy)]'
        : 'text-white/50 hover:text-white hover:bg-white/10'
    }`;

  const isAdmin = orgId === PLATFORM_ADMIN_ORG_ID;

  const planLabel = plan
    ? plan.charAt(0).toUpperCase() + plan.slice(1)
    : 'Free';

  const initials = userName
    ? userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : userEmail
      ? userEmail[0].toUpperCase()
      : 'U';

  return (
    <header className="bg-[var(--navy)] border-b border-white/10 px-8 py-4">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <BootsLogo size="md" variant="light" />
            <span className="text-sm font-bold text-[var(--gold)] tracking-[2px] uppercase">
              {BRAND.portalName}
            </span>
          </div>
          <div className="flex items-center gap-1 ml-4">
            <button onClick={() => router.push('/dashboard')} className={tabClass('dashboard')}>
              Home
            </button>
            <button onClick={() => router.push('/services')} className={tabClass('services')}>
              Services
            </button>
            <button onClick={() => router.push('/clients')} className={tabClass('clients')}>
              Clients
            </button>
            <button onClick={() => router.push('/templates')} className={tabClass('templates')}>
              Template Library
            </button>
            <button onClick={() => router.push('/proposals')} className={tabClass('proposals')}>
              Proposals
            </button>
            <button onClick={() => router.push('/contracts')} className={tabClass('contracts')}>
              Contracts
            </button>
            {plan === 'enterprise' && (
              <button onClick={() => router.push('/reports')} className={tabClass('reports')}>
                Reports
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (window.location.pathname === '/proposals/new') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              } else {
                router.push('/proposals/new');
              }
            }}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
          >
            <Plus size={16} />
            New Proposal
          </button>

          {/* Plan badge */}
          <span
            className="text-xs font-medium text-white/60 bg-white/10 px-2 py-1 rounded"
            data-testid="plan-badge"
          >
            {planLabel}
          </span>

          {/* User dropdown */}
          <div className="relative">
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-2 p-1.5 text-white/70 hover:text-white transition-colors rounded-lg hover:bg-white/10"
              data-testid="user-menu-btn"
            >
              <div
                className="w-7 h-7 rounded-full bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center text-xs font-bold"
                data-testid="user-avatar"
              >
                {initials}
              </div>
              {userName && (
                <span className="text-sm text-white/70 hidden sm:inline" data-testid="user-name">
                  {userName}
                </span>
              )}
              <ChevronDown size={14} />
            </button>

            {dropdownOpen && (
              <div
                className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50"
                data-testid="user-dropdown"
              >
                <button
                  onClick={() => { setDropdownOpen(false); router.push('/settings'); }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  data-testid="settings-link"
                >
                  <Settings size={14} />
                  Settings
                </button>
                <button
                  onClick={() => { setDropdownOpen(false); router.push('/settings/billing'); }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  data-testid="billing-link"
                >
                  <CreditCard size={14} />
                  Billing
                </button>
                <button
                  onClick={() => { setDropdownOpen(false); router.push('/analytics'); }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  data-testid="analytics-link"
                >
                  <BarChart3 size={14} />
                  Analytics
                </button>
                {isAdmin && (
                  <>
                    <button
                      onClick={() => { setDropdownOpen(false); router.push('/admin/ai-usage'); }}
                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                      data-testid="admin-link"
                    >
                      <Shield size={14} />
                      Admin Dashboard
                    </button>
                    <button
                      onClick={() => { setDropdownOpen(false); router.push('/admin/pilot'); }}
                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                      data-testid="pilot-control-link"
                    >
                      <SlidersHorizontal size={14} />
                      Pilot Control
                    </button>
                  </>
                )}
                <hr className="my-1 border-gray-100" />
                <button
                  onClick={() => { setDropdownOpen(false); handleLogout(); }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                  data-testid="logout-link"
                >
                  <LogOut size={14} />
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
