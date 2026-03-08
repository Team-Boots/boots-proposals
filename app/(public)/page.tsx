'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase';
import Link from 'next/link';
import BootsLogo from '@/components/BootsLogo';
import ScrollReveal from '@/components/landing/ScrollReveal';
import NumberedSection from '@/components/landing/NumberedSection';
import LandingDemoOrchestration from '@/components/landing/LandingDemoOrchestration';
import CompetitorComparison from '@/components/landing/CompetitorComparison';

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
interface SignupCount {
  count: number;
  limit: number;
  remaining: number;
  soldOut: boolean;
}

export default function LandingPage() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [signupData, setSignupData] = useState<SignupCount | null>(null);
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistStatus, setWaitlistStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');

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
        body: JSON.stringify({ email: waitlistEmail, source: 'landing' }),
      });
      setWaitlistStatus(res.ok ? 'success' : 'error');
    } catch {
      setWaitlistStatus('error');
    }
  }

  if (!checked) return null;

  return (
    <>
      {/* ═══ HERO ═══ */}
      <section className="relative min-h-screen flex items-center justify-center bg-[var(--navy)] overflow-hidden">
        {/* Subtle radial gradient */}
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 30%, rgba(247,184,68,0.06) 0%, transparent 60%)' }} />

        <div className="relative z-10 max-w-4xl mx-auto px-6 text-center pt-24 pb-20">
          {/* Pill badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--gold)]/10 border border-[var(--gold)]/20 text-[var(--gold)] text-xs font-bold uppercase tracking-wider mb-8">
            Built by the team behind McHire and Paradox. Now for you.
          </div>

          {/* Headline */}
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold text-white leading-[1.1] tracking-tight">
            Proposals in
            <br />
            <span className="text-[var(--gold)]">60 seconds</span>
          </h1>

          <p className="mt-6 text-lg md:text-xl text-white/60 max-w-2xl mx-auto leading-relaxed">
            Proposals, contracts, and client intelligence &mdash; AI-generated in 60 seconds.
            With the security infrastructure your enterprise competitors are paying millions for.
          </p>

          {/* CTAs */}
          <div className="mt-10 flex items-center justify-center gap-4 flex-wrap">
            <Link
              href="/signup"
              className="px-8 py-4 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 text-base"
            >
              Start Free
            </Link>
            <a
              href="#why-boots-is-different"
              className="px-8 py-4 border border-white/20 text-white font-bold rounded-lg hover:border-white/40 hover:bg-white/5 transition-all text-base"
            >
              See what&apos;s inside
            </a>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2">
          <div className="w-5 h-8 rounded-full border-2 border-white/20 flex items-start justify-center p-1">
            <div className="w-1 h-2 rounded-full bg-white/40 animate-bounce" />
          </div>
        </div>
      </section>

      {/* ═══ 01 — ORCHESTRATION ═══ */}
      <section id="orchestration" className="bg-[var(--navy)] py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <NumberedSection number="01" label="Orchestration">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <ScrollReveal direction="left">
                <LandingDemoOrchestration />
              </ScrollReveal>
              <ScrollReveal direction="right" delay={200}>
                <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4">
                  Four agents.<br />One proposal.
                </h2>
                <p className="text-white/50 leading-relaxed mb-6">
                  Boots doesn&apos;t just &ldquo;generate text.&rdquo; A dedicated team of AI agents researches
                  your client, develops strategy, writes every section, and reviews for quality &mdash;
                  all in under a minute.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { color: '#60A5FA', name: 'Researcher', desc: 'Gathers context' },
                    { color: '#A78BFA', name: 'Strategist', desc: 'Plans the approach' },
                    { color: '#34D399', name: 'Writer', desc: 'Crafts every word' },
                    { color: '#F7B844', name: 'Reviewer', desc: 'Quality check' },
                  ].map((a) => (
                    <div key={a.name} className="flex items-center gap-2 p-3 rounded-lg bg-white/5 border border-white/10">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: a.color }} />
                      <div>
                        <span className="text-xs font-bold text-white">{a.name}</span>
                        <p className="text-[10px] text-white/40">{a.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollReveal>
            </div>
          </NumberedSection>
        </div>
      </section>

      {/* ═══ 02 — ZERO SETUP ═══ */}
      <section className="bg-[var(--navy)] py-20 md:py-28 border-t border-white/5">
        <div className="max-w-6xl mx-auto px-6">
          <NumberedSection number="02" label="Zero Setup">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <ScrollReveal>
                <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4">
                  Paste your website.<br />Start sending proposals.
                </h2>
                <p className="text-white/50 leading-relaxed mb-4">
                  No forms to fill out. No templates to configure. No &ldquo;programming instructions&rdquo;
                  to learn. Just paste your URL and Boots reads your website, extracts your services,
                  and learns your tone of voice &mdash; in about 30 seconds.
                </p>
                <p className="text-white/50 leading-relaxed">
                  Other tools make you spend your first hour on setup.
                  With Boots, you&apos;re sending proposals before the hour is up.
                </p>
              </ScrollReveal>
              <ScrollReveal delay={200}>
                {/* Magic Onboarding mockup */}
                <div className="space-y-3">
                  {/* Step 1: URL input */}
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-5 h-5 rounded-full bg-[var(--gold)] flex items-center justify-center">
                        <span className="text-[10px] font-bold text-[var(--navy)]">1</span>
                      </div>
                      <span className="text-xs font-bold text-white/60 uppercase tracking-wider">You paste your URL</span>
                    </div>
                    <div className="flex items-center gap-2 bg-white/5 border border-white/15 rounded-lg px-3 py-2.5">
                      <span className="text-white/30 text-sm">https://</span>
                      <span className="text-white text-sm">your-business.com</span>
                    </div>
                  </div>

                  {/* Step 2: AI scans */}
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-5 h-5 rounded-full bg-[var(--teal)] flex items-center justify-center">
                        <span className="text-[10px] font-bold text-[var(--navy)]">2</span>
                      </div>
                      <span className="text-xs font-bold text-white/60 uppercase tracking-wider">Boots reads your site</span>
                    </div>
                    <div className="space-y-1.5 font-mono text-xs">
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-400">&#10003;</span>
                        <span className="text-emerald-300/70">Extracted 4 services</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-400">&#10003;</span>
                        <span className="text-emerald-300/70">Learned tone: Professional, direct</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-400">&#10003;</span>
                        <span className="text-emerald-300/70">Identified differentiators</span>
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Ready */}
                  <div className="bg-[var(--gold)]/10 border border-[var(--gold)]/30 rounded-xl p-4">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full bg-[var(--gold)] flex items-center justify-center">
                        <span className="text-[10px] font-bold text-[var(--navy)]">3</span>
                      </div>
                      <span className="text-sm font-bold text-[var(--gold)]">Ready to send proposals</span>
                    </div>
                    <p className="text-xs text-white/40 mt-2 ml-7">
                      Review what Boots learned, tweak if needed, and you&apos;re done. No manuals. No training.
                    </p>
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </NumberedSection>
        </div>
      </section>

      {/* ═══ 03 — SPEED ═══ */}
      <section className="bg-[var(--apple-gray)] py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <NumberedSection number="03" label="Speed" dark={false}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <ScrollReveal>
                <h2 className="text-3xl md:text-4xl font-extrabold text-[var(--navy)] mb-4">
                  Save 10 hours a week.<br />Recover $26K a year.
                </h2>
                <p className="text-gray-600 leading-relaxed mb-4">
                  At $50/hour, 10 hours a week of proposal writing is $26,000 a year in lost billable revenue.
                  Boots gives you that time back &mdash; 60 seconds instead of 2-3 hours.
                </p>
                <p className="text-gray-600 leading-relaxed">
                  Respond the same day the client asks. Businesses that send proposals within 24 hours
                  dramatically increase their win rate. When proposals take 60 seconds, you respond before lunch.
                </p>
              </ScrollReveal>
              <ScrollReveal delay={200}>
                <CompetitorComparison />
              </ScrollReveal>
            </div>
          </NumberedSection>
        </div>
      </section>

      {/* ═══ 04 — BUILT FOR YOUR BUSINESS ═══ */}
      <section className="bg-[var(--navy)] py-20 md:py-28">
        <div className="max-w-6xl mx-auto px-6">
          <NumberedSection number="04" label="Your Business">
            <ScrollReveal>
              <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4 text-center">
                Everything you need.<br />Nothing you don&apos;t.
              </h2>
              <p className="text-white/50 text-center max-w-2xl mx-auto mb-10">
                Proposals that match your brand, your pricing, and your voice &mdash;
                ready to share as a link or PDF. Starting at $0/month.
              </p>
            </ScrollReveal>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Your Branding', desc: 'Logo, colors, voice' },
                { label: 'Team Access', desc: 'Invite your crew' },
                { label: 'PDF Export', desc: 'One-click download' },
                { label: 'Share Links', desc: 'Send to clients' },
                { label: 'Auto-Save', desc: 'Never lose work' },
                { label: 'Edit Anytime', desc: 'Revise on the fly' },
                { label: 'AI Brain', desc: 'Gets smarter over time' },
                { label: 'Free to Start', desc: 'No credit card' },
              ].map((item) => (
                <ScrollReveal key={item.label}>
                  <div className="bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-center">
                    <span className="text-xs font-bold text-white/70 uppercase tracking-wider block">{item.label}</span>
                    <span className="text-[10px] text-white/30 mt-0.5 block">{item.desc}</span>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </NumberedSection>
        </div>
      </section>

      {/* ═══ THE PROOF — FOUNDER CREDIBILITY ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/5 py-20 md:py-28">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <ScrollReveal>
            <p className="text-sm font-semibold text-[var(--gold)] uppercase tracking-wider mb-4">
              Why You Can Trust the Builder
            </p>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-6">
              Built by someone who&apos;s done it at scale.<br />Priced for someone who hasn&apos;t.
            </h2>
            <p className="text-white/60 text-lg max-w-2xl mx-auto leading-relaxed">
              I built the AI hiring system for 14,000 McDonald&apos;s restaurants. Then helped take an AI
              startup from Series A to a $400M acquisition by Workday. I know what enterprise AI
              infrastructure looks like, what it costs, and what it takes to get it right. I built Boots
              because small businesses deserve the same systems Fortune 500 companies use, without the
              six-figure contracts.
            </p>
            <p className="mt-4 text-white/40 text-sm">&mdash; Damara, Founder</p>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ WHY BOOTS IS DIFFERENT ═══ */}
      <section id="why-boots-is-different" className="bg-[var(--navy)] border-t border-white/5 py-20 md:py-28">
        <div className="max-w-4xl mx-auto px-6">
          <ScrollReveal>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white text-center mb-10">
              Why Boots Is Different
            </h2>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-8 md:p-10">
              <p className="text-white/60 leading-relaxed mb-4">
                Most AI tools look great in a video and fall apart when your data matters.
              </p>
              <p className="text-white/60 leading-relaxed mb-8">
                Boots was built differently. Every piece of the system &mdash; the AI generation pipeline,
                the data architecture, the access controls &mdash; was designed with the same standards
                applied at McDonald&apos;s scale and Paradox&apos;s growth stage.
              </p>
              <p className="text-white font-semibold mb-6">What that means for you:</p>
              <div className="space-y-5">
                {[
                  { title: "Your data never touches another business\u2019s account.", desc: 'Not architecturally possible.' },
                  { title: 'You control the AI.', desc: 'Three levels of control: your whole account, specific teams, individual jobs. AI acts when you say so.' },
                  { title: 'You have a complete record.', desc: 'Every AI action is logged. Every auth event is timestamped. If anything ever goes wrong, you know exactly what happened and when.' },
                  { title: 'Your team stays in their lane.', desc: "Owner, admin, member, viewer \u2014 roles that actually match how businesses work." },
                ].map((item) => (
                  <div key={item.title} className="flex gap-4">
                    <span className="text-[var(--gold)] mt-0.5 shrink-0">&#10003;</span>
                    <div>
                      <span className="font-bold text-white">{item.title}</span>
                      <span className="text-white/50"> {item.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-8 text-white/50 leading-relaxed border-t border-white/10 pt-6">
                This is not enterprise theater. This is the infrastructure small businesses have always
                needed and never had access to.
              </p>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ SOCIAL PROOF ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/5 py-20">
        <div className="max-w-4xl mx-auto px-6">
          <ScrollReveal>
            <div className="text-center mb-14">
              <p className="text-sm font-semibold text-[var(--gold)] uppercase tracking-wider mb-4">
                Trusted by Small Businesses
              </p>
              <p className="text-2xl md:text-3xl font-bold text-white max-w-lg mx-auto">
                &ldquo;We went from spending 3 hours on proposals to under 2 minutes.&rdquo;
              </p>
              <p className="mt-4 text-white/40 text-sm">
                &mdash; Toxicology Research Lab Director
              </p>
            </div>
          </ScrollReveal>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <AnimatedStat value="60s" label="Per proposal" />
            <AnimatedStat value="$26K" label="Recovered yearly" />
            <AnimatedStat value="10hrs" label="Saved per week" />
            <AnimatedStat value="$29" label="Per month" />
          </div>
        </div>
      </section>

      {/* ═══ PRICING PREVIEW ═══ */}
      <section className="bg-[var(--apple-gray)] py-20 md:py-28">
        <div className="max-w-4xl mx-auto px-6">
          <ScrollReveal>
            <h2 className="text-3xl font-extrabold text-[var(--navy)] text-center mb-3">
              Simple pricing
            </h2>
            <p className="text-gray-500 text-center mb-2">
              Start free. Upgrade when you&apos;re ready.
            </p>
            <div className="flex justify-center mb-10">
              {signupData?.soldOut ? (
                <span className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-gray-100 border border-gray-300 rounded-full text-xs font-bold text-gray-600 uppercase tracking-wide">
                  Launch pricing sold out — join waitlist below
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-red-50 border border-red-200 rounded-full text-xs font-bold text-red-700 uppercase tracking-wide">
                  <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                  {signupData
                    ? `${signupData.count} of ${signupData.limit} launch spots claimed`
                    : 'Launch pricing — limited spots available'}
                </span>
              )}
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto">
            {/* Free */}
            <ScrollReveal>
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <div className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Free</div>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-4xl font-extrabold text-[var(--navy)]">$0</span>
                  <span className="text-gray-400 text-sm">/mo</span>
                </div>
                <ul className="space-y-2 text-sm text-gray-600 mb-6">
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> 3 AI proposals/month</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> 1 team member</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> PDF export</li>
                </ul>
                <Link
                  href="/signup"
                  className="block text-center w-full py-2.5 border-2 border-gray-200 text-gray-700 font-bold rounded-lg hover:border-[var(--gold)] hover:text-[var(--gold-dark)] transition-colors text-sm"
                >
                  Get Started
                </Link>
              </div>
            </ScrollReveal>

            {/* Starter */}
            <ScrollReveal delay={100}>
              <div className="bg-white rounded-xl border-2 border-[var(--gold)] p-6 relative">
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-[var(--gold)] text-[var(--navy)] text-[10px] font-bold rounded-full uppercase tracking-wider">
                  Launch Price
                </div>
                <div className="text-sm font-bold text-[var(--gold-dark)] uppercase tracking-wider mb-2">Starter</div>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-4xl font-extrabold text-[var(--navy)]">$29</span>
                  <span className="text-gray-400 text-sm">/mo</span>
                </div>
                <ul className="space-y-2 text-sm text-gray-600 mb-6">
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> Unlimited proposals</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> 5 team members</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> AI Brain memory</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> Custom branding</li>
                </ul>
                {signupData?.soldOut ? (
                  <button
                    onClick={() => document.getElementById('waitlist-form')?.scrollIntoView({ behavior: 'smooth' })}
                    className="block text-center w-full py-2.5 bg-gray-200 text-gray-600 font-bold rounded-lg hover:bg-gray-300 transition-colors text-sm"
                  >
                    Join Waitlist
                  </button>
                ) : (
                  <Link
                    href="/signup?plan=starter"
                    className="block text-center w-full py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-sm"
                  >
                    Start Free Trial
                  </Link>
                )}
              </div>
            </ScrollReveal>
          </div>

          <p className="text-center mt-6">
            <Link href="/pricing" className="text-sm font-semibold text-[var(--gold-dark)] hover:underline">
              See all plans &rarr;
            </Link>
          </p>

          {signupData?.soldOut && (
            <div id="waitlist-form" className="mt-10 max-w-md mx-auto bg-white rounded-xl border border-gray-200 p-6 text-center">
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
          )}
        </div>
      </section>

      {/* ═══ FINAL CTA ═══ */}
      <section className="relative bg-[var(--navy)] py-20 md:py-28 overflow-hidden">
        {/* Subtle gold radial */}
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 100%, rgba(247,184,68,0.08) 0%, transparent 50%)' }} />

        <div className="relative z-10 max-w-3xl mx-auto px-6 text-center">
          <ScrollReveal>
            <BootsLogo size="xl" variant="light" className="mb-6" />
            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4">
              Your next proposal:<br />60 seconds, not 3 hours.
            </h2>
            <p className="text-white/50 mb-8 max-w-lg mx-auto">
              Stop losing deals to slow proposals. Start free &mdash; no credit card required.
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
