'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import ScrollReveal from '@/components/landing/ScrollReveal';

// ── Scenario Tabs Data ────────────────────────────────────────────────
const scenarios = [
  {
    id: 1,
    label: 'Scenario 1: Cold Prospect',
    bootsTitle: 'Real Estate Prospect Research',
    bootsSubtitle: 'Boots Agent Pipeline',
    bootsTime: '15 minutes',
    bootsSteps: [
      {
        role: '🔍 RESEARCHER',
        text: 'Scanned prospect website. Found: Luxury home staging service, 5+ years in business, avg home value $800k, primary service area Denver metro.',
      },
      {
        role: '💡 STRATEGIST',
        text: 'Mapped positioning: Premium niche, high-touch service model. Competitors focus on mid-market. Opportunity: emphasize luxury expertise and timeline.',
      },
      {
        role: '✍️ WRITER',
        text: 'Composed proposal: Executive summary, scope (3 staging packages), timeline (2-week turnaround), pricing ($5k-$12k), success case study included.',
      },
      {
        role: '✓ REVIEWER',
        text: 'Verified all claims against site data. Checked pricing against market comps. All links validated. Ready to send.',
      },
    ],
    tradTitle: 'Manual Research & Template',
    tradSubtitle: 'Traditional Approach',
    tradTime: '~3 hours',
    tradSteps: [
      {
        role: '👤 YOU: Research',
        text: 'Google the company. Check LinkedIn. Visit website. Read reviews. Piece together pain points. ~45 minutes of digging.',
      },
      {
        role: '👤 YOU: Find a template',
        text: "Browse PandaDoc library. Pick something close. Realize it's missing key sections. Decide to customize heavily. ~30 minutes.",
      },
      {
        role: '👤 YOU: Manual fill',
        text: 'Fill out 30+ fields. Copy/paste from research notes. Rewrite for tone. Fix formatting issues. ~90 minutes.',
      },
      {
        role: '👤 YOU: Review & send',
        text: 'Read through. Spot typo. Fix. Check links. Export PDF. Email. Hope it renders correctly. ~30 minutes.',
      },
    ],
  },
  {
    id: 2,
    label: 'Scenario 2: Scope Change',
    bootsTitle: 'Client Adds Scope Mid-Project',
    bootsSubtitle: 'Boots Amendment',
    bootsTime: '2 minutes',
    bootsSteps: [
      {
        role: '📋 BOOTS: Found original proposal',
        text: 'Located in system. Retrieved pricing tiers, original scope, client preferences. All context intact.',
      },
      {
        role: '🔄 BOOTS: Amended automatically',
        text: 'Added line item. Recalculated totals. Updated timeline. Kept all original formatting. No manual math errors.',
      },
      {
        role: '📤 BOOTS: Sent updated link',
        text: 'New branded URL created. Old version archived for audit. Client sees amendment within 60 seconds.',
      },
    ],
    tradTitle: 'Scope Change = Full Rework',
    tradSubtitle: 'Traditional Manual Process',
    tradTime: '~90 minutes',
    tradSteps: [
      {
        role: '👤 YOU: Hunt for old PDF',
        text: "Search email. Find 3-month-old attachment. Open. Realize it's a static PDF export. Need the editable version from PandaDoc.",
      },
      {
        role: '👤 YOU: Manual recalculation',
        text: 'Find original prices. Add $3k. Recalculate totals. Update timeline. Check formatting didn\'t break. Spot an error, fix it.',
      },
      {
        role: '👤 YOU: Export & email',
        text: 'Export to PDF. Send as attachment. Client says "didn\'t receive it." Resend. Finally confirms ~90 minutes later.',
      },
    ],
  },
  {
    id: 3,
    label: 'Scenario 3: High Stakes',
    bootsTitle: '$50k High-Stakes Deal',
    bootsSubtitle: 'Boots Full Pipeline',
    bootsTime: '20 minutes',
    bootsSteps: [
      {
        role: '🔍 RESEARCHER (5 min)',
        text: 'Deep dive: 47 recent hires on LinkedIn. Company revenue $12M. Just announced Series A. Competitors = 3. Market gap = underserved SMB segment.',
      },
      {
        role: '💡 STRATEGIST (5 min)',
        text: 'Mapped: Positioning around SMB expansion needs. Pricing: 3-tier ($20k/$35k/$50k). Emphasis: speed to deploy + white-label options.',
      },
      {
        role: '✍️ WRITER (3 min)',
        text: 'Wrote: Executive summary with Series A context, detailed scope, ROI projections, 3-month timeline, case study of similar company.',
      },
      {
        role: '✓ REVIEWER (2 min)',
        text: 'Verified all claims. Checked competitive positioning. Validated ROI math. Highlighted strongest sections. Ready for board room.',
      },
    ],
    tradTitle: 'Scramble for Deadline',
    tradSubtitle: 'Traditional All-Nighter',
    tradTime: '~5-6 hours',
    tradSteps: [
      {
        role: '👤 YOU: Research (~90 min)',
        text: 'Dig through LinkedIn, Crunchbase, news, reviews. Tabs open everywhere. Piece together story. Try to spot positioning angle.',
      },
      {
        role: '👤 YOU: Find/modify template (~60 min)',
        text: 'Browse PandaDoc for similar deals. Pick one. Realize it\'s missing key sections for this budget. Start modifying heavily.',
      },
      {
        role: '👤 YOU: Write + design (~120 min)',
        text: 'Write custom sections. Obsess over pricing. Rewrite for tone. Fix layout issues. Realize charts are wrong, redo.',
      },
      {
        role: '👤 YOU: Review + send (~60 min)',
        text: 'Read through dizzy from lack of sleep. Spot errors. Fix. Export. Send. Hope client gets it. Stress: is it good enough?',
      },
    ],
  },
];

// ── AI Feature Slides ─────────────────────────────────────────────────
const aiFeatures = [
  {
    id: 'templates',
    title: 'AI Template Builder',
    body: 'Templates that already know your voice, your services, and your positioning — because Boots built them from your business brain.',
    visual: (
      <div className="rounded-xl overflow-hidden bg-[var(--gold)] p-1.5">
        <Image
          src="/screenshots/custom-templates.webp"
          alt="AI Template Builder interface"
          width={400}
          height={240}
          className="w-full h-auto rounded-lg"
        />
      </div>
    ),
  },
  {
    id: 'chat-support',
    title: 'Boots Chat Support',
    body: 'A contextual chat bubble on every page. Knows what you\'re looking at, can edit sections, draft messages, or pull data — right there.',
    visual: (
      <div className="bg-[var(--navy)] rounded-xl p-4">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-[var(--gold)] rounded-full flex items-center justify-center font-bold text-[var(--navy)] text-sm">
            B<span className="text-[var(--navy)]">.</span>
          </div>
          <div>
            <div className="text-white text-sm font-bold">Boots</div>
            <div className="text-white/50 text-xs flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 inline-block" />
              Online · on this page
            </div>
          </div>
        </div>
        <div className="space-y-2 mb-3">
          <div className="bg-blue-600/20 text-white text-sm px-3 py-2 rounded-xl max-w-[85%]">
            Need help with this proposal?
          </div>
          <div className="bg-[var(--gold)] text-[var(--navy)] text-sm px-3 py-2 rounded-xl max-w-[85%] ml-auto text-right">
            Tighten the pricing section.
          </div>
          <div className="bg-blue-600/20 text-white text-sm px-3 py-2 rounded-xl max-w-[85%]">
            On it. Reshaping the ladder now…
          </div>
        </div>
        <div className="flex items-center justify-between bg-white/10 rounded-lg px-3 py-2 text-white/50 text-xs">
          Ask Boots anything
          <span className="bg-white/20 px-2 py-0.5 rounded">↵</span>
        </div>
      </div>
    ),
  },
  {
    id: 'feedback',
    title: 'Instant Feedback',
    body: 'Boots reviews every draft before you send it — flags thin claims, missing scope items, pricing holes, and tone drift.',
    visual: (
      <div className="bg-white rounded-xl p-4 border border-gray-200">
        <div className="flex justify-between items-center mb-3">
          <span className="font-bold text-sm">Draft review</span>
          <span className="font-bold text-[var(--navy)]">
            92<span className="text-gray-400 font-normal">/100</span>
          </span>
        </div>
        {[
          { dot: 'bg-green-500', text: 'Pricing ladder feels strong' },
          { dot: 'bg-yellow-400', text: '"Industry-leading" — soften claim' },
          { dot: 'bg-yellow-400', text: 'Missing: timeline milestones' },
          { dot: 'bg-green-500', text: 'Tone matches your brand voice' },
        ].map((item) => (
          <div key={item.text} className="flex items-center gap-2 py-1.5 text-sm text-gray-700">
            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${item.dot}`} />
            {item.text}
          </div>
        ))}
        <button className="mt-3 w-full bg-[var(--navy)] text-white text-xs font-semibold py-2 rounded-lg">
          Apply all fixes →
        </button>
      </div>
    ),
  },
  {
    id: 'welcome',
    title: 'Welcome Tour',
    body: 'A guided walkthrough the first time you log in. Shows where things live, how the pipeline runs, and how to make Boots sound like you.',
    visual: (
      <div className="rounded-xl overflow-hidden bg-[var(--gold)] p-1.5">
        <Image
          src="/screenshots/welcome-magic.jpeg"
          alt="Welcome tour walkthrough"
          width={400}
          height={240}
          className="w-full h-auto rounded-lg"
        />
      </div>
    ),
  },
  {
    id: 'branding',
    title: 'Custom Branding',
    body: 'Your logo, your fonts, your colors on every proposal, contract, and shareable link. Deep per-team customization.',
    visual: (
      <div className="bg-white rounded-xl p-4 border border-gray-200 space-y-3">
        {[
          { label: 'LOGO', content: <span className="font-bold text-[var(--navy)]">B<span className="text-[var(--gold)]">.</span> Boots AI</span> },
          {
            label: 'COLORS',
            content: (
              <div className="flex gap-2">
                {['#152134', '#F7B844', '#4ECDC4', '#FF6B6B'].map((c) => (
                  <span key={c} className="w-5 h-5 rounded-full inline-block" style={{ background: c }} />
                ))}
              </div>
            ),
          },
          { label: 'TYPEFACE', content: <span className="text-sm font-medium">Inter <span className="text-gray-400">Aa</span></span> },
        ].map((row) => (
          <div key={row.label} className="flex items-center gap-4">
            <span className="text-[10px] font-bold tracking-widest uppercase text-gray-400 w-16">
              {row.label}
            </span>
            {row.content}
          </div>
        ))}
      </div>
    ),
  },
  {
    id: 'contracts',
    title: 'Proposal → Contract in 60s',
    body: 'One click converts an accepted proposal into a binding contract. MSA, SOW, NDA — pre-filled with your pricing, terms, and boilerplate.',
    visual: (
      <div className="rounded-xl overflow-hidden bg-[var(--gold)] p-1.5">
        <Image
          src="/screenshots/create-contract.webp"
          alt="Create a contract in 60 seconds"
          width={400}
          height={240}
          className="w-full h-auto rounded-lg"
        />
      </div>
    ),
  },
  {
    id: 'pdf',
    title: 'PDF Export',
    body: 'Pixel-perfect, print-ready PDF for any proposal or contract. Typography intact. Pagination intact. No "looks AI-generated" vibes.',
    visual: (
      <div className="flex justify-center">
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-md w-40">
          <div className="font-bold text-[var(--navy)] text-lg mb-2">B<span className="text-[var(--gold)]">.</span></div>
          <div className="h-3 bg-gray-800 rounded mb-2 w-4/5" />
          {[85, 78, 92, 66].map((w) => (
            <div key={w} className="h-2 bg-gray-200 rounded mb-1.5" style={{ width: `${w}%` }} />
          ))}
          <div className="mt-2 inline-block bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
            .PDF
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'share',
    title: 'Shareable HTML Links',
    body: 'Every proposal has a branded live URL. Clients scroll, hover, sign — you see every interaction as it happens.',
    visual: (
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center gap-2 bg-gray-100 rounded-lg px-3 py-2 mb-3 text-sm text-gray-700">
          <svg className="w-4 h-4 flex-shrink-0 text-gray-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          boots.ai/p/<strong>acme-proposal</strong>
        </div>
        {[
          { label: 'Viewed by client', value: '3× today' },
          { label: 'Avg. time on page', value: '4m 22s' },
          { label: 'Hot section', value: 'Pricing', hot: true },
        ].map((stat) => (
          <div key={stat.label} className="flex justify-between items-center py-1.5 text-sm">
            <span className="text-gray-500">{stat.label}</span>
            <strong className={stat.hot ? 'text-orange-500' : 'text-[var(--navy)]'}>{stat.value}</strong>
          </div>
        ))}
        <button className="mt-3 w-full bg-[var(--navy)] text-white text-xs font-semibold py-2 rounded-lg">
          Copy link
        </button>
      </div>
    ),
  },
  {
    id: 'analytics',
    title: 'Analytics & Reports',
    body: 'Close rates, view time, engagement heatmaps, and pipeline health — rolled up across every proposal and contract you\'ve sent.',
    visual: (
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex gap-4 mb-4">
          {[{ n: '42%', l: 'Close rate' }, { n: '$128k', l: 'Pipeline' }].map((kpi) => (
            <div key={kpi.l}>
              <div className="text-xl font-extrabold text-[var(--navy)]">{kpi.n}</div>
              <div className="text-xs text-gray-500">{kpi.l}</div>
            </div>
          ))}
        </div>
        <div className="flex items-end gap-1 h-16">
          {[38, 62, 48, 78, 90, 72, 86].map((h, i) => (
            <div
              key={i}
              className="flex-1 bg-[var(--gold)] rounded-t opacity-80"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
        <div className="text-[10px] text-gray-400 mt-2">Last 7 days · proposals sent</div>
      </div>
    ),
  },
];

export default function ProductsClient() {
  const [activeScenario, setActiveScenario] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  function scrollAI(dir: number) {
    const el = scrollRef.current;
    if (!el) return;
    const slide = el.querySelector('[data-slide]') as HTMLElement | null;
    const step = slide ? slide.getBoundingClientRect().width + 28 : 340;
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  }

  const scenario = scenarios[activeScenario];

  return (
    <>
      {/* ── Hero ─────────────────────────────────── */}
      <section className="bg-white text-center px-7 pt-20 pb-16">
        <div className="max-w-[1100px] mx-auto">
          <span className="text-xs font-bold tracking-widest uppercase text-[var(--gold-dark)] inline-block mb-4">
            Product overview · Now in beta
          </span>
          <h1
            className="font-extrabold tracking-tight leading-tight text-[var(--navy)] mb-6"
            style={{ fontSize: 'clamp(2.5rem,5vw,4rem)' }}
          >
            The business brain{' '}
            <span className="text-[var(--gold)]">that sets itself up.</span>
          </h1>
          <p className="text-lg text-gray-600 max-w-[700px] mx-auto mb-8 leading-relaxed">
            Boots is the first Zero-Setup Business Brain. Paste a URL, get a fully-trained AI
            workforce that writes proposals, drafts contracts, and talks to your clients in your
            voice — in under 60 seconds.
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Link
              href="/signup"
              className="inline-block bg-[var(--gold)] text-[var(--navy)] px-8 py-4 rounded-lg font-bold hover:bg-[var(--gold-dark)] transition-colors"
            >
              Start free →
            </Link>
            <Link
              href="/#demo"
              className="inline-block border-2 border-[var(--navy)] text-[var(--navy)] px-8 py-4 rounded-lg font-bold hover:bg-gray-50 transition-colors"
            >
              Watch the 90-second demo
            </Link>
          </div>
          <p className="text-sm text-gray-400 mt-4">
            No credit card required · 3 free proposals every month
          </p>
        </div>
      </section>

      {/* ── Agent Research Demo ───────────────────── */}
      <section className="bg-gray-100 px-7 py-20">
        <div className="max-w-[1200px] mx-auto">
          <ScrollReveal className="text-center mb-16">
            <div className="text-sm font-bold text-[var(--gold)] mb-3">See the difference</div>
            <h2
              className="font-extrabold text-[var(--navy)] mb-5 leading-tight"
              style={{ fontSize: 'clamp(1.8rem,4vw,2.8rem)' }}
            >
              Watch Boots research a prospect.
              <br />
              Compare what you get vs. traditional tools.
            </h2>
            <p className="text-lg text-gray-600 max-w-[700px] mx-auto">
              Pick a scenario. See how the Boots agents research, draft, and deliver a proposal
              while traditional tools require manual work.
            </p>
          </ScrollReveal>

          {/* Scenario tabs */}
          <div className="flex justify-center gap-3 flex-wrap mb-12">
            {scenarios.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setActiveScenario(i)}
                className={`px-6 py-3 rounded-lg font-semibold text-sm transition-all ${
                  activeScenario === i
                    ? 'bg-[var(--gold)] text-[var(--navy)]'
                    : 'bg-white text-[var(--navy)] border-2 border-[var(--gold)] hover:bg-yellow-50'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Scenario panels */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {/* Boots side */}
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.08)]">
              <div
                className="px-6 py-6 text-white"
                style={{ background: 'linear-gradient(135deg, var(--navy) 0%, #1e3050 100%)' }}
              >
                <div className="text-xs font-bold uppercase text-[var(--gold)] mb-2">
                  {scenario.bootsSubtitle}
                </div>
                <h3 className="text-xl font-bold m-0">{scenario.bootsTitle}</h3>
              </div>
              <div className="p-6 max-h-[450px] overflow-y-auto space-y-5">
                {scenario.bootsSteps.map((step) => (
                  <div key={step.role} className="pb-5 border-b border-gray-100 last:border-0 last:pb-0">
                    <div className="text-xs font-bold text-[var(--gold)] mb-2">{step.role}</div>
                    <p className="text-sm text-gray-700 leading-relaxed m-0">{step.text}</p>
                  </div>
                ))}
              </div>
              <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 text-center">
                <div className="text-xs text-gray-500 mb-1">⏱️ Time to complete:</div>
                <div className="text-2xl font-bold text-[var(--gold)]">{scenario.bootsTime}</div>
              </div>
            </div>

            {/* Traditional side */}
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-[0_4px_20px_rgba(0,0,0,0.08)]">
              <div
                className="px-6 py-6 text-white"
                style={{ background: 'linear-gradient(135deg, var(--navy) 0%, #1e3050 100%)' }}
              >
                <div className="text-xs font-bold uppercase text-[var(--gold)] mb-2">
                  {scenario.tradSubtitle}
                </div>
                <h3 className="text-xl font-bold m-0">{scenario.tradTitle}</h3>
              </div>
              <div className="p-6 max-h-[450px] overflow-y-auto space-y-5">
                {scenario.tradSteps.map((step) => (
                  <div key={step.role} className="pb-5 border-b border-gray-100 last:border-0 last:pb-0">
                    <div className="text-xs font-bold text-[var(--navy)] mb-2">{step.role}</div>
                    <p className="text-sm text-gray-700 leading-relaxed m-0">{step.text}</p>
                  </div>
                ))}
              </div>
              <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 text-center">
                <div className="text-xs text-gray-500 mb-1">⏱️ Time to complete:</div>
                <div className="text-2xl font-bold text-[var(--navy)]">{scenario.tradTime}</div>
              </div>
            </div>
          </div>

          <div className="text-center mt-14">
            <Link
              href="/signup"
              className="inline-block bg-[var(--navy)] text-white px-8 py-4 rounded-lg font-semibold hover:bg-[var(--navy-light)] transition-colors"
            >
              Start free →
            </Link>
          </div>
        </div>
      </section>

      {/* ── Magic Onboarding Showcase ─────────────── */}
      <section className="px-7 py-16 pb-24 bg-[var(--gold)]" id="f-magic">
        <div className="max-w-[1100px] mx-auto bg-white rounded-2xl overflow-hidden shadow-xl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
            {/* Copy */}
            <div className="p-10 lg:p-14 flex flex-col justify-center">
              <div className="flex items-center gap-2 mb-5">
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  stroke="#F7B844"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 3v4M3 5h4M6 17v4M4 19h4M13 3l2.293 5.707L21 11l-5.707 2.293L13 19l-2.293-5.707L5 11l5.707-2.293L13 3z" />
                </svg>
                <span className="text-xs font-bold tracking-widest uppercase text-[var(--gold-dark)]">
                  The Magic · Only on Boots
                </span>
              </div>
              <h2
                className="font-extrabold text-[var(--navy)] mb-5 leading-tight"
                style={{ fontSize: 'clamp(1.8rem,3vw,2.6rem)' }}
              >
                From <span className="underline decoration-[var(--gold)]">URL</span> to a
                fully-trained business brain in{' '}
                <span className="underline decoration-[var(--gold)]">2 minutes</span>.
              </h2>
              <p className="text-gray-600 leading-relaxed mb-8">
                Every other tool asks you to fill out 30 fields. Boots reads your website,
                identifies your industry, extracts your services, and learns your tone — so your
                very first proposal already sounds like you.
              </p>
              <div className="flex gap-3 flex-wrap mb-8">
                <Link
                  href="/signup"
                  className="inline-block bg-[var(--navy)] text-white px-6 py-3 rounded-lg font-bold hover:bg-[var(--navy-light)] transition-colors"
                >
                  Try Magic Onboarding →
                </Link>
              </div>
              <div className="flex gap-8">
                {[
                  { n: '~2 min', l: 'End-to-end' },
                  { n: '0', l: 'Forms to fill' },
                  { n: '100%', l: 'Brand-aware' },
                ].map((stat) => (
                  <div key={stat.l}>
                    <div className="text-xl font-extrabold text-[var(--navy)]">{stat.n}</div>
                    <div className="text-xs text-gray-500">{stat.l}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Visual */}
            <div className="relative bg-gray-50 flex items-center justify-center p-6">
              <div className="w-full max-w-sm bg-white rounded-2xl overflow-hidden border border-gray-200 shadow-lg">
                <div className="bg-gray-100 px-4 py-2 flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-red-400" />
                  <span className="w-3 h-3 rounded-full bg-yellow-400" />
                  <span className="w-3 h-3 rounded-full bg-green-400" />
                  <span className="ml-2 text-xs text-gray-500 bg-white px-2 py-0.5 rounded flex-1 text-center">
                    agentboots.ai · Magic Onboarding
                  </span>
                </div>
                <video
                  src="https://qxprofpjqqvx1cbv.public.blob.vercel-storage.com/proposal-landing-page-docs/onboarding-demo.mp4"
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  className="w-full block"
                  style={{ maxHeight: '320px', objectFit: 'cover' }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4 Ways to Build a Proposal ────────────── */}
      <section className="px-7 py-20 bg-[var(--navy)]">
        <div className="max-w-[1100px] mx-auto">
          <ScrollReveal className="text-center mb-14">
            <div className="text-xs font-bold tracking-widest uppercase text-[var(--gold)] mb-3">
              The core workflow
            </div>
            <h2
              className="font-extrabold text-white mb-4 leading-tight"
              style={{ fontSize: 'clamp(1.8rem,4vw,2.8rem)' }}
            >
              Four ways to build a proposal.
              <br />
              Pick the one that fits the moment.
            </h2>
            <p className="text-white/60 text-lg max-w-[600px] mx-auto">
              Not every deal starts the same way. Whether you&apos;re on a call, coming out of a
              meeting, or researching a cold prospect — there&apos;s a front door for that.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                n: '01 / MAGIC',
                label: 'Magic Onboarding',
                body: 'Paste a URL. We read the site and build the brain. Every proposal after this sounds like you by default.',
                cta: 'Set up in 2 min →',
                iconBg: 'rgba(247,184,68,0.15)',
                icon: (
                  <path d="M5 3v4M3 5h4M6 17v4M4 19h4M13 3l2.293 5.707L21 11l-5.707 2.293L13 19l-2.293-5.707L5 11l5.707-2.293L13 3z" />
                ),
                iconStroke: '#D4901A',
                href: '#f-magic',
              },
              {
                n: '02 / NOTES',
                label: 'Notes to Proposal',
                body: 'Paste meeting notes, a brain dump, or a scope email. Boots finds the details and writes the proposal.',
                cta: 'Turn notes into deals →',
                iconBg: 'rgba(78,205,196,0.18)',
                icon: (
                  <>
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="8" y1="13" x2="16" y2="13" />
                    <line x1="8" y1="17" x2="13" y2="17" />
                  </>
                ),
                iconStroke: '#059669',
                href: '#f-notes',
              },
              {
                n: '03 / CHAT',
                label: 'Chat to Proposal',
                body: 'Tell Boots about the project in plain English. He asks the smart questions and drafts the pitch.',
                cta: 'Start a chat →',
                iconBg: 'rgba(37,99,235,0.15)',
                icon: (
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                ),
                iconStroke: '#2563eb',
                href: '#f-chat',
              },
              {
                n: '04 / AGENTS',
                label: 'Agents to Proposal',
                body: 'Researcher → Strategist → Writer → Reviewer. A full AI pipeline runs end-to-end on one target.',
                cta: 'Run the pipeline →',
                iconBg: 'rgba(124,58,237,0.15)',
                icon: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
                iconStroke: '#7c3aed',
                href: '#f-agents',
              },
            ].map((pillar, i) => (
              <ScrollReveal key={pillar.n} delay={i * 80}>
                <a
                  href={pillar.href}
                  className="block bg-white/5 border border-white/10 rounded-2xl p-7 hover:bg-white/10 hover:-translate-y-1 transition-all duration-200 no-underline"
                >
                  <div className="text-[11px] font-bold tracking-widest uppercase text-white/40 mb-4">
                    {pillar.n}
                  </div>
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center mb-4"
                    style={{ background: pillar.iconBg }}
                  >
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      stroke={pillar.iconStroke}
                      strokeWidth="2"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      {pillar.icon}
                    </svg>
                  </div>
                  <h3 className="text-white font-bold text-lg mb-3">{pillar.label}</h3>
                  <p className="text-white/60 text-sm leading-relaxed mb-4">{pillar.body}</p>
                  <span className="text-[var(--gold)] text-sm font-semibold">{pillar.cta}</span>
                </a>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Feature: Notes to Proposal ────────────── */}
      <section className="px-7 py-20" id="f-notes">
        <div className="max-w-[1100px] mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
            <ScrollReveal direction="left">
              <div className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-4 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
                Notes to Proposal
              </div>
              <h3
                className="font-extrabold text-[var(--navy)] mb-4 leading-tight"
                style={{ fontSize: 'clamp(1.5rem,3vw,2rem)' }}
              >
                Your messy notes are the draft.
              </h3>
              <p className="text-gray-600 leading-relaxed mb-6">
                Paste whatever you&apos;ve got — a wall of meeting notes, a forwarded email thread,
                three bullet points, or the Slack DM you sent yourself at 11pm. Boots finds the
                scope, the deliverables, the numbers, the names.
              </p>
              <ul className="space-y-2 text-sm text-gray-600 mb-8">
                {[
                  'Extracts services, timelines, pricing, and stakeholder names',
                  'Writes in your brand voice — pulled from Magic Onboarding',
                  'Formats into a polished client-ready proposal',
                  'Editable at every step. You stay in control.',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="text-green-500 mt-0.5">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className="inline-block bg-[var(--gold)] text-[var(--navy)] px-6 py-3 rounded-lg font-bold hover:bg-[var(--gold-dark)] transition-colors"
              >
                Try with sample notes →
              </Link>
            </ScrollReveal>

            <ScrollReveal direction="right">
              <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-gray-100">
                <Image
                  src="/screenshots/notes-to-proposal.jpeg"
                  alt="Notes to Proposal — paste meeting notes, get a polished proposal"
                  width={600}
                  height={400}
                  className="w-full h-auto"
                />
                <div className="absolute bottom-0 right-0 m-4 bg-white rounded-xl px-4 py-3 shadow-lg flex items-center gap-3">
                  <div className="w-7 h-7 bg-green-500 rounded-full flex items-center justify-center">
                    <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <span className="text-sm font-medium">
                    Ready in <strong className="text-[var(--gold-dark)]">47 seconds</strong>
                  </span>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ── Feature: Chat to Proposal ─────────────── */}
      <section className="px-7 py-20 bg-blue-50/40" id="f-chat">
        <div className="max-w-[1100px] mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
            <ScrollReveal direction="left" className="order-2 md:order-1">
              <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-gray-100">
                <Image
                  src="/screenshots/lets-build-proposal.jpeg"
                  alt="Chat to Proposal dashboard"
                  width={600}
                  height={400}
                  className="w-full h-auto"
                />
              </div>
            </ScrollReveal>

            <ScrollReveal direction="right" className="order-1 md:order-2">
              <div className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-4 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block" />
                Chat to Proposal
              </div>
              <h3
                className="font-extrabold text-[var(--navy)] mb-4 leading-tight"
                style={{ fontSize: 'clamp(1.5rem,3vw,2rem)' }}
              >
                Describe the project. Boots asks the right questions.
              </h3>
              <p className="text-gray-600 leading-relaxed mb-6">
                Like having a senior sales engineer on your team who already knows your business.
                Just type what you need, and Boots figures out the rest — pricing, positioning,
                scope, differentiators — by chatting with you.
              </p>
              <ul className="space-y-2 text-sm text-gray-600 mb-8">
                {[
                  'Guided Q&A, no templates to fumble with',
                  'Remembers context from prior chats and past wins',
                  'Goes from "I need a proposal for a bakery in Aurora" to a full pitch in minutes',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="text-blue-500 mt-0.5">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className="inline-block bg-[var(--gold)] text-[var(--navy)] px-6 py-3 rounded-lg font-bold hover:bg-[var(--gold-dark)] transition-colors"
              >
                Start a chat →
              </Link>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ── Feature: Agents to Proposal ──────────── */}
      <section className="px-7 py-20" id="f-agents">
        <div className="max-w-[1100px] mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
            <ScrollReveal direction="left">
              <div className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-4 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block" />
                Agents to Proposal
              </div>
              <h3
                className="font-extrabold text-[var(--navy)] mb-4 leading-tight"
                style={{ fontSize: 'clamp(1.5rem,3vw,2rem)' }}
              >
                Four agents. One pipeline. End-to-end drafts.
              </h3>
              <p className="text-gray-600 leading-relaxed mb-6">
                When the stakes are high, let the full pipeline run. The Researcher scans public
                data. The Strategist maps positioning. The Writer composes. The Reviewer verifies.
                You watch it happen in real time — and edit anything you don&apos;t love.
              </p>
              <ul className="space-y-2 text-sm text-gray-600 mb-8">
                {[
                  'Researcher — scrapes the target\'s website, LinkedIn, and industry signals',
                  'Strategist — maps pricing ladders, differentiators, tone',
                  'Writer — composes sections in your voice',
                  'Reviewer — verifies data, catches weak claims',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="text-purple-500 mt-0.5">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className="inline-block bg-[var(--gold)] text-[var(--navy)] px-6 py-3 rounded-lg font-bold hover:bg-[var(--gold-dark)] transition-colors"
              >
                Run the pipeline →
              </Link>
            </ScrollReveal>

            <ScrollReveal direction="right">
              <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-gray-100">
                <Image
                  src="/screenshots/agent-to-proposal.webp"
                  alt="Agent orchestrator running Researcher → Strategist → Writer → Reviewer"
                  width={600}
                  height={400}
                  className="w-full h-auto"
                />
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ── AI Features Scroller ──────────────────── */}
      <section className="py-20 bg-blue-50/40">
        <ScrollReveal className="text-center px-7 mb-10">
          <h2
            className="font-extrabold text-[var(--navy)] mb-4"
            style={{ fontSize: 'clamp(1.8rem,4vw,2.6rem)' }}
          >
            The AI layer that runs underneath everything.
          </h2>
          <p className="text-lg text-gray-600 max-w-[600px] mx-auto">
            Not another chatbot bolted on. A business brain that shows up on every page, in every
            workflow.
          </p>
        </ScrollReveal>

        <div className="relative px-7">
          <button
            onClick={() => scrollAI(-1)}
            aria-label="Scroll left"
            className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-white border border-gray-200 rounded-full shadow-md flex items-center justify-center hover:bg-gray-50 transition-colors"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>

          <div
            ref={scrollRef}
            className="overflow-x-auto flex gap-7 pb-4"
            style={{ scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch' }}
          >
            {aiFeatures.map((feature) => (
              <div
                key={feature.id}
                data-slide
                className="flex-shrink-0 w-[340px] bg-white rounded-2xl p-6 border-2 border-[var(--gold)] shadow-[0_4px_20px_rgba(247,184,68,0.15)] flex flex-col"
                style={{ scrollSnapAlign: 'start' }}
              >
                <div className="h-[220px] flex items-center justify-center mb-5 overflow-hidden">
                  {feature.visual}
                </div>
                <h3 className="text-base font-bold text-[var(--navy)] mb-2">{feature.title}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{feature.body}</p>
              </div>
            ))}
          </div>

          <button
            onClick={() => scrollAI(1)}
            aria-label="Scroll right"
            className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-white border border-gray-200 rounded-full shadow-md flex items-center justify-center hover:bg-gray-50 transition-colors"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      </section>

      {/* ── Operations ────────────────────────────── */}
      <section className="px-7 py-20">
        <div className="max-w-[1100px] mx-auto">
          <ScrollReveal className="text-center mb-14">
            <div className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-3">
              Run the business
            </div>
            <h2
              className="font-extrabold text-[var(--navy)] mb-4"
              style={{ fontSize: 'clamp(1.8rem,4vw,2.6rem)' }}
            >
              Everything you need to operate, not just create.
            </h2>
            <p className="text-lg text-gray-600 max-w-[600px] mx-auto">
              Proposals are the tip of the iceberg. Boots manages your clients, your team, your
              brand, and the permissions between them.
            </p>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="f-import">
            {[
              {
                iconBg: 'rgba(247,184,68,0.15)',
                iconStroke: '#D4901A',
                icon: (
                  <>
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </>
                ),
                title: 'Client CSV Import',
                body: 'Drop a CSV with name, location, email, phone, service category. Boots maps columns automatically and flags duplicates.',
                chips: ['Auto-map columns', 'Dupe detection', 'Plan-aware limits'],
              },
              {
                iconBg: 'rgba(21,33,52,0.08)',
                iconStroke: '#152134',
                icon: (
                  <>
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </>
                ),
                title: 'Admin & Team Settings',
                body: 'Manage team members, permissions, billing, custom branding, and per-workspace defaults — all from one admin console.',
                chips: ['Team & roles', 'Brand assets', 'Billing', 'SSO-ready'],
                id: 'f-admin',
              },
            ].map((card) => (
              <ScrollReveal key={card.title}>
                <div
                  className="flex gap-5 p-7 bg-white border border-gray-200 rounded-2xl shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
                  id={card.id}
                >
                  <div
                    className="w-12 h-12 rounded-xl flex-shrink-0 flex items-center justify-center"
                    style={{ background: card.iconBg }}
                  >
                    <svg
                      className="w-5 h-5"
                      viewBox="0 0 24 24"
                      stroke={card.iconStroke}
                      fill="none"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      {card.icon}
                    </svg>
                  </div>
                  <div>
                    <h4 className="font-bold text-[var(--navy)] mb-2">{card.title}</h4>
                    <p className="text-sm text-gray-600 leading-relaxed mb-3">{card.body}</p>
                    <div className="flex flex-wrap gap-2">
                      {card.chips.map((chip) => (
                        <span
                          key={chip}
                          className="text-xs bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full"
                        >
                          {chip}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Stats ─────────────────────────────────── */}
      <section className="bg-[var(--navy)] px-7 py-14">
        <div className="max-w-[1100px] mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[
            { n: '~60s', l: 'Proposal to PDF' },
            { n: '0', l: 'Forms at setup' },
            { n: '$29', l: '/mo starting plan' },
            { n: '10hrs', l: 'Saved per week' },
          ].map((stat) => (
            <div key={stat.l}>
              <div className="text-3xl font-extrabold text-[var(--gold)] mb-1">{stat.n}</div>
              <div className="text-sm text-white/60">{stat.l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Bottom CTA ────────────────────────────── */}
      <section className="bg-white px-7 py-20 text-center">
        <div className="max-w-[640px] mx-auto">
          <div className="text-xs font-bold tracking-widest uppercase text-gray-400 mb-4">
            Stop building agents
          </div>
          <h2
            className="font-extrabold text-[var(--navy)] mb-4 leading-tight"
            style={{ fontSize: 'clamp(2rem,4vw,3rem)' }}
          >
            Go from URL to workforce
            <br />
            in under 60 seconds.
          </h2>
          <p className="text-lg text-[var(--gold-dark)] mb-8">
            Built by someone who&apos;s done it at scale. Priced for someone who hasn&apos;t.
          </p>
          <Link
            href="/signup"
            className="inline-block bg-[var(--gold)] text-[var(--navy)] px-8 py-4 rounded-lg font-bold text-base hover:bg-[var(--gold-dark)] transition-colors"
          >
            Start free — no credit card →
          </Link>
        </div>
      </section>
    </>
  );
}
