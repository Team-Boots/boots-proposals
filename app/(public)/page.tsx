'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase';
import Link from 'next/link';
import BootsLogo from '@/components/BootsLogo';
import ScrollReveal from '@/components/landing/ScrollReveal';
import DemoOrchestrator from '@/components/landing/DemoOrchestrator';
import SalesChat from '@/components/landing/SalesChat';
import type { DemoType } from '@/components/landing/DemoOrchestrator';

// ─── Stat counter that animates on scroll ───────────────────────
function AnimatedStat({ value, label }: { value: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.unobserve(el); } },
      { threshold: 0.3 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={ref} className={`text-center transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}>
      <div className="text-3xl md:text-4xl font-extrabold text-[var(--gold)]">{value}</div>
      <div className="text-xs text-white/50 mt-1 uppercase tracking-wider font-semibold">{label}</div>
    </div>
  );
}

// ─── Landing Page ───────────────────────────────────────────────
export default function LandingPage() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [activeDemo, setActiveDemo] = useState<DemoType>('idle');
  const [mobileView, setMobileView] = useState<'chat' | 'demo'>('chat');

  useEffect(() => {
    const supabase = createBrowserClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        router.replace('/proposals');
      } else {
        setChecked(true);
      }
    });
  }, [router]);

  if (!checked) return null;

  return (
    <>
      {/* ═══ SEO HERO STRIP ═══ */}
      <section className="bg-[var(--navy)] border-b border-white/10 py-6 md:py-8">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <span className="inline-block px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--gold)] bg-[var(--gold)]/10 border border-[var(--gold)]/20 rounded-full mb-4">
            Built by the team behind McHire and Paradox. Now for you.
          </span>
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-extrabold text-white leading-tight mb-3">
            Enterprise-grade AI. Small business price.
            <br className="hidden sm:block" />
            Built by someone who knows the difference.
          </h1>
          <p className="text-white/50 text-sm md:text-base max-w-2xl mx-auto">
            Proposals, contracts, and client intelligence &mdash; AI-generated in 60 seconds.
          </p>
        </div>
      </section>

      {/* ═══ SPLIT-SCREEN HERO ═══ */}
      <section className="h-[calc(100vh-120px)] flex flex-col lg:flex-row relative overflow-hidden">
        {/* Left: Demo Orchestrator */}
        <div
          className={`lg:w-1/2 bg-white flex-1 lg:flex-none ${
            mobileView === 'demo' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="w-full h-full p-6 lg:p-10 flex items-center justify-center">
            <div className="w-full max-w-lg h-[70vh] lg:h-[80vh]">
              <DemoOrchestrator activeDemo={activeDemo} />
            </div>
          </div>
        </div>

        {/* Right: Sales Chat */}
        <div
          className={`lg:w-1/2 bg-[var(--navy)] flex-1 lg:flex-none ${
            mobileView === 'chat' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="w-full h-full">
            <SalesChat onDemoTrigger={setActiveDemo} />
          </div>
        </div>

        {/* Mobile toggle bar */}
        <div className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
          <div className="bg-[var(--navy)] border border-white/20 rounded-full p-1 shadow-xl flex">
            <button
              onClick={() => setMobileView('chat')}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                mobileView === 'chat'
                  ? 'bg-[var(--gold)] text-[var(--navy)]'
                  : 'text-white/60'
              }`}
            >
              Chat with Boots
            </button>
            <button
              onClick={() => setMobileView('demo')}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                mobileView === 'demo'
                  ? 'bg-[var(--gold)] text-[var(--navy)]'
                  : 'text-white/60'
              }`}
            >
              Watch the magic
            </button>
          </div>
        </div>
      </section>

      {/* ═══ FOUNDER QUOTE ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/10 py-20 md:py-28">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <ScrollReveal>
            <p className="text-2xl md:text-3xl font-bold text-white leading-relaxed">
              &ldquo;Built by someone who&apos;s done it at scale. Priced for someone who hasn&apos;t.&rdquo;
            </p>
            <p className="mt-6 text-white/40 text-sm uppercase tracking-wider font-semibold">
              &mdash; Damara, Founder
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ STATS ROW ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/5 py-16">
        <div className="max-w-4xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <AnimatedStat value="60s" label="Per proposal" />
            <AnimatedStat value="$26K" label="Recovered yearly" />
            <AnimatedStat value="10hrs" label="Saved per week" />
            <AnimatedStat value="$29" label="Per month" />
          </div>
        </div>
      </section>

      {/* ═══ PRICING PREVIEW ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/5 py-20 md:py-28">
        <div className="max-w-4xl mx-auto px-6">
          <ScrollReveal>
            <h2 className="text-3xl font-extrabold text-white text-center mb-3">
              Simple pricing
            </h2>
            <p className="text-white/50 text-center mb-10">
              Start free. Upgrade when you&apos;re ready.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto">
            {/* Free */}
            <ScrollReveal>
              <div className="bg-white/5 rounded-xl border border-white/10 p-6">
                <div className="text-sm font-bold text-white/40 uppercase tracking-wider mb-2">Free</div>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-4xl font-extrabold text-white">$0</span>
                  <span className="text-white/40 text-sm">/mo</span>
                </div>
                <ul className="space-y-2 text-sm text-white/60 mb-6">
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> 3 AI proposals/month</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> 1 team member</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> PDF export</li>
                </ul>
                <Link
                  href="/signup"
                  className="block text-center w-full py-2.5 border border-white/20 text-white font-bold rounded-lg hover:border-[var(--gold)] hover:text-[var(--gold)] transition-colors text-sm"
                >
                  Get Started
                </Link>
              </div>
            </ScrollReveal>

            {/* Starter */}
            <ScrollReveal delay={100}>
              <div className="bg-white/5 rounded-xl border-2 border-[var(--gold)] p-6 relative">
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-[var(--gold)] text-[var(--navy)] text-[10px] font-bold rounded-full uppercase tracking-wider">
                  Most Popular
                </div>
                <div className="text-sm font-bold text-[var(--gold)] uppercase tracking-wider mb-2">Starter</div>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-4xl font-extrabold text-white">$29</span>
                  <span className="text-white/40 text-sm">/mo</span>
                </div>
                <ul className="space-y-2 text-sm text-white/60 mb-6">
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> Unlimited proposals</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> 5 team members</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> AI Brain memory</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> Custom branding</li>
                </ul>
                <Link
                  href="/signup?plan=starter"
                  className="block text-center w-full py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-sm"
                >
                  Start Free Trial
                </Link>
              </div>
            </ScrollReveal>
          </div>

          <p className="text-center mt-6">
            <Link href="/pricing" className="text-sm font-semibold text-[var(--gold)] hover:underline">
              See all plans &rarr;
            </Link>
          </p>
        </div>
      </section>

      {/* ═══ FINAL CTA ═══ */}
      <section className="relative bg-[var(--navy)] border-t border-white/5 py-20 md:py-28 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 100%, rgba(247,184,68,0.08) 0%, transparent 50%)' }} />

        <div className="relative z-10 max-w-3xl mx-auto px-6 text-center">
          <ScrollReveal>
            <BootsLogo size="xl" variant="light" className="mb-6" />
            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4">
              Stop writing proposals.<br />Start closing deals.
            </h2>
            <p className="text-white/50 mb-8 max-w-lg mx-auto">
              Enterprise-grade AI. Small business price. Built by someone who knows the difference.
            </p>
            <Link
              href="/signup"
              className="inline-block px-10 py-4 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-lg shadow-lg hover:shadow-xl"
            >
              Start Free &mdash; No Credit Card
            </Link>
            <p className="mt-4 text-xs text-white/30">
              3 free AI proposals every month. Upgrade anytime.
            </p>
          </ScrollReveal>
        </div>
      </section>
    </>
  );
}
