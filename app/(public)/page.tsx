'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@/lib/supabase';
import Link from 'next/link';
import BootsLogo from '@/components/BootsLogo';
import ScrollReveal from '@/components/landing/ScrollReveal';
import DemoOrchestrator from '@/components/landing/DemoOrchestrator';
import SalesChat from '@/components/landing/SalesChat';
import LighthouseScore from '@/components/landing/LighthouseScore';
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
      <div className="text-xs text-gray-400 mt-1 uppercase tracking-wider font-semibold">{label}</div>
    </div>
  );
}

// ─── Feature Card ───────────────────────────────────────────────
function FeatureCard({ title, description, icon }: { title: string; description: string; icon: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm hover:shadow-md transition-shadow">
      <div className="w-12 h-12 rounded-xl bg-[var(--gold)]/10 flex items-center justify-center mb-5 text-[var(--gold)]">
        {icon}
      </div>
      <h3 className="text-lg font-bold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-500 text-sm leading-relaxed">{description}</p>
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
      {/* ═══ HERO SECTION ═══ */}
      <section className="bg-white py-16 md:py-24">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <span className="inline-block px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--gold)] bg-[var(--gold)]/10 border border-[var(--gold)]/20 rounded-full mb-6">
            Now in Beta: Multi-Agent Workflows
          </span>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-gray-900 leading-tight mb-5">
            Stop writing proposals.
            <br />
            Start closing deals.
          </h1>
          <p className="text-gray-500 text-base md:text-lg max-w-2xl mx-auto mb-8">
            Upload notes, chat with Boots, or let our AI agents orchestrate your entire proposal and contract workflow in real-time.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto">
            <Link
              href="/signup"
              className="w-full sm:w-auto px-8 py-3.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-base shadow-md hover:shadow-lg"
            >
              Start Free
            </Link>
            <Link
              href="/pricing"
              className="w-full sm:w-auto px-8 py-3.5 border border-gray-300 text-gray-700 font-semibold rounded-lg hover:border-[var(--gold)] hover:text-[var(--gold)] transition-colors text-base"
            >
              See Pricing
            </Link>
          </div>
          <p className="mt-4 text-xs text-gray-400">
            No credit card required. 3 free proposals every month.
          </p>
        </div>
      </section>

      {/* ═══ DEMO SECTION ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/5 py-16 md:py-20">
        <div className="max-w-6xl mx-auto px-6">
          <ScrollReveal>
            <h2 className="text-2xl md:text-3xl font-extrabold text-white text-center mb-3">
              Watch your system settings come to life
            </h2>
            <p className="text-white/50 text-center mb-10 max-w-xl mx-auto">
              Our AI agents work together in real-time to research, draft, and refine your brand.
            </p>
          </ScrollReveal>

          <div className="flex flex-col lg:flex-row items-center gap-8">
            {/* Demo Orchestrator */}
            <div
              className={`lg:w-1/2 ${
                mobileView === 'demo' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-4 h-[500px] lg:h-[550px]">
                <DemoOrchestrator activeDemo={activeDemo} />
              </div>
            </div>

            {/* Sales Chat */}
            <div
              className={`lg:w-1/2 w-full ${
                mobileView === 'chat' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="bg-[var(--navy)] rounded-2xl shadow-lg overflow-hidden h-[500px] lg:h-[550px]">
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
                  Chat
                </button>
                <button
                  onClick={() => setMobileView('demo')}
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                    mobileView === 'demo'
                      ? 'bg-[var(--gold)] text-[var(--navy)]'
                      : 'text-white/60'
                  }`}
                >
                  Watch Agents
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ THREE-COLUMN FEATURE CARDS ═══ */}
      <section className="bg-white py-16 md:py-20">
        <div className="max-w-6xl mx-auto px-6">
          <ScrollReveal>
            <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 text-center mb-3">
              Three ways to create proposals
            </h2>
            <p className="text-gray-500 text-center mb-12 max-w-xl mx-auto">
              However you work, Boots adapts to your process.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <ScrollReveal>
              <FeatureCard
                title="Notes to Proposal"
                description="Upload meeting notes or transcripts. Boots extracts key requirements and drafts a full proposal instantly."
                icon={
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                }
              />
            </ScrollReveal>
            <ScrollReveal delay={100}>
              <FeatureCard
                title="Chat to Proposal"
                description="Use our conversational interface to refine details, adjust tone, and finalize terms through natural dialogue."
                icon={
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                }
              />
            </ScrollReveal>
            <ScrollReveal delay={200}>
              <FeatureCard
                title="Agent Orchestration"
                description="Watch specialized agents collaborate in real-time. From research to legal review, the process is fully transparent."
                icon={
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                }
              />
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ═══ MAGIC ONBOARDING ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/5 py-16 md:py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <ScrollReveal>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4">
              Magic Onboarding
            </h2>
            <p className="text-white/60 text-base md:text-lg max-w-2xl mx-auto mb-12">
              Skip the 2-week setup. We pre-fill your settings so you can send your first proposal in <span className="text-[var(--gold)] font-bold">5 minutes</span>.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-3xl mx-auto">
            <ScrollReveal>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-4">
                  <span className="text-2xl font-extrabold text-[var(--gold)]">1</span>
                </div>
                <h3 className="font-bold text-white mb-1">Paste your website URL</h3>
                <p className="text-white/50 text-sm">Just your homepage — that&apos;s all we need.</p>
              </div>
            </ScrollReveal>
            <ScrollReveal delay={100}>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-4">
                  <span className="text-2xl font-extrabold text-[var(--gold)]">2</span>
                </div>
                <h3 className="font-bold text-white mb-1">Boots reads your business</h3>
                <p className="text-white/50 text-sm">AI agents extract your services, tone, and brand.</p>
              </div>
            </ScrollReveal>
            <ScrollReveal delay={200}>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-4">
                  <span className="text-2xl font-extrabold text-[var(--gold)]">3</span>
                </div>
                <h3 className="font-bold text-white mb-1">Send your first proposal</h3>
                <p className="text-white/50 text-sm">Your profile is ready. Start winning deals.</p>
              </div>
            </ScrollReveal>
          </div>

          <ScrollReveal delay={300}>
            <div className="mt-12 max-w-3xl mx-auto">
              <video
                autoPlay
                muted
                loop
                playsInline
                className="w-full rounded-2xl shadow-lg border border-white/10"
              >
                <source src="https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/onboarding-demo.mp4" type="video/mp4" />
              </video>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ NOTES TO CONTRACT IN 60 SECONDS ═══ */}
      <section className="bg-white py-16 md:py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <ScrollReveal>
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4">
              Notes to Contract in 60 Seconds
            </h2>
            <p className="text-gray-500 text-base md:text-lg max-w-2xl mx-auto mb-6">
              The #1 constraint in B2B sales is administrative bloat. Boots eliminates it.
            </p>
            <p className="text-gray-600 text-base max-w-2xl mx-auto">
              From rough notes to branded proposals and contracts — matching <span className="text-[var(--gold)] font-bold">YOUR</span> brand voice, your formatting, your style. No templates. No copy-paste.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={100}>
            <div className="mt-12 flex flex-col md:flex-row items-center justify-center gap-4 md:gap-6">
              <div className="flex items-center gap-3 bg-white rounded-xl border border-gray-200 px-5 py-4 shadow-sm">
                <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center">
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </div>
                <span className="font-semibold text-gray-900 text-sm">Notes</span>
              </div>
              <svg className="w-5 h-5 text-[var(--gold)] rotate-90 md:rotate-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
              <div className="flex items-center gap-3 bg-white rounded-xl border border-gray-200 px-5 py-4 shadow-sm">
                <div className="w-10 h-10 rounded-lg bg-[var(--gold)]/10 flex items-center justify-center">
                  <svg className="w-5 h-5 text-[var(--gold)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <span className="font-semibold text-gray-900 text-sm">Proposal</span>
              </div>
              <svg className="w-5 h-5 text-[var(--gold)] rotate-90 md:rotate-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
              <div className="flex items-center gap-3 bg-white rounded-xl border border-gray-200 px-5 py-4 shadow-sm">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center">
                  <svg className="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <span className="font-semibold text-gray-900 text-sm">Contract</span>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ TEMPLATE BUILDER ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/5 py-16 md:py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <ScrollReveal>
            <p className="text-[var(--gold)] text-sm uppercase tracking-wider font-semibold mb-3">
              New
            </p>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4">
              AI Template Builder
            </h2>
            <p className="text-white/60 text-base md:text-lg max-w-2xl mx-auto mb-12">
              Not a library of blanks. Boots reads your business intelligence — your services, your industry, your past wins — and builds templates that already know your voice.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-3xl mx-auto">
            <ScrollReveal>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-4">
                  <svg className="w-6 h-6 text-[var(--gold)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="font-bold text-white mb-1">Chat with Boots</h3>
                <p className="text-white/50 text-sm">Describe what you need. Boots recommends the right template type for your industry.</p>
              </div>
            </ScrollReveal>
            <ScrollReveal delay={100}>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-4">
                  <svg className="w-6 h-6 text-[var(--gold)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                </div>
                <h3 className="font-bold text-white mb-1">Brain-powered sections</h3>
                <p className="text-white/50 text-sm">AI pre-fills sections based on your business profile — not generic placeholders.</p>
              </div>
            </ScrollReveal>
            <ScrollReveal delay={200}>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-4">
                  <svg className="w-6 h-6 text-[var(--gold)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </div>
                <h3 className="font-bold text-white mb-1">Reuse instantly</h3>
                <p className="text-white/50 text-sm">Save once, generate proposals and contracts from your templates in seconds.</p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ═══ ULTIMATE WORKFLOW SECTION ═══ */}
      <section className="bg-white py-16 md:py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex flex-col lg:flex-row items-center gap-12">
            {/* Left: Copy + Bullets */}
            <div className="lg:w-1/2">
              <ScrollReveal>
                <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 leading-tight mb-6">
                  The ultimate workflow for winning deals.
                </h2>
                <ul className="space-y-4 mb-8">
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--gold)] text-xl mt-0.5">&#10003;</span>
                    <div>
                      <span className="font-semibold text-gray-900">Real-time collaboration</span>
                      <p className="text-gray-500 text-sm">Watch AI agents work together on your proposals live.</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--gold)] text-xl mt-0.5">&#10003;</span>
                    <div>
                      <span className="font-semibold text-gray-900">Multi-modal inputs</span>
                      <p className="text-gray-500 text-sm">Upload docs, paste notes, or chat — whatever works for you.</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-[var(--gold)] text-xl mt-0.5">&#10003;</span>
                    <div>
                      <span className="font-semibold text-gray-900">Enterprise security</span>
                      <p className="text-gray-500 text-sm">SOC 2-ready architecture with row-level data isolation.</p>
                    </div>
                  </li>
                </ul>
                <Link
                  href="/pricing"
                  className="inline-flex items-center text-[var(--gold)] font-semibold hover:underline"
                >
                  Explore All Features
                  <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              </ScrollReveal>
            </div>

            {/* Right: Analyzing Image */}
            <div className="lg:w-1/2 w-full">
              <div className="bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden" style={{ aspectRatio: '16/10' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/analyzaing.png"
                  alt="AI proposal analysis in progress"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ PROPOSAL DEMO — Notes to Proposal ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/5 py-16 md:py-20">
        <div className="max-w-4xl mx-auto px-6">
          <ScrollReveal>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white text-center mb-3">
              Watch your notes turn into proposals in seconds
            </h2>
            <p className="text-white/50 text-center mb-12 max-w-xl mx-auto">
              Just tell Boots about your project. The rest happens automatically.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={100}>
            <div className="max-w-3xl mx-auto">
              <video
                autoPlay
                muted
                loop
                playsInline
                className="w-full rounded-2xl shadow-lg border border-white/10"
              >
                <source src="https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/hero-demo.mp4" type="video/mp4" />
              </video>
            </div>
          </ScrollReveal>

          {/* CTA */}
          <ScrollReveal delay={200}>
            <div className="text-center mt-10">
              <Link
                href="/signup"
                className="inline-block px-8 py-3.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-base shadow-md hover:shadow-lg"
              >
                Try It Free — No Credit Card
              </Link>
              <p className="mt-3 text-xs text-white/30">
                3 free proposals every month. Upgrade anytime.
              </p>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ LIGHTHOUSE SCORE — Trust Signal ═══ */}
      <LighthouseScore />

      {/* ═══ FOUNDER QUOTE ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/5 py-20 md:py-28">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <ScrollReveal>
            <p className="text-2xl md:text-3xl font-bold text-white leading-relaxed">
              &ldquo;Built by someone who&apos;s done it at scale. Priced for someone who hasn&apos;t.&rdquo;
            </p>
            <p className="mt-6 text-[#F7B844] text-sm uppercase tracking-wider font-semibold">
              &mdash; Damara, Founder
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ STATS ROW ═══ */}
      <section className="bg-white py-16">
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
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> Magic onboarding</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> Chat, notes, or agent modes</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> PDF export (watermark)</li>
                </ul>
                <Link
                  href="/signup"
                  className="block text-center w-full py-2.5 bg-[#F7B844] text-[var(--navy)] font-bold rounded-lg hover:brightness-95 transition-all text-sm"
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
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> 25 AI proposals/month</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> 3 team members</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> Custom branding</li>
                  <li className="flex items-center gap-2"><span className="text-[var(--gold)]">&#10003;</span> Public sharing</li>
                </ul>
                <Link
                  href="/signup?plan=starter"
                  className="block text-center w-full py-2.5 bg-[#F7B844] text-[var(--navy)] font-bold rounded-lg hover:brightness-95 transition-all text-sm"
                >
                  Upgrade Now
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
      <section className="relative bg-white py-20 md:py-28 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at 50% 100%, rgba(247,184,68,0.06) 0%, transparent 50%)' }} />

        <div className="relative z-10 max-w-3xl mx-auto px-6 text-center">
          <ScrollReveal>
            <BootsLogo size="xl" variant="dark" className="mb-6" />
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4">
              Ready to close more deals?
            </h2>
            <p className="text-gray-500 mb-8 max-w-lg mx-auto">
              Enterprise-grade AI. Small business price. Built by someone who knows the difference.
            </p>
            <Link
              href="/signup"
              className="inline-block px-10 py-4 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-lg shadow-lg hover:shadow-xl"
            >
              Start Free &mdash; No Credit Card
            </Link>
            <p className="mt-4 text-xs text-gray-400">
              3 free AI proposals every month. Upgrade anytime.
            </p>
          </ScrollReveal>
        </div>
      </section>
    </>
  );
}
