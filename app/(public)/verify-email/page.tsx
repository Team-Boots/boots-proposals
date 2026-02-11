'use client';

import { useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import Link from 'next/link';

export default function VerifyEmailPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleResend(e: React.FormEvent) {
    e.preventDefault();
    if (!email) {
      setError('Please enter your email address.');
      return;
    }
    setLoading(true);
    setError('');

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );

    const { error: resendError } = await supabase.auth.resend({
      type: 'signup',
      email,
    });

    if (resendError) {
      setError(resendError.message);
    } else {
      setSent(true);
    }
    setLoading(false);
  }

  return (
    <div className="max-w-md mx-auto px-6 py-20 text-center">
      <div className="w-16 h-16 rounded-full bg-[var(--teal)]/10 flex items-center justify-center mx-auto mb-6">
        <svg className="w-8 h-8 text-[var(--teal)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      </div>

      <h1 className="text-2xl font-extrabold text-[var(--navy)] mb-3">
        Verify your email
      </h1>
      <p className="text-gray-600 mb-8">
        We sent a verification link to your email address.
        Click the link to activate your account and get started.
      </p>

      <div className="border-t border-gray-100 pt-8">
        <p className="text-sm text-gray-500 mb-4">
          Didn&apos;t receive the email? Enter your address to resend.
        </p>

        <form onSubmit={handleResend} className="space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Your email address"
            className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors"
          />

          {error && <p className="text-red-600 text-sm">{error}</p>}
          {sent && (
            <p className="text-[var(--teal)] text-sm">Verification email resent. Check your inbox.</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 text-sm"
          >
            {loading ? 'Sending...' : 'Resend Verification Email'}
          </button>
        </form>
      </div>

      <p className="mt-8 text-sm text-gray-400">
        Already verified?{' '}
        <Link href="/login" className="text-[var(--gold-dark)] hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
