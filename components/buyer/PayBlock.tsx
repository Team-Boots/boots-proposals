'use client';

import { useEffect, useState } from 'react';
import { CreditCard, Lock } from 'lucide-react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';

// Stripe.js loaded once at module import. Reused by every PayBlock instance.
// Per @stripe/react-stripe-js docs: never call loadStripe inside a component.
const stripePromise = (() => {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  return key ? loadStripe(key) : null;
})();

export interface PayBlockProps {
  slug: string;
  sellerName: string;
  /** Frozen at publish on `proposals.deposit_amount_cents`. */
  depositCents: number;
  /** Optional pre-fill from sign step (not yet captured upstream — placeholder). */
  initialBuyerEmail?: string | null;
  /** Called when the deposit succeeds (or enters ACH `processing` — same UX). */
  onSuccess: () => void;
  /** Called when buyer clicks "I'll pay later" — fallback path. */
  onPayLater: () => void;
}

interface IntentPayload {
  clientSecret: string;
  depositCents: number;
  currency: string;
}

function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export default function PayBlock({
  slug,
  sellerName,
  depositCents,
  initialBuyerEmail,
  onSuccess,
  onPayLater,
}: PayBlockProps) {
  const depositLabel = formatMoney(depositCents, 'usd');
  const [emailDraft, setEmailDraft] = useState(initialBuyerEmail ?? '');
  const [emailSubmitted, setEmailSubmitted] = useState(false);
  const [intent, setIntent] = useState<IntentPayload | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);

  // Email gate: only fetch the PaymentIntent once the buyer confirms the email
  // we'll use for the receipt. This avoids creating a Stripe PI prematurely
  // (e.g., if they bounce off the page right after signing).
  useEffect(() => {
    if (!emailSubmitted) return;
    let cancelled = false;
    setFetching(true);
    setFetchError(null);

    (async () => {
      try {
        const res = await fetch(`/api/public/proposals/${encodeURIComponent(slug)}/pay-deposit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ buyer_email: emailDraft.trim() }),
        });
        if (cancelled) return;
        if (!res.ok) {
          const payload = (await res.json().catch(() => null)) as { error?: string } | null;
          setFetchError(payload?.error ?? 'Could not start payment. Please try again.');
          return;
        }
        const data = (await res.json()) as IntentPayload;
        setIntent(data);
      } catch {
        if (!cancelled) setFetchError('Network error — please try again.');
      } finally {
        if (!cancelled) setFetching(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [emailSubmitted, emailDraft, slug]);

  // Fail-loud if the publishable key is missing. Skip the email gate entirely
  // — there's no point capturing buyer info when we can't actually load Stripe.
  // This is an ops error (env var not set), not a buyer-recoverable one.
  if (!stripePromise) {
    return (
      <div className="p-6 space-y-4">
        <div>
          <h3 className="text-[18px] font-bold" style={{ color: 'var(--navy)' }}>
            Online payments are temporarily unavailable
          </h3>
          <p className="text-[13px] mt-1" style={{ color: 'var(--fg-muted)' }}>
            {sellerName} is finalizing payment setup. You can mark accepted now
            and {sellerName} will follow up with deposit instructions, or check
            back in a few minutes.
          </p>
        </div>
        <button
          type="button"
          onClick={onPayLater}
          className="w-full sm:w-auto px-6 py-3 font-bold text-[14px] rounded-md"
          style={{ background: 'var(--gold)', color: 'var(--navy)' }}
        >
          I&apos;ll pay later — mark accepted
        </button>
      </div>
    );
  }

  if (!emailSubmitted) {
    return (
      <div className="p-6 space-y-5">
        <div>
          <h3 className="text-[18px] font-bold" style={{ color: 'var(--navy)' }}>
            Pay deposit & lock in kickoff
          </h3>
          <p className="text-[13px] mt-1" style={{ color: 'var(--fg-muted)' }}>
            Confirm the email where {sellerName} should send your receipt.
          </p>
        </div>

        <div
          className="rounded-lg p-4 flex items-baseline justify-between"
          style={{ background: 'var(--gray-100)' }}
        >
          <span
            className="text-[12px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--fg-muted)' }}
          >
            Deposit today
          </span>
          <span className="text-[24px] font-bold" style={{ color: 'var(--gold)' }}>
            {depositLabel}
          </span>
        </div>

        <label className="block">
          <span className="text-[12px] font-bold" style={{ color: 'var(--navy)' }}>
            Email for receipt
          </span>
          <input
            type="email"
            value={emailDraft}
            onChange={(e) => setEmailDraft(e.target.value)}
            placeholder="you@company.com"
            className="mt-1 w-full px-3 py-2 text-[14px] rounded-md border"
            style={{ borderColor: 'var(--border-default)', color: 'var(--navy)' }}
            data-testid="buyer-email-input"
          />
        </label>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={!isValidEmail(emailDraft)}
            onClick={() => setEmailSubmitted(true)}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3 font-bold text-[14px] rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: 'var(--gold)', color: 'var(--navy)' }}
          >
            <CreditCard size={15} strokeWidth={2.5} />
            Continue to payment
          </button>
          <button
            type="button"
            onClick={onPayLater}
            className="flex-1 px-6 py-3 font-bold text-[14px] rounded-md border transition-colors"
            style={{ borderColor: 'var(--border-default)', color: 'var(--navy)' }}
          >
            I&apos;ll pay later — mark accepted
          </button>
        </div>
      </div>
    );
  }

  if (fetching) {
    return (
      <div className="p-6">
        <p className="text-[13px]" style={{ color: 'var(--fg-muted)' }}>
          Setting up secure payment…
        </p>
      </div>
    );
  }

  if (fetchError || !intent || !stripePromise) {
    return (
      <div className="p-6 space-y-4">
        <p
          role="alert"
          aria-live="polite"
          className="text-[13px] font-bold"
          style={{ color: 'var(--accent-red, #c0392b)' }}
        >
          {fetchError ?? 'Could not start payment.'}
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => {
              setFetchError(null);
              setEmailSubmitted(false);
            }}
            className="flex-1 px-6 py-3 font-bold text-[14px] rounded-md border"
            style={{ borderColor: 'var(--border-default)', color: 'var(--navy)' }}
          >
            Try again
          </button>
          <button
            type="button"
            onClick={onPayLater}
            className="flex-1 px-6 py-3 font-bold text-[14px] rounded-md"
            style={{ background: 'var(--gold)', color: 'var(--navy)' }}
          >
            I&apos;ll pay later — mark accepted
          </button>
        </div>
      </div>
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret: intent.clientSecret,
        appearance: {
          theme: 'stripe',
          variables: {
            colorPrimary: '#F7B844',
            colorBackground: '#ffffff',
            colorText: '#182848',
            borderRadius: '8px',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          },
        },
      }}
    >
      <PaymentForm
        depositLabel={formatMoney(intent.depositCents, intent.currency)}
        sellerName={sellerName}
        onSuccess={onSuccess}
        onPayLater={onPayLater}
      />
    </Elements>
  );
}

interface PaymentFormProps {
  depositLabel: string;
  sellerName: string;
  onSuccess: () => void;
  onPayLater: () => void;
}

function PaymentForm({ depositLabel, sellerName, onSuccess, onPayLater }: PaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processingAch, setProcessingAch] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements || submitting) return;
    setError(null);
    setSubmitting(true);

    // `redirect: 'if_required'` keeps card 3DS inline (Stripe modal) and only
    // full-redirects for payment methods that genuinely require it (some bank
    // transfer flows). The return_url is a fallback for those cases.
    const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: typeof window !== 'undefined' ? window.location.href : '',
      },
      redirect: 'if_required',
    });

    if (confirmError) {
      setError(
        confirmError.message ??
          'Payment could not be completed. Try a different method.',
      );
      setSubmitting(false);
      return;
    }

    if (paymentIntent?.status === 'succeeded') {
      onSuccess();
      return;
    }

    if (paymentIntent?.status === 'processing') {
      // ACH initiated — funds clear in 3-5 business days. Show a friendly
      // intermediate state and let the buyer leave knowing it's in motion.
      setProcessingAch(true);
      setSubmitting(false);
      return;
    }

    // Anything else (requires_action, requires_payment_method) Stripe will
    // surface inline through the Element. Reset submitting so they can retry.
    setSubmitting(false);
  }

  if (processingAch) {
    return (
      <div className="p-6 space-y-4">
        <div>
          <h3 className="text-[18px] font-bold" style={{ color: 'var(--navy)' }}>
            Bank transfer in motion
          </h3>
          <p className="text-[13px] mt-1" style={{ color: 'var(--fg-muted)' }}>
            ACH payments take 3–5 business days to clear. {sellerName} will
            kick off the project once the funds arrive — you don&apos;t need to do
            anything else.
          </p>
        </div>
        <button
          type="button"
          onClick={onSuccess}
          className="w-full sm:w-auto px-6 py-3 font-bold text-[14px] rounded-md"
          style={{ background: 'var(--gold)', color: 'var(--navy)' }}
        >
          Got it
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-5">
      <div>
        <h3 className="text-[18px] font-bold" style={{ color: 'var(--navy)' }}>
          Pay deposit & lock in kickoff
        </h3>
        <p className="text-[13px] mt-1" style={{ color: 'var(--fg-muted)' }}>
          Encrypted via Stripe. Boots never stores card details.
        </p>
      </div>

      <div
        className="rounded-lg p-4 flex items-baseline justify-between"
        style={{ background: 'var(--gray-100)' }}
      >
        <span
          className="text-[12px] font-bold uppercase tracking-wider"
          style={{ color: 'var(--fg-muted)' }}
        >
          Deposit today
        </span>
        <span className="text-[24px] font-bold" style={{ color: 'var(--gold)' }}>
          {depositLabel}
        </span>
      </div>

      <div
        className="rounded-md border p-3"
        style={{ borderColor: 'var(--border-default)' }}
      >
        <PaymentElement />
      </div>

      {error && (
        <p
          role="alert"
          aria-live="polite"
          className="text-[12px] font-bold"
          style={{ color: 'var(--accent-red, #c0392b)' }}
        >
          {error}
        </p>
      )}

      <p
        className="text-[11px] flex items-center gap-1"
        style={{ color: 'var(--fg-muted)' }}
      >
        <Lock size={11} strokeWidth={2.5} />
        Encrypted via Stripe · Boots never stores card details
      </p>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          type="submit"
          disabled={!stripe || submitting}
          className="flex-1 flex items-center justify-center gap-2 px-6 py-3 font-bold text-[14px] rounded-md transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          style={{ background: 'var(--gold)', color: 'var(--navy)' }}
        >
          {submitting ? 'Processing…' : `Pay ${depositLabel} & start project`}
        </button>
        <button
          type="button"
          onClick={onPayLater}
          disabled={submitting}
          className="flex-1 px-6 py-3 font-bold text-[14px] rounded-md border transition-colors disabled:opacity-60"
          style={{ borderColor: 'var(--border-default)', color: 'var(--navy)' }}
        >
          I&apos;ll pay later — mark accepted
        </button>
      </div>
    </form>
  );
}

function isValidEmail(value: string): boolean {
  // Lightweight check; server uses zod's email validator as source of truth.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
