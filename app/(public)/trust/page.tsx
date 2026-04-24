import type { Metadata } from 'next';
import Link from 'next/link';
import ScrollReveal from '@/components/landing/ScrollReveal';

export const metadata: Metadata = {
  title: 'Trust · Boots AI — Enterprise Security & Transparency',
  description:
    "Multi-tenant security architecture, 3-level AI kill switches, runtime audit logs, and row-level data isolation. Here's exactly how Boots keeps your data safe.",
  alternates: {
    canonical: 'https://agentboots.ai/trust',
  },
  openGraph: {
    title: 'Trust Through Transparency — Boots AI',
    description:
      'Enterprise-grade security with full transparency. Kill switches, audit logs, multi-tenant isolation.',
    url: 'https://agentboots.ai/trust',
    siteName: 'Boots AI',
    type: 'website',
    images: [
      {
        url: 'https://agentboots.ai/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Boots AI Trust & Security',
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function TrustPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Trust · Boots AI',
            description:
              'Enterprise security architecture with multi-tenant isolation, kill switches, and audit logging.',
            url: 'https://agentboots.ai/trust',
            publisher: {
              '@type': 'Organization',
              name: 'Boots On The Ground AI',
              url: 'https://agentboots.ai',
            },
          }),
        }}
      />

      {/* ── Hero ─────────────────────────────────── */}
      <section className="text-center px-6 pt-[120px] pb-20">
        <div className="max-w-5xl mx-auto">
          <div className="mb-8">
            <span className="text-xs font-bold tracking-widest uppercase text-[var(--gold)] inline-block mb-4">
              🔒 Built for Enterprise
            </span>
            <h1
              className="font-extrabold leading-tight mb-6 text-[var(--navy)]"
              style={{ fontSize: 'clamp(36px,6vw,64px)' }}
            >
              Trust Through
              <br />
              <span className="text-[var(--gold)]">Transparency</span>
            </h1>
            <p className="text-lg text-gray-500 max-w-[620px] mx-auto leading-relaxed">
              We&apos;re not hiding behind NDA walls. Here&apos;s exactly how
              Boots works, how we keep your data safe, and where we&apos;re
              heading.
            </p>
          </div>

          <ScrollReveal className="mt-16 flex justify-center items-end gap-10 flex-wrap">
            <svg
              width="200"
              height="260"
              viewBox="0 0 200 260"
              className="drop-shadow-[0_20px_40px_rgba(0,0,0,0.08)]"
            >
              <rect x="75" y="180" width="50" height="70" fill="#0B1A2E" stroke="#D4A843" strokeWidth="2" />
              <rect x="75" y="100" width="50" height="80" fill="#1E3050" stroke="#D4A843" strokeWidth="2" />
              <rect x="78" y="110" width="44" height="8" fill="#D4A843" opacity="0.3" />
              <rect x="78" y="130" width="44" height="8" fill="#D4A843" opacity="0.3" />
              <rect x="78" y="150" width="44" height="8" fill="#D4A843" opacity="0.3" />
              <circle cx="100" cy="85" r="30" fill="#D4A843" stroke="#F7B844" strokeWidth="2" />
              <circle cx="100" cy="85" r="24" fill="#F7B844" />
              <g opacity="0.8">
                <path d="M100 85 L140 40" stroke="#F7B844" strokeWidth="3" strokeLinecap="round" />
                <path d="M100 85 L160 70" stroke="#F7B844" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
                <path d="M100 85 L140 130" stroke="#F7B844" strokeWidth="3" strokeLinecap="round" />
                <path d="M100 85 L160 150" stroke="#F7B844" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
                <path d="M100 85 L60 50" stroke="#F7B844" strokeWidth="3" strokeLinecap="round" />
                <path d="M100 85 L40 70" stroke="#F7B844" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
                <path d="M100 85 L60 130" stroke="#F7B844" strokeWidth="3" strokeLinecap="round" />
                <path d="M100 85 L40 150" stroke="#F7B844" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
              </g>
              <circle cx="100" cy="85" r="35" fill="none" stroke="#F7B844" strokeWidth="1" opacity="0.3" />
              <circle cx="100" cy="85" r="45" fill="none" stroke="#F7B844" strokeWidth="1" opacity="0.2" />
            </svg>

            <div className="text-left max-w-[280px]">
              <h3 className="text-lg font-semibold mb-3">Security as Clarity</h3>
              <p className="text-sm text-gray-500 leading-relaxed m-0">
                Every architectural decision we made is visible. Every kill switch. Every audit log.
                No black boxes.
              </p>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ── Why Boots Wins ────────────────────────── */}
      <section className="px-6 py-20 bg-gray-50">
        <div className="max-w-5xl mx-auto">
          <ScrollReveal className="text-center mb-16">
            <span className="text-xs font-bold tracking-widest uppercase text-gray-500 inline-block mb-3">
              ⚡ Why Boots Wins
            </span>
            <h2
              className="font-extrabold text-[var(--navy)] mb-4"
              style={{ fontSize: 'clamp(32px,5vw,48px)' }}
            >
              Not Just a Template Tool
            </h2>
            <p className="text-[17px] text-gray-500 max-w-[600px] mx-auto">
              PandaDoc and Proposify help you format documents. Boots thinks about your deal,
              researches your prospect, and writes strategy-driven proposals in 60 seconds.
            </p>
          </ScrollReveal>

          {/* 3-column feature cards */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-8 mb-16">
            {[
              {
                icon: '💡',
                title: 'Multi-Agent Strategy Engine',
                body: 'Four specialized AI agents argue about your deal before writing a word. The Strategist picks the angle. The Writer executes it. The Reviewer catches mistakes.',
              },
              {
                icon: '⚡',
                title: '60 Seconds, Not 60 Minutes',
                body: "Paste your meeting notes. Get a complete, strategy-driven proposal — executive summary, architecture, pricing, timeline. Proposify's own data: 17 minutes for templates only.",
              },
              {
                icon: '🔄',
                title: 'Memory That Compounds',
                body: "Every proposal teaches the Brain. Client psychographics, pricing strategies, deal outcomes — it all feeds forward. Day 1: generic. Day 90: it knows your business.",
              },
            ].map((card) => (
              <ScrollReveal key={card.title}>
                <div className="bg-white rounded-2xl p-8 border border-gray-200 shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
                  <div className="text-3xl mb-4">{card.icon}</div>
                  <h3 className="text-lg font-semibold mb-3">{card.title}</h3>
                  <p className="text-sm text-gray-600 leading-relaxed m-0">{card.body}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>

          {/* Comparison table */}
          <ScrollReveal>
            <div className="overflow-x-auto bg-white rounded-2xl border border-gray-200">
              <table className="w-full border-collapse text-sm">
                <thead className="bg-[#0B1A2E] text-white">
                  <tr>
                    <th className="p-4 text-left font-semibold">Capability</th>
                    <th className="p-4 text-center text-[var(--gold-dark)] font-bold">Boots Portal</th>
                    <th className="p-4 text-center text-gray-400">PandaDoc</th>
                    <th className="p-4 text-center text-gray-400">Proposify</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['AI Proposal Generation', '✓ Full pipeline', '✗', '~'],
                    ['Prospect Research', '✓ Auto-scrapes', '✗', '✗'],
                    ['Client Memory & Learning', '✓ Learns', '✗', '✗'],
                    ['Creation Speed', '60s', '~15-45 min', '~17 min'],
                    ['Pricing', 'Free + AI', '$49/user/mo', '$41/user/mo'],
                  ].map(([capability, boots, panda, proposify]) => (
                    <tr key={capability} className="border-t border-gray-200">
                      <td className="p-4 font-semibold">{capability}</td>
                      <td
                        className="p-4 text-center text-green-600 font-bold"
                        style={{ background: 'rgba(212,168,67,0.06)' }}
                      >
                        {boots}
                      </td>
                      <td className="p-4 text-center text-gray-500">{panda}</td>
                      <td className="p-4 text-center text-gray-500">{proposify}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ── Security Architecture ─────────────────── */}
      <section className="px-6 py-20">
        <div className="max-w-5xl mx-auto">
          <ScrollReveal className="text-center mb-16">
            <span className="text-xs font-bold tracking-widest uppercase text-gray-500 inline-block mb-3">
              🔐 Enterprise-Grade
            </span>
            <h2
              className="font-extrabold text-[var(--navy)] mb-4"
              style={{ fontSize: 'clamp(32px,5vw,48px)' }}
            >
              Security Architecture
            </h2>
            <p className="text-[17px] text-gray-500 max-w-[600px] mx-auto">
              Multi-tenant isolation at the database layer. 3-level AI kill switches. Runtime audit
              logs. Everything you need for enterprise deployments.
            </p>
          </ScrollReveal>

          {/* 4-column security cards */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-6 mb-16">
            {[
              {
                title: '3-Level Kill Switches',
                content: (
                  <p className="text-[13px] text-gray-600 leading-relaxed m-0">
                    <strong className="block mb-1.5">Global</strong> Stop all AI generation instantly.
                    <strong className="block mt-2 mb-1.5">Organization</strong> Disable for specific tenant.
                    <strong className="block mt-2 mb-1.5">Job</strong> Cancel a running generation.
                  </p>
                ),
              },
              {
                title: 'Multi-Tenant Isolation',
                content: (
                  <p className="text-[13px] text-gray-600 leading-relaxed m-0">
                    PostgreSQL Row Level Security enforces tenant data boundaries at the database engine
                    level. 31+ isolation tests verified on every deployment.
                  </p>
                ),
              },
              {
                title: 'Runtime Audit Logs',
                content: (
                  <p className="text-[13px] text-gray-600 leading-relaxed m-0">
                    Every significant action recorded with actor attribution, IP address, user agent, and
                    structured metadata. Full incident response capability.
                  </p>
                ),
              },
              {
                title: 'Enterprise Infrastructure',
                content: (
                  <p className="text-[13px] text-gray-600 leading-relaxed m-0">
                    Vercel, Supabase, Fly.io, Anthropic, Stripe. All providers maintain SOC 2 Type II
                    compliance.
                  </p>
                ),
              },
            ].map((card) => (
              <ScrollReveal key={card.title}>
                <div className="bg-white rounded-xl p-7 border border-gray-200 border-l-4 border-l-[var(--gold-dark)]">
                  <h3 className="text-base font-bold mb-3">{card.title}</h3>
                  {card.content}
                </div>
              </ScrollReveal>
            ))}
          </div>

          {/* Pipeline diagram */}
          <ScrollReveal className="mb-16">
            <h3 className="text-lg font-bold text-center mb-6">
              What Happens When You Click &ldquo;Generate&rdquo;
            </h3>
            <div className="overflow-x-auto py-4" style={{ WebkitOverflowScrolling: 'touch' }}>
              <div className="flex gap-5 min-w-max px-4" style={{ scrollSnapType: 'x mandatory' }}>
                {[
                  {
                    emoji: '📋',
                    num: '01',
                    step: 'Context',
                    body: 'Loads org knowledge, client history, and past deal outcomes into memory.',
                    visualBg: 'rgba(21,33,52,0.06)',
                    numColor: 'var(--navy)',
                  },
                  {
                    emoji: '🔍',
                    num: '02',
                    step: 'Research',
                    body: 'Scrapes prospect website for industry, services, brand voice, and positioning.',
                    visualBg: 'rgba(247,184,68,0.12)',
                    numColor: 'var(--gold-dark)',
                  },
                  {
                    emoji: '💡',
                    num: '03',
                    step: 'Strategy',
                    body: 'Picks the winning angle, tone, pricing strategy, and key themes for the deal.',
                    visualBg: 'rgba(21,33,52,0.06)',
                    numColor: 'var(--navy)',
                  },
                  {
                    emoji: '✍️',
                    num: '04',
                    step: 'Write',
                    body: 'Generates every section — executive summary, architecture, pricing, timeline.',
                    visualBg: 'rgba(247,184,68,0.12)',
                    numColor: 'var(--gold-dark)',
                  },
                  {
                    emoji: '✓',
                    num: '05',
                    step: 'Review',
                    body: 'Quality check: catches blank pricing, TBD timelines, and contradictions.',
                    visualBg: 'rgba(21,33,52,0.06)',
                    numColor: 'var(--navy)',
                  },
                  {
                    emoji: '🧠',
                    num: '06',
                    step: 'Memory',
                    body: 'Saves client insights, deal outcomes, and patterns for the next proposal.',
                    visualBg: 'rgba(247,184,68,0.12)',
                    numColor: 'var(--gold-dark)',
                  },
                ].map((card) => (
                  <div
                    key={card.step}
                    className="flex-shrink-0 w-[300px] bg-white rounded-2xl border-2 border-[var(--gold)] shadow-[0_4px_20px_rgba(247,184,68,0.15)] flex flex-col overflow-hidden"
                    style={{ scrollSnapAlign: 'start' }}
                  >
                    <div
                      className="h-[180px] flex flex-col items-center justify-center gap-2"
                      style={{ background: card.visualBg }}
                    >
                      <span
                        className="text-[42px] font-extrabold tracking-[-0.04em] leading-none"
                        style={{ color: card.numColor }}
                      >
                        {card.num}
                      </span>
                      <span className="text-4xl">{card.emoji}</span>
                    </div>
                    <div className="p-5 flex flex-col flex-1">
                      <h4
                        className="text-base font-bold mb-2"
                        style={{ color: 'var(--navy)' }}
                      >
                        {card.step}
                      </h4>
                      <p className="text-[13px] text-gray-600 leading-relaxed m-0">{card.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-center text-xs text-gray-500 mt-4">
              ← Scroll to see the full pipeline →
            </p>
          </ScrollReveal>

          {/* Audit events */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-6">
            {[
              {
                label: 'AI Generation Events',
                events: [
                  'generate_proposal.requested',
                  'generate_proposal.completed',
                  'generate_proposal.failed',
                ],
              },
              {
                label: 'Kill Switch Events',
                events: [
                  'kill_switch.global.activated',
                  'job.cancelled_by_kill_switch',
                  'kill_switch.org.deactivated',
                ],
              },
              {
                label: 'Billing Events',
                events: [
                  'stripe.subscription.created',
                  'stripe.payment.succeeded',
                  'stripe.payment.failed',
                ],
              },
            ].map((group) => (
              <ScrollReveal key={group.label}>
                <h4 className="text-xs font-bold text-gray-800 mb-3 uppercase tracking-widest">
                  {group.label}
                </h4>
                <ul className="list-none text-[13px] text-gray-600">
                  {group.events.map((event) => (
                    <li key={event} className="py-2 border-b border-gray-200">
                      ✓ {event}
                    </li>
                  ))}
                </ul>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Product Roadmap ───────────────────────── */}
      <section className="px-6 py-20 bg-gray-50">
        <div className="max-w-5xl mx-auto">
          <ScrollReveal className="text-center mb-16">
            <span className="text-xs font-bold tracking-widest uppercase text-gray-500 inline-block mb-3">
              🗺️ What&apos;s Next
            </span>
            <h2
              className="font-extrabold text-[var(--navy)] mb-4"
              style={{ fontSize: 'clamp(32px,5vw,48px)' }}
            >
              Building the Full Revenue Ops Stack
            </h2>
            <p className="text-[17px] text-gray-500 max-w-[600px] mx-auto">
              Boots isn&apos;t just a proposal tool. It&apos;s the foundation for an entire revenue
              operations platform.
            </p>
          </ScrollReveal>

          {/* 3-column roadmap */}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-8">
            <ScrollReveal>
              <div className="bg-white rounded-2xl p-9 border border-gray-200 shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
                <div className="text-xs font-bold text-green-600 uppercase tracking-widest mb-3">
                  ✓ Live Now
                </div>
                <h3 className="text-xl font-semibold mb-6">AI Proposal Engine</h3>
                <ul className="list-none text-sm text-gray-600 leading-loose">
                  {[
                    '🧠 4-agent AI orchestration',
                    '🔍 Auto prospect research',
                    '📝 Client memory & learning',
                    '⚡ 60-second turnaround',
                    '📊 View tracking & analytics',
                    '🔐 Kill switches & audit logs',
                  ].map((item) => (
                    <li key={item} className="mb-3">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={100}>
              <div className="bg-white rounded-2xl p-9 border-2 border-[var(--gold-dark)] shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
                <div className="text-xs font-bold text-[var(--gold-dark)] uppercase tracking-widest mb-3">
                  🏗️ Building Now
                </div>
                <h3 className="text-xl font-semibold mb-6">Contract Dashboard + Quickbooks</h3>
                <ul className="list-none text-sm text-gray-600 leading-loose">
                  {[
                    '📋 Proposal → Contract automation',
                    '✍️ E-signature integration',
                    '💰 Auto-invoice generation',
                    '🔄 Quickbooks Online sync',
                    '📊 Contract status tracking',
                    '💳 Payment status (Stripe sync)',
                  ].map((item) => (
                    <li key={item} className="mb-3">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </ScrollReveal>

            <ScrollReveal delay={200}>
              <div className="bg-white rounded-2xl p-9 border border-gray-200 shadow-[0_4px_20px_rgba(0,0,0,0.04)] opacity-80">
                <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">
                  📅 Planned
                </div>
                <h3 className="text-xl font-semibold mb-6">Revenue Intelligence</h3>
                <ul className="list-none text-sm text-gray-600 leading-loose">
                  {[
                    '📈 Revenue forecasting AI',
                    '🚨 Renewal alerts',
                    '⚠️ Churn risk scoring',
                    '📊 Proposal win/loss analytics',
                    '🎯 CRM integrations (HubSpot, Salesforce)',
                    '💼 Multi-org support',
                  ].map((item) => (
                    <li key={item} className="mb-3">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </ScrollReveal>
          </div>

          {/* Transparency section */}
          <ScrollReveal className="mt-16">
            <div className="bg-white rounded-2xl p-9 border border-gray-200">
              <h3 className="text-lg font-semibold mb-5">What We&apos;re Not Hiding</h3>
              <p className="text-sm text-gray-600 mb-5 leading-relaxed">
                We&apos;re newer than PandaDoc (founded 2015) and Proposify (founded 2013). We
                don&apos;t have 1,000+ templates yet or SOC 2 certification complete.{' '}
                <strong>
                  But we&apos;re shipping faster than anyone else, and we&apos;re transparent about
                  the gaps.
                </strong>
              </p>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
                {[
                  { status: 'Missing', label: 'E-signatures (Q2 2026)', color: '#EA4335' },
                  { status: 'Missing', label: 'CRM integrations (Q2 2026)', color: '#EA4335' },
                  { status: 'In Progress', label: 'SOC 2 Type II audit', color: '#EA4335' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-4 bg-gray-50 rounded-lg"
                    style={{ borderLeft: `3px solid ${item.color}` }}
                  >
                    <div
                      className="text-xs font-bold uppercase mb-1"
                      style={{ color: item.color }}
                    >
                      {item.status}
                    </div>
                    <div className="text-[13px] text-gray-600">{item.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ── Final CTA ─────────────────────────────── */}
      <section className="px-6 py-20 text-center bg-[var(--navy)] text-white">
        <div className="max-w-3xl mx-auto">
          <h2
            className="font-extrabold text-white mb-4"
            style={{ fontSize: 'clamp(32px,5vw,48px)' }}
          >
            Ready to See How It Works?
          </h2>
          <p className="text-[17px] text-white/70 max-w-[560px] mx-auto mb-8 leading-relaxed">
            Try Boots free. No credit card. No templates. Just paste your notes and watch the AI
            think.
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Link
              href="/signup"
              className="inline-block bg-[var(--gold-dark)] text-[var(--navy)] px-8 py-4 rounded-lg font-bold hover:bg-[var(--gold)] transition-colors"
            >
              Start Free →
            </Link>
            <a
              href="mailto:damara@bootsagentai.com?subject=Security%20Review%20Request"
              className="inline-block bg-transparent text-[var(--gold)] px-8 py-4 rounded-lg font-bold transition-colors hover:bg-white/5"
              style={{ border: '1px solid rgba(212,168,67,0.3)' }}
            >
              Request Security Review
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
