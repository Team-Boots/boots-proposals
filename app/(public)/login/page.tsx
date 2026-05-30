'use client';

import dynamic from 'next/dynamic';
import { useState, useEffect } from 'react';
import { createBrowserClient } from '@/lib/supabase';
import Link from 'next/link';
import { BRAND } from '@/config/brand';
import BootsLogo from '@/components/BootsLogo';
import AuthVideoPanel from '@/components/auth/AuthVideoPanel';

const PhoneInput = dynamic(() => import('@/components/PhoneInput'), { ssr: false });
const OtpInput = dynamic(() => import('@/components/OtpInput'), { ssr: false });

type AuthMethod = 'email' | 'phone';
type PhoneStep = 'number' | 'verify';

export default function LoginPage() {
  const [authMethod, setAuthMethod] = useState<AuthMethod>('email');

  // Email state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Phone state
  const [phone, setPhone] = useState('');
  const [phoneStep, setPhoneStep] = useState<PhoneStep>('number');

  // Shared state
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('verified') === 'true') {
      setTimeout(() => setVerified(true), 0);
    }
    if (params.get('google') === 'returning') {
      window.location.href = '/dashboard';
      return;
    }
  }, []);

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');

    const supabase = createBrowserClient();
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    window.location.href = '/dashboard';
  }

  async function handleSendOtp() {
    if (!phone || phone.length < 12) {
      setError('Please enter a valid phone number');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/phone/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Failed to send code' }));
        setError(data.error || 'Failed to send code');
        setLoading(false);
        return;
      }

      setPhoneStep('verify');
    } catch {
      setError('Network error. Please try again.');
    }
    setLoading(false);
  }

  async function handleVerifyOtp(code: string) {
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/phone/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, token: code }),
      });

      const data = await res.json().catch(() => ({ error: 'Verification failed' }));

      if (!res.ok) {
        setError(data.error || 'Verification failed');
        setLoading(false);
        return;
      }

      if (data.isNewUser) {
        // New user via phone on login page — need to sign up with invite code
        setError('No account found. Please sign up first.');
        setLoading(false);
        return;
      }

      window.location.href = '/dashboard';
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setGoogleLoading(true);
    setError('');
    const supabase = createBrowserClient();
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (oauthError) {
      setError(oauthError.message);
      setGoogleLoading(false);
    }
  }

  function switchMethod(method: AuthMethod) {
    setAuthMethod(method);
    setError('');
    setPhoneStep('number');
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 lg:min-h-[640px]">
      <aside className="hidden lg:block">
        <AuthVideoPanel />
      </aside>
      <div className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm">
      <div className="text-center mb-8">
        <div className="mb-4">
          <BootsLogo size="xl" />
        </div>
        <h1 className="text-2xl font-extrabold text-[var(--navy)]">
          Welcome back
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Sign in to {BRAND.portalName}
        </p>
        {verified && (
          <div className="mt-4 p-3 bg-green-50 text-green-700 text-sm rounded-lg border border-green-200" data-testid="verified-banner">
            Email verified! Please sign in.
          </div>
        )}
      </div>

      {/* Auth method tabs */}
      <div className="flex mb-6 border border-gray-200 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => switchMethod('email')}
          className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
            authMethod === 'email'
              ? 'bg-[var(--navy)] text-white'
              : 'bg-white text-gray-500 hover:bg-gray-50'
          }`}
        >
          Email
        </button>
        <button
          type="button"
          onClick={() => switchMethod('phone')}
          className={`flex-1 py-2.5 text-sm font-medium transition-colors ${
            authMethod === 'phone'
              ? 'bg-[var(--navy)] text-white'
              : 'bg-white text-gray-500 hover:bg-gray-50'
          }`}
        >
          Phone
        </button>
      </div>

      {authMethod === 'email' ? (
        <form onSubmit={handleEmailSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors"
              autoFocus
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="password" className="text-sm font-medium text-gray-700">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs text-[var(--gold-dark)] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors"
            />
          </div>

          <div className="min-h-[20px]">
            {error && <p className="text-red-600 text-sm">{error}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          {phoneStep === 'number' ? (
            <>
              <PhoneInput value={phone} onChange={setPhone} disabled={loading} />
              <div className="min-h-[20px]">
                {error && <p className="text-red-600 text-sm">{error}</p>}
              </div>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={loading || phone.length < 12}
                className="w-full h-11 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
              >
                {loading ? 'Sending...' : 'Send Code'}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-600 text-center">
                Enter the 6-digit code sent to {phone.slice(0, 2)}...{phone.slice(-4)}
              </p>
              <OtpInput
                onComplete={handleVerifyOtp}
                disabled={loading}
                onResend={() => handleSendOtp()}
              />
              <div className="min-h-[20px]">
                {error && <p className="text-red-600 text-sm text-center">{error}</p>}
              </div>
              <button
                type="button"
                onClick={() => { setPhoneStep('number'); setError(''); }}
                className="w-full text-sm text-gray-500 hover:text-gray-700"
              >
                Use a different number
              </button>
            </>
          )}
        </div>
      )}

      <div className="flex items-center gap-3 my-6">
        <div className="flex-1 border-t border-gray-200" />
        <span className="text-sm text-gray-400">or</span>
        <div className="flex-1 border-t border-gray-200" />
      </div>

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={googleLoading || loading}
        className="w-full flex items-center justify-center gap-3 py-3 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
        </svg>
        {googleLoading ? 'Redirecting...' : 'Continue with Google'}
      </button>

      <p className="mt-6 text-center text-sm text-gray-500">
        Don&apos;t have an account?{' '}
        <Link href="/signup" className="text-[var(--gold-dark)] font-medium hover:underline">
          Sign up
        </Link>
      </p>
        </div>
      </div>
    </div>
  );
}
