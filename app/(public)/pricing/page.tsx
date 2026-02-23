'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Check, X, CreditCard } from 'lucide-react';

interface AuthState {
  authenticated: boolean;
  plan: string;
  stripeSubscriptionId: string | null;
}

const tiers = [
  {
    name: 'Free',
    price: '$0',
    period: '/mo',
    description: 'Try it out with your first few proposals.',
    cta: 'Get Started',
    ctaHref: '/signup?plan=free',
    highlight: false,
    features: [
      { label: '3 AI proposals / month', included: true },
      { label: '10 proposals total', included: true },
      { label: '5 contracts', included: true },
      { label: '5 reports', included: true },
      { label: '1 team member', included: true },
      { label: '5 clients', included: true },
      { label: 'Public sharing', included: true },
      { label: 'PDF export (watermark)', included: true },
      { label: 'Custom branding', included: false },
      { label: 'API access', included: false },
    ],
  },
  {
    name: 'Starter',
    price: '$29',
    period: '/mo',
    description: 'For growing businesses that send proposals regularly.',
    cta: 'Upgrade Now',
    ctaHref: '/signup?plan=starter',
    highlight: false,
    features: [
      { label: '25 AI proposals / month', included: true },
      { label: '100 proposals total', included: true },
      { label: '50 contracts', included: true },
      { label: '50 reports', included: true },
      { label: '3 team members', included: true },
      { label: '25 clients', included: true },
      { label: 'Public sharing', included: true },
      { label: 'PDF export', included: true },
      { label: 'Custom branding', included: false },
      { label: 'API access', included: false },
    ],
  },
  {
    name: 'Professional',
    price: '$79',
    period: '/mo',
    description: 'Unlimited everything for serious proposal volume.',
    cta: 'Launching March 1st',
    ctaHref: '#',
    highlight: true,
    disabled: true,
    features: [
      { label: 'Unlimited AI proposals', included: true },
      { label: 'Unlimited proposals', included: true },
      { label: 'Unlimited contracts', included: true },
      { label: 'Unlimited reports', included: true },
      { label: '10 team members', included: true },
      { label: 'Unlimited clients', included: true },
      { label: 'Public sharing', included: true },
      { label: 'PDF export', included: true },
      { label: 'Custom branding', included: true },
      { label: 'API access', included: true },
    ],
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    description: 'For teams that need dedicated support and custom integrations.',
    cta: 'Contact Sales',
    ctaHref: 'mailto:damara@bootsagentai.com?subject=Enterprise%20Inquiry',
    highlight: false,
    disabled: false,
    features: [
      { label: 'Unlimited AI proposals', included: true },
      { label: 'Unlimited proposals', included: true },
      { label: 'Unlimited contracts', included: true },
      { label: 'Unlimited reports', included: true },
      { label: 'Unlimited team members', included: true },
      { label: 'Unlimited clients', included: true },
      { label: 'Public sharing', included: true },
      { label: 'PDF export', included: true },
      { label: 'Custom branding', included: true },
      { label: 'API access + dedicated support', included: true },
    ],
  },
];

const faqs = [
  {
    q: 'Can I change plans later?',
    a: 'Yes. Upgrade or downgrade at any time. When you upgrade, you get immediate access to new limits. When you downgrade, the change takes effect at the end of your billing period.',
  },
  {
    q: 'What counts as an "AI proposal"?',
    a: 'Each time you use the AI generator to create or rewrite a proposal from a brief or uploaded document. Editing an existing proposal manually does not count.',
  },
  {
    q: 'Do I need a credit card to start?',
    a: 'No. The Free plan requires no credit card. When you upgrade to Starter, you pay through Stripe and can cancel anytime.',
  },
  {
    q: 'What happens if I hit my limit on the Free plan?',
    a: "You can still view and share your existing proposals. You just can't create new AI-generated ones until the next month or until you upgrade.",
  },
];

function TierCta({
  tier,
  authState,
}: {
  tier: (typeof tiers)[number];
  authState: AuthState | null;
}) {
  const tierKey = tier.name.toLowerCase();
  const baseClasses = `block text-center py-2.5 rounded-lg font-semibold text-sm transition-colors mb-6 w-full`;
  const highlightClasses = tier.highlight
    ? 'bg-[var(--gold)] text-[var(--navy)] hover:bg-[var(--gold-dark)]'
    : 'bg-[var(--navy)] text-white hover:bg-[var(--navy)]/90';
  const disabledClasses =
    'bg-gray-200 text-gray-500 cursor-default mb-6';

  // Disabled tiers (e.g. Professional "Launching March 1st")
  if (tier.disabled) {
    return (
      <button
        disabled
        data-testid={`cta-${tierKey}`}
        className={`${baseClasses} ${disabledClasses}`}
      >
        {tier.cta}
      </button>
    );
  }

  // Enterprise is always a mailto link
  if (tier.name === 'Enterprise') {
    return (
      <Link
        href={tier.ctaHref}
        data-testid={`cta-${tierKey}`}
        className={`${baseClasses} ${highlightClasses}`}
      >
        {tier.cta}
      </Link>
    );
  }

  // Unauthenticated or still loading: show signup links
  if (!authState || !authState.authenticated) {
    return (
      <Link
        href={tier.ctaHref}
        data-testid={`cta-${tierKey}`}
        className={`${baseClasses} ${highlightClasses}`}
      >
        {tier.cta}
      </Link>
    );
  }

  // Authenticated: determine CTA based on current plan
  const currentPlan = authState.plan;
  const hasSubscription = !!authState.stripeSubscriptionId;

  // Current plan: show disabled "Current Plan"
  if (currentPlan === tierKey) {
    return (
      <button
        disabled
        data-testid={`cta-${tierKey}`}
        className={`${baseClasses} ${disabledClasses}`}
      >
        Current Plan
      </button>
    );
  }

  // Free tier for authenticated user who is on a paid plan: no action needed
  if (tierKey === 'free' && hasSubscription) {
    return (
      <button
        disabled
        data-testid={`cta-${tierKey}`}
        className={`${baseClasses} ${disabledClasses}`}
      >
        Downgrade via Portal
      </button>
    );
  }

  // User has a subscription: manage via portal (upgrade/downgrade)
  if (hasSubscription) {
    return (
      <button
        data-testid={`cta-${tierKey}`}
        className={`${baseClasses} ${highlightClasses}`}
        onClick={async () => {
          try {
            const res = await fetch('/api/billing/portal', { method: 'POST' });
            if (!res.ok) {
              alert('Unable to open billing portal. Please try again.');
              return;
            }
            const { url } = await res.json();
            window.location.href = url;
          } catch {
            alert('Unable to connect. Please check your connection and try again.');
          }
        }}
      >
        Manage Plan
      </button>
    );
  }

  // Free user upgrading to a paid plan: checkout
  return (
    <button
      data-testid={`cta-${tierKey}`}
      className={`${baseClasses} ${highlightClasses}`}
      onClick={async () => {
        try {
          const res = await fetch('/api/billing/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ plan: tierKey }),
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({ error: 'Checkout failed' }));
            alert(err.error || 'Unable to start checkout. Please try again.');
            return;
          }
          const { url } = await res.json();
          if (url) {
            window.location.href = url;
          } else {
            alert('Unable to start checkout. Please try again.');
          }
        } catch {
          alert('Unable to connect. Please check your connection and try again.');
        }
      }}
    >
      Upgrade Now
    </button>
  );
}

interface SignupCount {
  count: number;
  limit: number;
  remaining: number;
  soldOut: boolean;
}

export default function PricingPage() {
  const [authState, setAuthState] = useState<AuthState | null>(null);
  const [signupData, setSignupData] = useState<SignupCount | null>(null);
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistStatus, setWaitlistStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');

  useEffect(() => {
    fetch('/api/billing')
      .then(async (res) => {
        if (!res.ok) {
          setAuthState({ authenticated: false, plan: 'free', stripeSubscriptionId: null });
          return;
        }
        const data = await res.json();
        setAuthState({
          authenticated: true,
          plan: data.org.plan,
          stripeSubscriptionId: data.org.stripe_subscription_id,
        });
      })
      .catch(() => {
        setAuthState({ authenticated: false, plan: 'free', stripeSubscriptionId: null });
      });
  }, []);

  useEffect(() => {
    fetch('/api/public/signup-count')
      .then((res) => res.ok ? res.json() : null)
      .then((data) => { if (data) setSignupData(data); })
      .catch(() => {});
  }, []);

  async function handleWaitlistSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!waitlistEmail.trim()) return;
    setWaitlistStatus('submitting');
    try {
      const res = await fetch('/api/public/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: waitlistEmail, source: 'pricing' }),
      });
      setWaitlistStatus(res.ok ? 'success' : 'error');
    } catch {
      setWaitlistStatus('error');
    }
  }

  return (
    <>
      {/* Header */}
      <section className="max-w-6xl mx-auto px-6 pt-16 pb-8 text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold text-[var(--navy)] tracking-tight">
          Simple, transparent pricing
        </h1>
        <p className="mt-4 text-lg text-gray-600 max-w-xl mx-auto">
          Start free. Upgrade when you need more. No surprises.
        </p>
        <div className="mt-5 flex flex-col items-center gap-3">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 border border-emerald-200 rounded-full">
            <CreditCard className="w-4 h-4 text-emerald-600" />
            <span className="text-sm font-semibold text-emerald-700">
              No credit card required to get started
            </span>
          </div>
          {signupData?.soldOut ? (
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-gray-100 border border-gray-300 rounded-full">
              <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">
                Launch pricing sold out — join waitlist below
              </span>
            </span>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-red-50 border border-red-200 rounded-full">
              <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              <span className="text-xs font-bold text-red-700 uppercase tracking-wide">
                {signupData
                  ? `${signupData.count} of ${signupData.limit} launch spots claimed`
                  : 'Launch pricing — limited spots available'}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Tiers */}
      <section className="max-w-6xl mx-auto px-6 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`rounded-xl border p-6 flex flex-col ${
                tier.highlight
                  ? 'border-[var(--gold)] ring-2 ring-[var(--gold)]/20 bg-white'
                  : 'border-gray-200 bg-white'
              }`}
            >
              {tier.highlight && (
                <span className="text-xs font-bold text-[var(--gold-dark)] uppercase tracking-wider mb-2">
                  Most Popular
                </span>
              )}
              <h3 className="text-xl font-bold text-[var(--navy)]">
                {tier.name}
              </h3>
              <div className="mt-3 mb-1">
                <span className="text-3xl font-extrabold text-[var(--navy)]">
                  {tier.price}
                </span>
                <span className="text-gray-500 text-sm">{tier.period}</span>
              </div>
              <p className="text-sm text-gray-500 mb-6">{tier.description}</p>

              <TierCta tier={tier} authState={authState} />

              <ul className="space-y-3 flex-1">
                {tier.features.map((f) => (
                  <li key={f.label} className="flex items-start gap-2 text-sm">
                    {f.included ? (
                      <Check className="w-4 h-4 text-[var(--teal)] mt-0.5 shrink-0" />
                    ) : (
                      <X className="w-4 h-4 text-gray-300 mt-0.5 shrink-0" />
                    )}
                    <span
                      className={
                        f.included ? 'text-gray-700' : 'text-gray-400'
                      }
                    >
                      {f.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Waitlist form — shown when sold out for unauthenticated visitors */}
      {signupData?.soldOut && (!authState || !authState.authenticated) && (
        <section className="max-w-md mx-auto px-6 pb-12 text-center">
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h3 className="text-lg font-bold text-[var(--navy)] mb-2">Join the Waitlist</h3>
            <p className="text-sm text-gray-500 mb-4">
              Launch pricing is full. Get notified when new spots open.
            </p>
            {waitlistStatus === 'success' ? (
              <p className="text-sm font-semibold text-emerald-600">You&apos;re on the list! We&apos;ll be in touch.</p>
            ) : (
              <form onSubmit={handleWaitlistSubmit} className="flex gap-2">
                <input
                  type="email"
                  value={waitlistEmail}
                  onChange={(e) => setWaitlistEmail(e.target.value)}
                  placeholder="you@company.com"
                  required
                  className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--gold)] focus:border-transparent"
                />
                <button
                  type="submit"
                  disabled={waitlistStatus === 'submitting'}
                  className="px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
                >
                  {waitlistStatus === 'submitting' ? 'Joining...' : 'Join'}
                </button>
              </form>
            )}
            {waitlistStatus === 'error' && (
              <p className="mt-2 text-xs text-red-600">Something went wrong. Please try again.</p>
            )}
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="bg-gray-50 border-t border-gray-100">
        <div className="max-w-3xl mx-auto px-6 py-16">
          <h2 className="text-2xl font-extrabold text-[var(--navy)] text-center mb-10">
            Frequently Asked Questions
          </h2>
          <dl className="space-y-6">
            {faqs.map((faq) => (
              <div key={faq.q}>
                <dt className="font-semibold text-[var(--navy)]">{faq.q}</dt>
                <dd className="mt-1 text-gray-600 text-sm leading-relaxed">
                  {faq.a}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
