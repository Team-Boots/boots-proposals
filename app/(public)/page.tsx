import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import BootsLogo from '@/components/BootsLogo';
import ScrollReveal from '@/components/landing/ScrollReveal';
import SessionRedirect from '@/components/landing/SessionRedirect';
import HeroBootsCard from '@/components/landing/HeroBootsCard';
import PipelineStrip from '@/components/landing/PipelineStrip';
import IntegrationsRow from '@/components/landing/IntegrationsRow';
import {
  DemoChatSection,
  AnimatedStat,
  LighthouseScore,
} from '@/components/landing/DeferredSections';

export const metadata: Metadata = {
  title: 'Boots AI — Research Your Buyer Before You Pitch Them.',
  description:
    'Boots researches your buyer, scores and sources every finding, and waits for your approval before it shapes the proposal — then sign and collect the deposit on one link. Evidence-controlled pre-sale intelligence for service businesses.',
  alternates: { canonical: 'https://agentboots.ai/' },
  keywords: [
    'client intelligence',
    'pre-sale intelligence',
    'evidence-controlled AI',
    'buyer research',
    'AI proposals',
    'proposal pipeline',
    'AI proposal generator',
    'Stripe proposal payments',
    'HubSpot proposal integration',
    'QuickBooks invoice automation',
    'AI sales workflow',
    'Business Brain',
    'AI Workforce',
    'Sign and Pay',
    'Magic Onboarding',
  ],
  openGraph: {
    title: 'Boots AI — Research Your Buyer Before You Pitch Them.',
    description:
      'Boots researches your buyer, scores every finding, and waits for your approval before it writes the proposal — then sign and collect on one link.',
    url: 'https://agentboots.ai/',
    siteName: 'Boots On The Ground AI',
    images: [{ url: 'https://agentboots.ai/og-image.png', width: 1200, height: 630 }],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Boots AI — Research Your Buyer Before You Pitch Them.',
    description: 'Research your buyer. Approve the AI. Then sign and collect on one link.',
    images: ['https://agentboots.ai/og-image.png'],
  },
};

export default function LandingPage() {
  return (
    <>
      <SessionRedirect />

      {/* ═══ HERO — Boots character + CTAs ═══ */}
      <section className="bg-white pt-12 pb-16 md:pt-16 md:pb-20">
        <div className="max-w-3xl mx-auto px-6">
          <span className="inline-block px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--gold-dark)] bg-[var(--gold)]/10 border border-[var(--gold)]/20 rounded-full mb-5">
            Meet Agent Boots
          </span>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-gray-900 leading-[1.05] tracking-tight mb-6">
            Stop{' '}
            <span className="relative inline-block">
              <span className="text-gray-400 line-through decoration-[#FF6B6B] decoration-[3px] [text-decoration-skip-ink:none]">
                guessing
              </span>
            </span>{' '}
            about your buyer.<br />
            Boots researches them — and{' '}
            <span className="text-[var(--gold-dark)]">asks before it acts.</span>
          </h1>

          <HeroBootsCard />

          <p className="mt-6 text-gray-600 text-base leading-relaxed">
            Pre-sale intelligence with a confidence score and a source on every finding. You approve what&apos;s true, reject what&apos;s not, and only approved intel writes the proposal. Then the buyer signs and pays on one link.
          </p>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <Link
              href="/signup"
              className="px-7 py-3.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-base shadow-md hover:shadow-lg text-center"
            >
              Start Free
            </Link>
            <Link
              href="/pricing"
              className="px-7 py-3.5 border border-gray-300 text-gray-700 font-semibold rounded-lg hover:border-[var(--gold)] hover:text-[var(--gold-dark)] transition-colors text-base text-center"
            >
              See Pricing
            </Link>
          </div>
          <p className="mt-3 text-xs text-gray-500">
            No credit card required. 3 free proposals every month.
          </p>
        </div>
      </section>

      {/* ═══ CLIENT INTELLIGENCE — Lead differentiator ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/5 py-16 md:py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <ScrollReveal>
            <p className="text-[var(--gold)] text-sm uppercase tracking-wider font-semibold mb-3">
              Before the proposal
            </p>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4">
              The intelligence layer that runs before the proposal
            </h2>
            <p className="text-white/60 text-base md:text-lg max-w-2xl mx-auto mb-10">
              Most AI tools start writing the moment you hit go. Boots starts by researching your buyer. Paste a prospect&apos;s website and Boots reads it for you — pulling their company profile, services, audience, differentiator, voice, pain signals, and buying context. Then it does the thing other tools skip: it shows you what it found, where it found it, and how sure it is. Nothing it learns touches your proposal until you say so.
            </p>
          </ScrollReveal>
          <ScrollReveal delay={100}>
            <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
              {['Company profile', 'Services & audience', 'Differentiator', 'Voice & tone', 'Pain signals', 'Buying context'].map((chip) => (
                <span
                  key={chip}
                  className="px-3 py-1.5 text-sm font-medium text-white/70 bg-white/5 border border-white/10 rounded-full"
                >
                  {chip}
                </span>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ═══ EVIDENCE + CONFIDENCE ═══ */}
      <section className="bg-white py-16 md:py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <ScrollReveal>
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4">
              Every finding has a source and a confidence score
            </h2>
            <p className="text-gray-500 text-base md:text-lg max-w-2xl mx-auto mb-12">
              Boots doesn&apos;t ask you to trust a black box. Each finding comes with a confidence badge and the source it came from — so you can act on the strong signals and throw out the weak ones.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-3xl mx-auto">
            <ScrollReveal>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-[var(--gold)]/10 flex items-center justify-center mb-4">
                  <svg className="w-6 h-6 text-[var(--gold)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.6 9h16.8M3.6 15h16.8M12 3a15 15 0 010 18 15 15 0 010-18z" />
                  </svg>
                </div>
                <h3 className="font-bold text-gray-900 mb-1">A source on every finding</h3>
                <p className="text-gray-500 text-sm">Website, your meeting notes, or research — you always see where it came from.</p>
              </div>
            </ScrollReveal>
            <ScrollReveal delay={100}>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-[var(--gold)]/10 flex items-center justify-center mb-4">
                  <svg className="w-6 h-6 text-[var(--gold)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <h3 className="font-bold text-gray-900 mb-1">A confidence score</h3>
                <div className="flex items-center justify-center gap-1.5 mb-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-red-100 text-red-600">Low</span>
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-100 text-amber-600">Medium</span>
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-emerald-100 text-emerald-600">High</span>
                </div>
                <p className="text-gray-500 text-sm">Scored from source trust and consistency, so weak signals can&apos;t sneak through.</p>
              </div>
            </ScrollReveal>
            <ScrollReveal delay={200}>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-[var(--gold)]/10 flex items-center justify-center mb-4">
                  <svg className="w-6 h-6 text-[var(--gold)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </div>
                <h3 className="font-bold text-gray-900 mb-1">See why it believes it</h3>
                <p className="text-gray-500 text-sm">The evidence behind each finding is shown inline, never hidden.</p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ═══ HUMAN APPROVAL GATE ═══ */}
      <section className="bg-[var(--navy)] border-t border-white/5 py-16 md:py-20">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <ScrollReveal>
            <p className="text-[var(--gold)] text-sm uppercase tracking-wider font-semibold mb-3">
              You stay in control
            </p>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-4">
              You approve the intelligence. Only approved intel writes the proposal.
            </h2>
            <p className="text-white/60 text-base md:text-lg max-w-2xl mx-auto mb-12">
              Approve the findings that are right. Reject the ones that aren&apos;t. Boots waits until you&apos;ve decided on every finding before it commits anything — it&apos;s AI that asks permission instead of assuming it has it.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-3xl mx-auto">
            <ScrollReveal>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-4">
                  <span className="text-2xl font-extrabold text-[var(--gold)]">1</span>
                </div>
                <h3 className="font-bold text-white mb-1">Approve or reject each finding</h3>
                <p className="text-white/50 text-sm">Decide finding by finding — or approve all the strong ones at once.</p>
              </div>
            </ScrollReveal>
            <ScrollReveal delay={100}>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-4">
                  <span className="text-2xl font-extrabold text-[var(--gold)]">2</span>
                </div>
                <h3 className="font-bold text-white mb-1">Only approved intel enters memory</h3>
                <p className="text-white/50 text-sm">Rejected insights are dropped. Approved ones become permanent client memory.</p>
              </div>
            </ScrollReveal>
            <ScrollReveal delay={200}>
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-full bg-white/5 flex items-center justify-center mb-4">
                  <span className="text-2xl font-extrabold text-[var(--gold)]">3</span>
                </div>
                <h3 className="font-bold text-white mb-1">Only that memory writes the proposal</h3>
                <p className="text-white/50 text-sm">Generation draws from approved memory — never raw, unreviewed guesses.</p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ═══ DEMO SECTION ═══ */}
      <section className="bg-[var(--gold)] border-t border-white/5 py-16 md:py-20">
        <div className="max-w-6xl mx-auto px-6">
          <ScrollReveal>
            <h2 className="text-2xl md:text-3xl font-extrabold text-black text-center mb-3">
              Watch your system settings come to life
            </h2>
            <p className="text-black/50 text-center mb-10 max-w-xl mx-auto">
              Our AI agents work together in real-time to research, draft, and refine your brand.
            </p>
          </ScrollReveal>

          <DemoChatSection />
        </div>
      </section>

      {/* ═══ PROPOSAL PIPELINE STRIP ═══ */}
      <section className="bg-gray-50 py-16 md:py-20 border-t border-gray-200">
        <div className="max-w-6xl mx-auto px-6">
          <ScrollReveal>
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[var(--gold-dark)] text-center mb-3">
              The Proposal Pipeline
            </p>
            <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 text-center mb-3">
              From AI draft to signed deposit
            </h2>
            <p className="text-gray-500 text-center mb-10 max-w-xl mx-auto">
              One link replaces six tools — Docs, decks, e-sign, deposits, and CRM.
            </p>
          </ScrollReveal>
          <ScrollReveal delay={100}>
            <PipelineStrip />
          </ScrollReveal>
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
                preload="none"
                aria-label="Demo video showing the Boots magic onboarding flow from website URL to first proposal"
                className="w-full rounded-2xl shadow-lg border border-white/10"
              >
                <source src="https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/onboarding-demo.mp4" type="video/mp4" />
                <track
                  kind="captions"
                  src="https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/onboarding-demo-captions.vtt"
                  srcLang="en"
                  label="English captions"
                  default
                />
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

            <div className="lg:w-1/2 w-full">
              <div className="relative bg-white rounded-2xl shadow-lg border border-gray-200 overflow-hidden" style={{ aspectRatio: '16/10' }}>
                <Image
                  src="https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/analyzing.png"
                  fill
                  className="object-cover"
                  alt="AI proposal analysis in progress"
                  sizes="(max-width: 768px) 100vw, 50vw"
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
                preload="none"
                aria-label="Product demo showing how project notes are turned into a proposal in seconds"
                className="w-full rounded-2xl shadow-lg border border-white/10"
              >
                <source src="https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/hero-demo.mp4" type="video/mp4" />
                <track
                  kind="captions"
                  srcLang="en"
                  label="English captions"
                  src="https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/hero-demo.en.vtt"
                  default
                />
              </video>
            </div>
          </ScrollReveal>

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

      {/* ═══ INTEGRATIONS ROW (full-width) ═══ */}
      <section className="bg-white py-16 md:py-20 border-t border-gray-100">
        <div className="max-w-6xl mx-auto px-6">
          <ScrollReveal>
            <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 text-center mb-3">
              Native integrations
            </h2>
            <p className="text-gray-500 text-center mb-10 max-w-xl mx-auto">
              Boots talks to the tools you already pay for — payments, CRM, docs, and books.
            </p>
          </ScrollReveal>
          <ScrollReveal delay={100}>
            <IntegrationsRow variant="full" />
          </ScrollReveal>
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

      {/* ═══ ROADMAP / COMING SOON ═══ */}
      <section className="bg-gray-50 border-t border-gray-200 py-16 md:py-20">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <ScrollReveal>
            <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-gray-200 text-gray-500 mb-4 tracking-wider">
              Coming soon
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4">
              Close the loop and measure the wins
            </h2>
            <p className="text-gray-500 text-base md:text-lg max-w-2xl mx-auto mb-10">
              Here&apos;s what we&apos;re building next. We&apos;ll mark each one live the day it ships — and not before.
            </p>
          </ScrollReveal>
          <ScrollReveal delay={100}>
            <ul className="space-y-3 text-left max-w-xl mx-auto">
              {[
                ['Standalone contract signing & deposits', 'Signing and deposits already work on the proposal link today — standalone contracts are next.'],
                ['Automated client onboarding', 'Post-deal kickoff and handoff, triggered the moment a deposit clears.'],
                ['Revenue & lifecycle analytics', 'Proposal-to-sign funnels, deposit conversion by type, revenue per client and source, time-to-close, renewals, and AI-quality-vs-edit rates.'],
              ].map(([title, desc]) => (
                <li key={title} className="flex items-start gap-3 bg-white rounded-xl border border-gray-200 px-5 py-4">
                  <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 mt-0.5 shrink-0">
                    Soon
                  </span>
                  <div>
                    <span className="font-semibold text-gray-900 text-sm">{title}</span>
                    <p className="text-gray-500 text-sm">{desc}</p>
                  </div>
                </li>
              ))}
            </ul>
          </ScrollReveal>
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
