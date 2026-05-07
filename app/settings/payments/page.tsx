'use client';

import { useEffect, useState } from 'react';
import {
  Save,
  Loader2,
  CreditCard,
  Building2,
  Smartphone,
  ArrowRightLeft,
  CalendarDays,
  CircleDollarSign,
  Lock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

type StripeAccountStatus = 'pending' | 'restricted' | 'enabled' | 'disabled';

interface StripeConnectState {
  stripe_account_id: string | null;
  stripe_account_status: StripeAccountStatus | null;
}

interface StripeKpis {
  connected: boolean;
  volumeMtdCents: number | null;
  pendingPayoutCents: number | null;
  stripeFeesMtdCents: number | null;
  currency: string | null;
}

type DepositPolicyType = 'percentage' | 'fixed' | 'milestone' | 'none';
type BalanceDueTrigger = 'project_launch' | 'on_signature' | 'milestone' | 'net_terms';
type TaxMode = 'stripe_tax' | 'manual' | 'none';
type PaymentMethodCode = 'card' | 'ach' | 'wallet' | 'wire' | 'pay_in_4';

interface PaymentSettings {
  deposit_policy_type: DepositPolicyType;
  deposit_default_percent: number | null;
  deposit_default_fixed_cents: number | null;
  balance_due_trigger: BalanceDueTrigger;
  accepted_payment_methods: PaymentMethodCode[];
  pass_surcharge_to_buyer: boolean;
  tax_mode: TaxMode;
}

const DEFAULT_SETTINGS: PaymentSettings = {
  deposit_policy_type: 'percentage',
  deposit_default_percent: 40,
  deposit_default_fixed_cents: null,
  balance_due_trigger: 'project_launch',
  accepted_payment_methods: ['card', 'ach', 'wallet'],
  pass_surcharge_to_buyer: false,
  tax_mode: 'stripe_tax',
};

interface PaymentMethodOption {
  code: PaymentMethodCode;
  label: string;
  subtext: string;
  Icon: typeof CreditCard;
}

const METHOD_OPTIONS: PaymentMethodOption[] = [
  { code: 'card', label: 'Credit & debit cards', subtext: 'Visa, Mastercard, Amex, Discover · 2.9% + 30¢', Icon: CreditCard },
  { code: 'ach', label: 'ACH direct debit (US)', subtext: '0.8% capped at $5 · 2-3 business days to clear', Icon: Building2 },
  { code: 'wallet', label: 'Apple Pay / Google Pay', subtext: 'Same fees as cards · faster checkout', Icon: Smartphone },
  { code: 'wire', label: 'Wire transfer', subtext: 'Manual reconciliation · for invoices over $10K', Icon: ArrowRightLeft },
  { code: 'pay_in_4', label: 'Pay in 4 (Afterpay)', subtext: '6% fee · only enable if asked', Icon: CalendarDays },
];

const BALANCE_DUE_LABELS: Record<BalanceDueTrigger, string> = {
  project_launch: 'On project launch',
  on_signature: 'In full at signature',
  milestone: 'Per milestone schedule',
  net_terms: 'Net terms (manual invoicing)',
};

const TAX_MODE_LABELS: Record<TaxMode, string> = {
  stripe_tax: 'Stripe Tax (auto-calculate per state)',
  manual: 'Manual rate per proposal',
  none: 'No tax line item',
};

const sectionClass = 'bg-white border border-gray-100 shadow-sm rounded-xl p-6';
const labelClass = 'block text-sm font-medium text-gray-900 mb-1.5';
const inputClass =
  'w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-600 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30 transition-colors';
const saveButtonClass =
  'flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50';

export default function PricingPaymentsPage() {
  const [settings, setSettings] = useState<PaymentSettings>(DEFAULT_SETTINGS);
  const [stripeConnect, setStripeConnect] = useState<StripeConnectState>({
    stripe_account_id: null,
    stripe_account_status: null,
  });
  const [kpis, setKpis] = useState<StripeKpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    fetchSettings();
    handleReturnFromStripe();
  }, []);

  useEffect(() => {
    if (stripeConnect.stripe_account_status === 'enabled') {
      fetchKpis();
    }
  }, [stripeConnect.stripe_account_status]);

  function handleReturnFromStripe() {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const stripeFlag = params.get('stripe');
    if (!stripeFlag) return;

    if (stripeFlag === 'connected') {
      toast.success('Stripe connected. Payouts and KPIs are live.');
    } else if (stripeFlag === 'incomplete') {
      toast('Onboarding saved. Finish remaining steps to start collecting payments.', { icon: '⏳' });
    } else if (stripeFlag === 'error') {
      const reason = params.get('reason') ?? 'unknown';
      toast.error(`Stripe Connect error (${reason}). Try again or contact support.`);
    }
    // Clear the query string so reloads don't re-toast.
    window.history.replaceState({}, '', window.location.pathname);
  }

  async function fetchSettings() {
    try {
      const res = await fetch('/api/org');
      if (!res.ok) {
        if (res.status === 401) toast.error('Session expired. Please refresh and log in again.');
        return;
      }
      const data: Partial<PaymentSettings> & Partial<StripeConnectState> = await res.json();
      setSettings({
        deposit_policy_type: (data.deposit_policy_type ?? DEFAULT_SETTINGS.deposit_policy_type) as DepositPolicyType,
        deposit_default_percent: data.deposit_default_percent ?? DEFAULT_SETTINGS.deposit_default_percent,
        deposit_default_fixed_cents: data.deposit_default_fixed_cents ?? DEFAULT_SETTINGS.deposit_default_fixed_cents,
        balance_due_trigger: (data.balance_due_trigger ?? DEFAULT_SETTINGS.balance_due_trigger) as BalanceDueTrigger,
        accepted_payment_methods: Array.isArray(data.accepted_payment_methods)
          ? (data.accepted_payment_methods as PaymentMethodCode[])
          : DEFAULT_SETTINGS.accepted_payment_methods,
        pass_surcharge_to_buyer: data.pass_surcharge_to_buyer ?? DEFAULT_SETTINGS.pass_surcharge_to_buyer,
        tax_mode: (data.tax_mode ?? DEFAULT_SETTINGS.tax_mode) as TaxMode,
      });
      setStripeConnect({
        stripe_account_id: data.stripe_account_id ?? null,
        stripe_account_status: (data.stripe_account_status ?? null) as StripeAccountStatus | null,
      });
    } finally {
      setLoading(false);
    }
  }

  async function fetchKpis() {
    try {
      const res = await fetch('/api/settings/stripe/kpis');
      if (!res.ok) return;
      const data: StripeKpis = await res.json();
      setKpis(data);
    } catch {
      // KPIs are non-critical; ignore fetch errors silently.
    }
  }

  async function handleConnect() {
    setConnecting(true);
    try {
      const res = await fetch('/api/settings/stripe/connect', { method: 'POST' });
      if (!res.ok) {
        const body: { error?: string } = await res.json().catch(() => ({}));
        toast.error(body.error || 'Could not start Stripe Connect.');
        return;
      }
      const { url } = (await res.json()) as { url: string };
      window.location.href = url;
    } catch {
      toast.error('Network error. Try again.');
    } finally {
      setConnecting(false);
    }
  }

  async function patchOrg(payload: Partial<PaymentSettings>, key: string, successMessage: string) {
    setSavingKey(key);
    try {
      const res = await fetch('/api/org', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body: { error?: string } = await res.json().catch(() => ({}));
        if (res.status === 401) {
          toast.error('Session expired. Please refresh and log in again.');
        } else if (res.status === 403) {
          toast.error('Only owners and admins can change payment settings.');
        } else {
          toast.error(body.error || 'Update failed');
        }
        return;
      }
      toast.success(successMessage);
    } finally {
      setSavingKey(null);
    }
  }

  function handleSaveDepositPolicy(e: React.FormEvent) {
    e.preventDefault();
    if (settings.deposit_policy_type === 'percentage') {
      if (
        settings.deposit_default_percent === null ||
        settings.deposit_default_percent < 0 ||
        settings.deposit_default_percent > 100
      ) {
        toast.error('Enter a default deposit percent between 0 and 100');
        return;
      }
    }
    if (settings.deposit_policy_type === 'fixed') {
      if (settings.deposit_default_fixed_cents === null || settings.deposit_default_fixed_cents < 0) {
        toast.error('Enter a deposit amount in dollars');
        return;
      }
    }
    patchOrg(
      {
        deposit_policy_type: settings.deposit_policy_type,
        deposit_default_percent:
          settings.deposit_policy_type === 'percentage' ? settings.deposit_default_percent : null,
        deposit_default_fixed_cents:
          settings.deposit_policy_type === 'fixed' ? settings.deposit_default_fixed_cents : null,
        balance_due_trigger: settings.balance_due_trigger,
      },
      'deposit_policy',
      'Deposit policy updated',
    );
  }

  function handleSaveAcceptedMethods(e: React.FormEvent) {
    e.preventDefault();
    if (settings.accepted_payment_methods.length === 0) {
      toast.error('Enable at least one payment method');
      return;
    }
    patchOrg(
      { accepted_payment_methods: settings.accepted_payment_methods },
      'accepted_methods',
      'Accepted payment methods updated',
    );
  }

  function handleSaveProcessingFees(e: React.FormEvent) {
    e.preventDefault();
    patchOrg(
      { pass_surcharge_to_buyer: settings.pass_surcharge_to_buyer },
      'processing_fees',
      'Processing fee policy updated',
    );
  }

  function handleSaveTaxMode(e: React.FormEvent) {
    e.preventDefault();
    patchOrg({ tax_mode: settings.tax_mode }, 'tax_mode', 'Tax mode updated');
  }

  function toggleMethod(code: PaymentMethodCode) {
    setSettings((s) => {
      const enabled = s.accepted_payment_methods.includes(code);
      return {
        ...s,
        accepted_payment_methods: enabled
          ? s.accepted_payment_methods.filter((c) => c !== code)
          : [...s.accepted_payment_methods, code],
      };
    });
  }

  if (loading) {
    return <div className="text-gray-700 text-center py-20">Loading...</div>;
  }

  const dollarAmount =
    settings.deposit_default_fixed_cents !== null
      ? (settings.deposit_default_fixed_cents / 100).toFixed(2)
      : '';

  return (
    <div className="space-y-8">
      <StripeConnectionCard
        connect={stripeConnect}
        kpis={kpis}
        connecting={connecting}
        onConnect={handleConnect}
      />


      {/* Deposit Policy */}
      <section className={sectionClass}>
        <div className="flex items-center gap-2 mb-1">
          <CircleDollarSign size={18} className="text-[var(--gold)]" />
          <h2 className="text-gray-900 font-bold text-lg">Deposit Policy</h2>
        </div>
        <p className="text-sm text-gray-700 mb-5">
          What buyers pay at signature. Applied to all new proposals — per-proposal override allowed in the editor.
        </p>

        <form onSubmit={handleSaveDepositPolicy} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                { value: 'percentage', label: 'Percentage of total', hint: 'e.g., 40% of contract value' },
                { value: 'fixed', label: 'Fixed amount', hint: 'e.g., $1,000 flat' },
                { value: 'milestone', label: 'Milestone-based', hint: 'Multiple payments at gates' },
                { value: 'none', label: 'No deposit', hint: 'Net terms only' },
              ] as { value: DepositPolicyType; label: string; hint: string }[]
            ).map((opt) => {
              const active = settings.deposit_policy_type === opt.value;
              return (
                <label
                  key={opt.value}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--gold)] bg-[var(--gold)]/5'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="deposit_policy_type"
                    value={opt.value}
                    checked={active}
                    onChange={() => setSettings((s) => ({ ...s, deposit_policy_type: opt.value }))}
                    className="mt-0.5 accent-[var(--gold)]"
                  />
                  <div>
                    <div className="text-sm font-semibold text-gray-900">{opt.label}</div>
                    <div className="text-xs text-gray-700 mt-0.5">{opt.hint}</div>
                  </div>
                </label>
              );
            })}
          </div>

          {settings.deposit_policy_type === 'percentage' && (
            <div>
              <label className={labelClass}>Default deposit %</label>
              <div className="relative max-w-[160px]">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={settings.deposit_default_percent ?? ''}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      deposit_default_percent: e.target.value === '' ? null : Number(e.target.value),
                    }))
                  }
                  className={inputClass}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-600">%</span>
              </div>
            </div>
          )}

          {settings.deposit_policy_type === 'fixed' && (
            <div>
              <label className={labelClass}>Default deposit amount</label>
              <div className="relative max-w-[200px]">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-600">$</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={dollarAmount}
                  onChange={(e) => {
                    const dollars = e.target.value;
                    setSettings((s) => ({
                      ...s,
                      deposit_default_fixed_cents:
                        dollars === '' ? null : Math.round(Number(dollars) * 100),
                    }));
                  }}
                  className={`${inputClass} pl-7`}
                />
              </div>
            </div>
          )}

          {settings.deposit_policy_type === 'milestone' && (
            <p className="text-sm text-gray-700 italic">
              Milestone schedules are configured per proposal in the editor.
            </p>
          )}

          {settings.deposit_policy_type === 'none' && (
            <p className="text-sm text-gray-700 italic">
              No deposit will be collected at signature. Balance is invoiced via the rule below.
            </p>
          )}

          <div>
            <label className={labelClass}>Balance due</label>
            <select
              value={settings.balance_due_trigger}
              onChange={(e) =>
                setSettings((s) => ({ ...s, balance_due_trigger: e.target.value as BalanceDueTrigger }))
              }
              className={inputClass}
            >
              {(Object.entries(BALANCE_DUE_LABELS) as [BalanceDueTrigger, string][]).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2">
            <button type="submit" disabled={savingKey === 'deposit_policy'} className={saveButtonClass}>
              {savingKey === 'deposit_policy' ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Deposit Policy
            </button>
          </div>
        </form>
      </section>

      {/* Accepted Payment Methods */}
      <section className={sectionClass}>
        <div className="flex items-center gap-2 mb-1">
          <CreditCard size={18} className="text-[var(--gold)]" />
          <h2 className="text-gray-900 font-bold text-lg">Accepted Payment Methods</h2>
        </div>
        <p className="text-sm text-gray-700 mb-5">What buyers can use to pay.</p>

        <form onSubmit={handleSaveAcceptedMethods} className="space-y-3">
          {METHOD_OPTIONS.map((opt) => {
            const enabled = settings.accepted_payment_methods.includes(opt.code);
            const Icon = opt.Icon;
            return (
              <div key={opt.code} className="flex items-center gap-3 py-2">
                <Icon size={20} className="text-gray-700 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-gray-900">{opt.label}</div>
                  <div className="text-xs text-gray-700 mt-0.5">{opt.subtext}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => toggleMethod(opt.code)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    enabled ? 'bg-[var(--gold)]' : 'bg-gray-200'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      enabled ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            );
          })}

          <div className="pt-2">
            <button type="submit" disabled={savingKey === 'accepted_methods'} className={saveButtonClass}>
              {savingKey === 'accepted_methods' ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Methods
            </button>
          </div>
        </form>
      </section>

      {/* Processing Fees */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-1">Processing Fees</h2>
        <p className="text-sm text-gray-700 mb-5">Who covers the fee?</p>

        <form onSubmit={handleSaveProcessingFees} className="space-y-3">
          {[
            { value: false, label: 'You absorb the fee', hint: 'Buyer pays exact contract value. Card fee comes out of your payout.' },
            { value: true, label: 'Buyer pays the surcharge', hint: 'Card fee (2.9% + 30¢) appears as a line item on the buyer payment.' },
          ].map((opt) => {
            const active = settings.pass_surcharge_to_buyer === opt.value;
            return (
              <label
                key={String(opt.value)}
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  active ? 'border-[var(--gold)] bg-[var(--gold)]/5' : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <input
                  type="radio"
                  name="pass_surcharge_to_buyer"
                  checked={active}
                  onChange={() =>
                    setSettings((s) => ({ ...s, pass_surcharge_to_buyer: opt.value }))
                  }
                  className="mt-0.5 accent-[var(--gold)]"
                />
                <div>
                  <div className="text-sm font-semibold text-gray-900">{opt.label}</div>
                  <div className="text-xs text-gray-700 mt-0.5">{opt.hint}</div>
                </div>
              </label>
            );
          })}

          <div className="pt-2">
            <button type="submit" disabled={savingKey === 'processing_fees'} className={saveButtonClass}>
              {savingKey === 'processing_fees' ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Fee Policy
            </button>
          </div>
        </form>
      </section>

      {/* Tax & Compliance */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-1">Tax &amp; Invoicing</h2>
        <p className="text-sm text-gray-700 mb-5">Compliance.</p>

        <form onSubmit={handleSaveTaxMode} className="space-y-4">
          <div>
            <label className={labelClass}>Tax mode</label>
            <select
              value={settings.tax_mode}
              onChange={(e) => setSettings((s) => ({ ...s, tax_mode: e.target.value as TaxMode }))}
              className={inputClass}
            >
              {(Object.entries(TAX_MODE_LABELS) as [TaxMode, string][]).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2">
            <button type="submit" disabled={savingKey === 'tax_mode'} className={saveButtonClass}>
              {savingKey === 'tax_mode' ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Tax Mode
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

interface StripeConnectionCardProps {
  connect: StripeConnectState;
  kpis: StripeKpis | null;
  connecting: boolean;
  onConnect: () => void;
}

function StripeConnectionCard({ connect, kpis, connecting, onConnect }: StripeConnectionCardProps) {
  const status = connect.stripe_account_status;
  const isConnected = status === 'enabled';
  const isOnboarding = status === 'pending' || status === 'restricted';
  const reconnectLabel = !connect.stripe_account_id
    ? 'Connect Stripe'
    : isOnboarding
      ? 'Continue onboarding'
      : 'Reconnect Stripe';

  return (
    <section className={sectionClass}>
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-100 grid place-items-center text-purple-600 font-bold">
            S
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-gray-900 font-bold text-lg">Stripe</h2>
              <StatusPill status={status} hasAccount={Boolean(connect.stripe_account_id)} />
            </div>
            <p className="text-xs text-gray-700 mt-0.5">
              {isConnected
                ? 'Connected. Buyers can pay deposits and balances directly to your Stripe account.'
                : isOnboarding
                  ? 'Onboarding incomplete. Finish the remaining steps to start collecting payments.'
                  : status === 'disabled'
                    ? 'Stripe disabled this account. Reconnect to resolve outstanding requirements.'
                    : 'Connect Stripe to start collecting deposits and balance payments.'}
            </p>
          </div>
        </div>
        {isConnected ? (
          <a
            href="https://dashboard.stripe.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
          >
            Open Stripe dashboard ↗
          </a>
        ) : (
          <button
            type="button"
            onClick={onConnect}
            disabled={connecting}
            className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
          >
            {connecting && <Loader2 size={14} className="animate-spin" />}
            {reconnectLabel}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-gray-100">
        <KpiCell
          label="Volume MTD"
          cents={kpis?.volumeMtdCents ?? null}
          currency={kpis?.currency ?? null}
          connected={isConnected}
        />
        <KpiCell
          label="Pending payout"
          cents={kpis?.pendingPayoutCents ?? null}
          currency={kpis?.currency ?? null}
          connected={isConnected}
        />
        <KpiCell
          label="Boots fee"
          cents={null}
          currency={kpis?.currency ?? null}
          connected={isConnected}
          captionOverride={isConnected ? 'Set when revenue share lands' : undefined}
        />
        <KpiCell
          label="Stripe fee"
          cents={kpis?.stripeFeesMtdCents ?? null}
          currency={kpis?.currency ?? null}
          connected={isConnected}
        />
      </div>
    </section>
  );
}

function StatusPill({ status, hasAccount }: { status: StripeAccountStatus | null; hasAccount: boolean }) {
  if (!hasAccount) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-700 bg-gray-100 px-2 py-0.5 rounded">
        <Lock size={11} /> Not connected
      </span>
    );
  }
  if (status === 'enabled') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
        <CheckCircle2 size={11} /> Connected
      </span>
    );
  }
  if (status === 'pending' || status === 'restricted') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
        <AlertCircle size={11} /> {status === 'pending' ? 'Onboarding' : 'Action needed'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 bg-rose-50 px-2 py-0.5 rounded">
      <AlertCircle size={11} /> Disabled
    </span>
  );
}

interface KpiCellProps {
  label: string;
  cents: number | null;
  currency: string | null;
  connected: boolean;
  captionOverride?: string;
}

function KpiCell({ label, cents, currency, connected, captionOverride }: KpiCellProps) {
  const value = cents !== null && currency ? formatMoney(cents, currency) : '—';
  const caption = captionOverride ?? (connected ? 'Live · this month' : 'Live data after connection');
  return (
    <div>
      <div className="text-[10px] font-bold text-[var(--gold)] tracking-[0.08em] uppercase">{label}</div>
      <div className={`text-2xl font-bold mt-1 ${cents !== null ? 'text-gray-900' : 'text-gray-500'}`}>
        {value}
      </div>
      <div className="text-xs text-gray-600 mt-0.5">{caption}</div>
    </div>
  );
}

function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}
