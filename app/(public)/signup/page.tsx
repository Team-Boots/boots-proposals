'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { createBrowserClient } from '@/lib/supabase';
import { BRAND } from '@/config/brand';
import PhoneInput from '@/components/PhoneInput';
import OtpInput from '@/components/OtpInput';

type AuthMethod = 'email' | 'phone';
type PhoneStep = 'form' | 'verify';

function SignupForm() {
  const searchParams = useSearchParams();
  const preselectedPlan = searchParams.get('plan') || 'free';

  const [authMethod, setAuthMethod] = useState<AuthMethod>('email');

  // Shared fields
  const [inviteCode, setInviteCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [orgName, setOrgName] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Email-specific
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // emailSuccess kept for future email verification flow (post-pilot)
  const [emailSuccess, _setEmailSuccess] = useState(false);

  // Phone-specific
  const [phone, setPhone] = useState('');
  const [phoneStep, setPhoneStep] = useState<PhoneStep>('form');

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agreed) {
      setError('Please agree to the terms of service.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          fullName,
          orgName: orgName || `${fullName}'s Org`,
          inviteCode,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Signup failed' }));
        setError(data.error || 'Signup failed');
        setLoading(false);
        return;
      }

      // Email confirmation is OFF — user is auto-confirmed with a session.
      // Full page load picks up server-set auth cookies.
      window.location.href = '/onboarding';
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  }

  async function handlePhoneSendOtp() {
    if (!agreed) {
      setError('Please agree to the terms of service.');
      return;
    }
    if (!inviteCode.trim()) {
      setError('Invite code is required.');
      return;
    }
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (!phone || phone.length < 12) {
      setError('Please enter a valid phone number.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/phone/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone,
          fullName,
          orgName: orgName || `${fullName}'s Org`,
        }),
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

  async function handlePhoneVerify(code: string) {
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/phone/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, token: code, inviteCode }),
      });

      const data = await res.json().catch(() => ({ error: 'Verification failed' }));

      if (!res.ok) {
        setError(data.error || 'Verification failed');
        setLoading(false);
        return;
      }

      window.location.href = '/dashboard';
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  }

  function switchMethod(method: AuthMethod) {
    setAuthMethod(method);
    setError('');
    setPhoneStep('form');
  }

  if (emailSuccess) {
    return (
      <div className="max-w-md mx-auto px-6 py-20 text-center">
        <div className="w-16 h-16 rounded-full bg-[var(--teal)]/10 flex items-center justify-center mx-auto mb-6">
          <svg className="w-8 h-8 text-[var(--teal)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <h1 className="text-2xl font-extrabold text-[var(--navy)] mb-3">
          Check your email
        </h1>
        <p className="text-gray-600 mb-6">
          We sent a verification link to <strong>{email}</strong>.
          Click the link to activate your account.
        </p>
        <p className="text-sm text-gray-400">
          Didn&apos;t receive it? Check your spam folder or{' '}
          <Link href="/signup" className="text-[var(--gold-dark)] hover:underline">
            try again
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-6 py-16">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-extrabold text-[var(--navy)]">
          Create your account
        </h1>
        <p className="mt-2 text-gray-500">
          Get started with {BRAND.companyShort} for free.
          {preselectedPlan !== 'free' && (
            <span className="block text-sm text-[var(--gold-dark)] mt-1">
              Selected plan: {preselectedPlan.charAt(0).toUpperCase() + preselectedPlan.slice(1)}
            </span>
          )}
        </p>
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
            />
            <p className="mt-1.5 text-xs text-gray-400">
              Boots Portal is in private pilot. Don&apos;t have a code?{' '}
              <a
                href={`mailto:damara@bootsagentai.com?subject=${encodeURIComponent('Boots Portal Access Request')}&body=${encodeURIComponent(`Hi! I'd like access to Boots Portal.\n\nName: ${fullName}\nEmail: ${email}`)}`}
                className="text-[var(--gold-dark)] hover:underline font-medium"
              >
                Request Access &rarr;
              </a>
            </p>
          </div>

          <div>
            <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 mb-1">
              Full Name
            </label>
            <input
              id="fullName"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors"
              placeholder="Jane Smith"
            />
          </div>

          <div>
            <label htmlFor="orgName" className="block text-sm font-medium text-gray-700 mb-1">
              Company Name
            </label>
            <input
              id="orgName"
              type="text"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors"
              placeholder="Acme Inc. (optional)"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors"
              placeholder="jane@acme.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors"
              placeholder="At least 8 characters"
            />
          </div>

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-1 accent-[var(--gold)]"
            />
            <span className="text-sm text-gray-600">
              I agree to the{' '}
              <a href="/terms" target="_blank" className="text-[var(--gold-dark)] hover:underline">terms of service</a>
              {' '}and{' '}
              <a href="/privacy" target="_blank" className="text-[var(--gold-dark)] hover:underline">privacy policy</a>.
            </span>
          </label>

          {error && <p className="text-red-600 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          {phoneStep === 'form' ? (
            <>
              <div>
                <label htmlFor="inviteCodePhone" className="block text-sm font-medium text-gray-700 mb-1">
                  Invite Code
                </label>
                <input
                  id="inviteCodePhone"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors uppercase tracking-wider"
                  placeholder="BOOTS-PILOT-XXX"
                />
                <p className="mt-1.5 text-xs text-gray-400">
                  Boots Portal is in private pilot. Don&apos;t have a code?{' '}
                  <a
                    href={`mailto:damara@bootsagentai.com?subject=${encodeURIComponent('Boots Portal Access Request')}&body=${encodeURIComponent(`Hi! I'd like access to Boots Portal.\n\nName: ${fullName}`)}`}
                    className="text-[var(--gold-dark)] hover:underline font-medium"
                  >
                    Request Access &rarr;
                  </a>
                </p>
              </div>

              <div>
                <label htmlFor="fullNamePhone" className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name
                </label>
                <input
                  id="fullNamePhone"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors"
                  placeholder="Jane Smith"
                />
              </div>

              <div>
                <label htmlFor="orgNamePhone" className="block text-sm font-medium text-gray-700 mb-1">
                  Company Name
                </label>
                <input
                  id="orgNamePhone"
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--gold)]/50 focus:border-[var(--gold)] transition-colors"
                  placeholder="Acme Inc. (optional)"
                />
              </div>

              <PhoneInput value={phone} onChange={setPhone} disabled={loading} />

              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-1 accent-[var(--gold)]"
                />
                <span className="text-sm text-gray-600">
                  I agree to the{' '}
                  <a href="/terms" target="_blank" className="text-[var(--gold-dark)] hover:underline">terms of service</a>
                  {' '}and{' '}
                  <a href="/privacy" target="_blank" className="text-[var(--gold-dark)] hover:underline">privacy policy</a>.
                </span>
              </label>

              {error && <p className="text-red-600 text-sm">{error}</p>}

              <button
                type="button"
                onClick={handlePhoneSendOtp}
                disabled={loading || phone.length < 12}
                className="w-full py-3 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
              >
                {loading ? 'Sending...' : 'Send Verification Code'}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-gray-600 text-center">
                Enter the 6-digit code sent to {phone.slice(0, 2)}...{phone.slice(-4)}
              </p>
              <OtpInput
                onComplete={handlePhoneVerify}
                disabled={loading}
                onResend={() => handlePhoneSendOtp()}
              />
              {error && <p className="text-red-600 text-sm text-center">{error}</p>}
              <button
                type="button"
                onClick={() => { setPhoneStep('form'); setError(''); }}
                className="w-full text-sm text-gray-500 hover:text-gray-700"
              >
                Go back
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
        onClick={async () => {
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
        }}
        disabled={googleLoading || loading}
        className="w-full flex items-center justify-center gap-3 py-3 bg-white border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition-colors disabled:opacity-50"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
          <path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.1 24.1 0 0 0 0 21.56l7.98-6.19z"/>
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
        </svg>
        {googleLoading ? 'Redirecting...' : 'Continue with Google'}
      </button>

      <p className="mt-6 text-center text-sm text-gray-500">
        Already have an account?{' '}
        <Link href="/login" className="text-[var(--gold-dark)] font-medium hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
