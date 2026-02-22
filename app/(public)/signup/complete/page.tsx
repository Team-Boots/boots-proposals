'use client';

import { useState } from 'react';
import { BRAND } from '@/config/brand';

export default function CompleteSignupPage() {
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    const res = await fetch('/api/auth/google-complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteCode }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Request failed' }));
      setError(data.error || 'Invalid invite code');
      setLoading(false);
      return;
    }

    // Full reload into the app so session cookies are picked up correctly
    window.location.href = '/proposals';
  }

  return (
    <div className="max-w-sm mx-auto px-6 py-16">
      <div className="text-center mb-8">
        <img
          src={BRAND.logoUrl}
          alt={BRAND.companyShort}
          className="w-16 h-16 rounded-xl object-cover mx-auto mb-4 shadow-md"
        />
        <h1 className="text-2xl font-extrabold text-[var(--navy)]">
          One last step
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Enter your invite code to complete setup.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="inviteCode" className="block text-sm font-medium text-gray-700 mb-1">
            Invite Code
          </label>
          <input
            id="inviteCode"
            type="text"
            required
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors uppercase tracking-wider"
            placeholder="BOOTS-PILOT-XXX"
            autoFocus
          />
          <p className="mt-1.5 text-xs text-gray-400">
            Don&apos;t have a code?{' '}
            <a
              href="mailto:damara@bootsagentai.com?subject=Boots%20Portal%20Access%20Request"
              className="text-[var(--gold-dark)] hover:underline font-medium"
            >
              Request Access &rarr;
            </a>
          </p>
        </div>

        {error && (
          <p className="text-red-600 text-sm">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
        >
          {loading ? 'Verifying...' : 'Complete Setup'}
        </button>
      </form>
    </div>
  );
}
