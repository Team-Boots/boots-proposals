'use client';

import { useState } from 'react';
import { BRAND } from '@/config/brand';

interface OnboardingProps {
  orgName?: string;
  onComplete: () => void;
}

export default function Onboarding({ orgName, onComplete }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const [companyName, setCompanyName] = useState(orgName || '');
  const [saving, setSaving] = useState(false);

  const totalSteps = 3;

  async function handleSaveCompanyInfo() {
    setSaving(true);
    try {
      await fetch('/api/org', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: companyName }),
      });
      setStep(2);
    } finally {
      setSaving(false);
    }
  }

  async function handleFinish() {
    await fetch('/api/org', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed_onboarding: true }),
    });
    onComplete();
  }

  function handleSkip() {
    if (step < totalSteps - 1) {
      setStep(step + 1);
    } else {
      handleFinish();
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--navy)]">
      <div className="max-w-md w-full bg-white/5 border border-white/10 rounded-xl p-8">
        {/* Logo + Progress */}
        <div className="text-center mb-6">
          <img
            src={BRAND.logoUrl}
            alt={BRAND.companyShort}
            className="w-12 h-12 rounded-xl object-cover mx-auto mb-3"
          />
        </div>
        <div className="flex gap-2 mb-8">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full ${
                i <= step ? 'bg-[var(--gold)]' : 'bg-white/10'
              }`}
            />
          ))}
        </div>

        {/* Step 0: Welcome */}
        {step === 0 && (
          <div>
            <h1 className="text-2xl font-bold text-white mb-2">
              Let&apos;s set up your workspace
            </h1>
            <p className="text-white/50 mb-8">
              We&apos;ll get you started in just a few steps.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setStep(1)}
                className="flex-1 px-4 py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
              >
                Get Started
              </button>
              <button
                onClick={handleSkip}
                className="px-4 py-2.5 text-white/40 hover:text-white transition-colors"
                data-testid="skip-btn"
              >
                Skip
              </button>
            </div>
          </div>
        )}

        {/* Step 1: Company Info */}
        {step === 1 && (
          <div>
            <h2 className="text-xl font-bold text-white mb-2">Company Info</h2>
            <p className="text-white/50 mb-6">What&apos;s your company name?</p>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Your company name"
              className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/20 mb-4 focus:outline-none focus:border-[var(--gold)]/50"
              data-testid="company-name-input"
            />
            <div className="flex gap-3">
              <button
                onClick={handleSaveCompanyInfo}
                disabled={saving}
                className="flex-1 px-4 py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
                data-testid="save-company-btn"
              >
                {saving ? 'Saving...' : 'Continue'}
              </button>
              <button
                onClick={handleSkip}
                className="px-4 py-2.5 text-white/40 hover:text-white transition-colors"
                data-testid="skip-btn"
              >
                Skip
              </button>
            </div>
          </div>
        )}

        {/* Step 2: First Action */}
        {step === 2 && (
          <div>
            <h2 className="text-xl font-bold text-white mb-2">What would you like to do first?</h2>
            <p className="text-white/50 mb-6">You can always do these later.</p>
            <div className="space-y-3 mb-6">
              <button
                onClick={handleFinish}
                className="w-full px-4 py-3 text-left border border-white/10 rounded-lg hover:border-[var(--gold)]/30 hover:bg-white/5 transition-colors"
                data-testid="create-proposal-btn"
              >
                <span className="font-medium text-white">Create your first proposal</span>
                <p className="text-sm text-white/40">Generate an AI-powered proposal in minutes</p>
              </button>
              <button
                onClick={handleFinish}
                className="w-full px-4 py-3 text-left border border-white/10 rounded-lg hover:border-[var(--gold)]/30 hover:bg-white/5 transition-colors"
              >
                <span className="font-medium text-white">Explore the dashboard</span>
                <p className="text-sm text-white/40">Browse features and set up your workspace</p>
              </button>
            </div>
            <button
              onClick={handleSkip}
              className="w-full px-4 py-2.5 text-white/40 hover:text-white transition-colors"
              data-testid="skip-btn"
            >
              Skip
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
