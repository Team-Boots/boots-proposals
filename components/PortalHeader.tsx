'use client';

import { useState, useEffect, useCallback, memo } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut, Settings, CreditCard, ChevronDown, BarChart3, Shield, SlidersHorizontal, Brain } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase';
import { BRAND } from '@/config/brand';
import { PLATFORM_ADMIN_ORG_ID } from '@/lib/constants';
import BootsLogo from '@/components/BootsLogo';

type ActiveTab = 'dashboard' | 'brain' | 'proposals' | 'clients' | 'services' | 'contracts' | 'reports' | 'templates';

interface Props {
  activeTab?: ActiveTab;
  userName?: string;
  userEmail?: string;
  plan?: string;
  // Optional: when provided, shows a Brain readiness badge on the Brain nav button.
  // Server-rendered pages should pass this from a parallel fetch; client pages may omit.
  brainPct?: number;
}

interface ProfileState {
  userName: string | undefined;
  userEmail: string | undefined;
  plan: string | undefined;
  orgId: string | null;
}

interface DropdownProps {
  dropdownOpen: boolean;
  onToggle: () => void;
  userName: string | undefined;
  initials: string;
  plan: string | undefined;
  planLabel: string;
  isAdmin: boolean;
  onNavigate: (path: string) => void;
  onLogout: () => void;
}

const UserDropdown = memo(function UserDropdown({
  dropdownOpen,
  onToggle,
  userName,
  initials,
  plan,
  planLabel,
  isAdmin,
  onNavigate,
  onLogout,
}: DropdownProps) {
  return (
    <div className="flex items-center gap-3">
      {plan !== undefined ? (
        <span
          className="text-xs font-medium text-white/60 bg-white/10 px-2 py-1 rounded"
          data-testid="plan-badge"
        >
          {planLabel}
        </span>
      ) : (
        <span className="inline-block w-16 h-5 bg-white/10 rounded animate-pulse" data-testid="plan-badge" />
      )}

      <div className="relative">
        <button
          onClick={onToggle}
          className="flex items-center gap-2 p-1.5 text-white/70 hover:text-white transition-colors rounded-lg hover:bg-white/10"
          data-testid="user-menu-btn"
        >
          <div
            className="w-7 h-7 rounded-full bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center text-xs font-bold"
            data-testid="user-avatar"
          >
            {initials}
          </div>
          {userName ? (
            <span className="text-sm text-white/70 hidden sm:inline" data-testid="user-name">
              {userName}
            </span>
          ) : (
            <span className="inline-block w-24 h-4 bg-white/10 rounded animate-pulse hidden sm:inline" data-testid="user-name" />
          )}
          <ChevronDown size={14} />
        </button>

        {dropdownOpen && (
          <div
            className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50"
            data-testid="user-dropdown"
          >
            <button
              onClick={() => onNavigate('/settings')}
              className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              data-testid="settings-link"
            >
              <Settings size={14} />
              Settings
            </button>
            <button
              onClick={() => onNavigate('/settings/billing')}
              className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              data-testid="billing-link"
            >
              <CreditCard size={14} />
              Billing
            </button>
            <button
              onClick={() => onNavigate('/analytics')}
              className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              data-testid="analytics-link"
            >
              <BarChart3 size={14} />
              Analytics
            </button>
            {isAdmin && (
              <>
                <button
                  onClick={() => onNavigate('/admin/ai-usage')}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  data-testid="admin-link"
                >
                  <Shield size={14} />
                  Admin Dashboard
                </button>
                <button
                  onClick={() => onNavigate('/admin/pilot')}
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
              onClick={onLogout}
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
  );
});

export default function PortalHeader({ activeTab, userName: propName, userEmail: propEmail, plan: propPlan, brainPct }: Props) {
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [profile, setProfile] = useState<ProfileState>({
    userName: propName,
    userEmail: propEmail,
    plan: propPlan,
    orgId: null,
  });

  useEffect(() => {
    if (propName && propPlan) return;
    const supabase = createBrowserClient();
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const updates: Partial<ProfileState> = {};
      if (!propEmail) updates.userEmail = user.email || '';

      const { data: fetchedProfile } = await supabase
        .from('profiles')
        .select('active_org_id, full_name')
        .eq('id', user.id)
        .single();

      if (!propName) updates.userName = user.user_metadata?.full_name || fetchedProfile?.full_name || '';
      if (fetchedProfile?.active_org_id) updates.orgId = fetchedProfile.active_org_id;

      if (!propPlan && fetchedProfile?.active_org_id) {
        const { data: org } = await supabase
          .from('organizations')
          .select('plan')
          .eq('id', fetchedProfile.active_org_id)
          .single();
        if (org) updates.plan = org.plan;
      }

      setProfile(prev => ({ ...prev, ...updates }));
    })();
  }, [propName, propEmail, propPlan]);

  const handleLogout = useCallback(async () => {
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
  }, []);

  const tabClass = useCallback((tab: ActiveTab): string =>
    `px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors ${
      activeTab === tab
        ? 'bg-[var(--gold)] text-[var(--navy)]'
        : 'text-white/50 hover:text-white hover:bg-white/10'
    }`, [activeTab]);

  const goToDashboard = useCallback(() => router.push('/dashboard'), [router]);
  const goToBrain = useCallback(() => router.push('/brain'), [router]);
  const goToServices = useCallback(() => router.push('/services'), [router]);
  const goToClients = useCallback(() => router.push('/clients'), [router]);
  const goToTemplates = useCallback(() => router.push('/templates'), [router]);
  const goToProposals = useCallback(() => router.push('/proposals'), [router]);
  const goToReports = useCallback(() => router.push('/reports'), [router]);

  const handleToggleDropdown = useCallback(() => setDropdownOpen(prev => !prev), []);

  const handleNavigate = useCallback((path: string) => {
    setDropdownOpen(false);
    router.push(path);
  }, [router]);

  const isAdmin = profile.orgId === PLATFORM_ADMIN_ORG_ID;

  const planLabel = profile.plan
    ? profile.plan.charAt(0).toUpperCase() + profile.plan.slice(1)
    : 'Free';

  const initials = profile.userName
    ? profile.userName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : profile.userEmail
      ? profile.userEmail[0].toUpperCase()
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
            <button onClick={goToDashboard} className={tabClass('dashboard')}>
              Home
            </button>
            <button
              onClick={goToBrain}
              className={tabClass('brain')}
              data-testid="nav-brain"
            >
              <span className="inline-flex items-center gap-1.5">
                <Brain size={14} />
                Brain
                {typeof brainPct === 'number' && (
                  <span
                    className={`ml-1 px-1.5 py-0.5 text-[10px] font-bold rounded ${
                      activeTab === 'brain'
                        ? 'bg-[var(--navy)]/15 text-[var(--navy)]'
                        : 'bg-[var(--gold)]/20 text-[var(--gold)]'
                    }`}
                    data-testid="nav-brain-badge"
                  >
                    {brainPct}%
                  </span>
                )}
              </span>
            </button>
            <button onClick={goToServices} className={tabClass('services')}>
              Services
            </button>
            <button onClick={goToClients} className={tabClass('clients')}>
              Clients
            </button>
            <button onClick={goToTemplates} className={tabClass('templates')}>
              Templates
            </button>
            <button onClick={goToProposals} className={tabClass('proposals')}>
              Proposals
            </button>
            {/* Contracts hidden from nav until wizard + proposal→contract conversion are fixed.
                Routes still live at /contracts/*. Re-enable by uncommenting. */}
            {/* <button onClick={() => router.push('/contracts')} className={tabClass('contracts')}>
              Contracts
            </button> */}
            {profile.plan === 'enterprise' && (
              <button onClick={goToReports} className={tabClass('reports')}>
                Reports
              </button>
            )}
          </div>
        </div>
        <UserDropdown
          dropdownOpen={dropdownOpen}
          onToggle={handleToggleDropdown}
          userName={profile.userName}
          initials={initials}
          plan={profile.plan}
          planLabel={planLabel}
          isAdmin={isAdmin}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
        />
      </div>
    </header>
  );
}
