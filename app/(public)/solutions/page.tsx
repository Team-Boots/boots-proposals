import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import ScrollReveal from '@/components/landing/ScrollReveal';

export const metadata: Metadata = {
  title: 'Solutions · Boots AI — Built for Your Industry',
  description:
    'Industry-specific proposal solutions for agencies, consultants, freelancers, and services businesses. From beauty studios to real estate firms — Boots sounds like you.',
  alternates: {
    canonical: 'https://agentboots.ai/solutions',
  },
  openGraph: {
    title: 'Solutions — Boots AI',
    description: 'Tailored proposal workflows for your industry.',
    url: 'https://agentboots.ai/solutions',
    siteName: 'Boots AI',
    type: 'website',
    images: [
      {
        url: 'https://agentboots.ai/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Boots AI Industry Solutions',
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const industries = [
  {
    slug: 'beautywellness',
    name: 'Beauty & Wellness',
    description:
      'Win more clients with polished service proposals that showcase your brand and expertise in minutes.',
    bg: '#EDD0E6',
  },
  {
    slug: 'realestate',
    name: 'Real Estate',
    description:
      'From buyer agreements to listing proposals — close deals faster with AI-drafted documents in your voice.',
    bg: '#C8D4F0',
  },
  {
    slug: 'collegeform',
    name: 'Higher Education',
    description:
      'Streamline partnership proposals, grant applications, and vendor agreements for universities and colleges.',
    bg: '#B8DCC6',
  },
  {
    slug: 'construction',
    name: 'Construction & Trades',
    description:
      'Generate bids, scope documents, and subcontractor agreements that keep your projects moving forward.',
    bg: '#E0C8A0',
  },
  {
    slug: 'healthcare',
    name: 'Consulting',
    description:
      'Proposals and SOWs that are pre-loaded with your methodology, pricing, and client-specific positioning.',
    bg: '#C8BAF0',
  },
  {
    slug: 'technology',
    name: 'Health & Fitness',
    description:
      'Win corporate wellness contracts and studio memberships with AI proposals that emphasize your results.',
    bg: '#F8D0B0',
  },
  {
    slug: 'marketing',
    name: 'Marketing & Creative',
    description:
      'Pitch campaigns, brand strategies, and retainer packages with proposals that match your creative energy.',
    bg: '#1e3050',
  },
  {
    slug: 'financialproposal',
    name: 'Financial Services',
    description:
      'Streamline client onboarding, advisory agreements, and service proposals for financial professionals.',
    bg: '#B8CCE8',
  },
  {
    slug: 'event',
    name: 'Event Planning',
    description:
      'Sell your events packages with beautiful proposals that include timelines, pricing tiers, and your signature style.',
    bg: '#ECC0DC',
  },
];

const stories = [
  {
    bg: 'linear-gradient(135deg, #F7E6F0, #EDD0E6)',
    logoColor: '#6B2D5E',
    logoText: 'Hello Gorgeous Med Spa',
    tag: 'Beauty & Wellness',
    headline: 'Beauty studio closes 3× more clients after switching to Boots',
    body: 'How a boutique beauty studio in Chicago went from messy email proposals to polished, branded pitches — and tripled their close rate in 60 days.',
    stats: [
      { value: '3×', label: 'Close rate increase' },
      { value: '~60s', label: 'Per proposal' },
    ],
  },
  {
    bg: 'linear-gradient(135deg, #002147, #0D4A2A)',
    logoColor: '#ffffff',
    logoText: 'UIC',
    tag: 'Higher Education',
    headline: 'University of Illinois Chicago streamlines vendor proposals campus-wide',
    body: "UIC's procurement team cut proposal turnaround from 2 weeks to 2 days — using Boots to auto-draft vendor engagement documents at scale.",
    stats: [
      { value: '7×', label: 'Faster turnaround' },
      { value: '100+', label: 'Docs per semester' },
    ],
  },
  {
    bg: 'linear-gradient(135deg, #E8EDF8, #C8D4F0)',
    logoColor: '#1A2F6B',
    logoText: 'Drohan Real Estate',
    tag: 'Real Estate',
    headline: 'Real estate team sends 40 proposals a month — without a single assistant',
    body: 'A 6-agent real estate team replaced their VA proposal workflow entirely with Boots. Every listing agreement and buyer proposal now writes itself in under a minute.',
    stats: [
      { value: '40+', label: 'Proposals/month' },
      { value: '$0', label: 'Extra headcount' },
    ],
  },
];

export default function SolutionsPage() {
  return (
    <>
      {/* ── Hero ─────────────────────────────────── */}
      <section className="bg-white px-7 pt-20 pb-16 text-center border-b border-gray-200">
        <div className="max-w-[1200px] mx-auto">
          <span className="inline-block text-[11px] font-bold tracking-[0.14em] uppercase text-[var(--gold-dark)] bg-[rgba(247,184,68,0.12)] px-3.5 py-1.5 rounded-full border border-[rgba(247,184,68,0.3)] mb-6">
            Solutions by industry
          </span>
          <h1
            className="font-extrabold tracking-tight leading-[1.08] text-[var(--navy)] max-w-[18ch] mx-auto mb-5"
            style={{ fontSize: 'clamp(2rem,4vw,3.2rem)' }}
          >
            Boots works for
            <br />
            <span className="text-[var(--gold)]">your industry.</span>
          </h1>
          <p className="text-lg text-gray-500 leading-relaxed max-w-[52ch] mx-auto">
            From beauty studios to real estate firms, Boots reads your business and writes proposals
            that sound like you — not a template.
          </p>
        </div>
      </section>

      {/* ── Industry Grid ─────────────────────────── */}
      <section className="bg-white px-7 py-16 pb-24">
        <div className="max-w-[1200px] mx-auto">
          <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-gray-400 mb-7">
            All industries
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {industries.map((industry, i) => (
              <ScrollReveal key={industry.slug} delay={i * 50}>
                <Link
                  href="/signup"
                  className="block rounded-[14px] overflow-hidden border border-gray-200 bg-white cursor-pointer transition-all duration-200 hover:shadow-[0_12px_40px_rgba(0,0,0,0.12)] hover:-translate-y-[3px] no-underline text-inherit"
                >
                  {/* Card image */}
                  <div className="relative h-[220px] overflow-hidden" style={{ background: industry.bg }}>
                    <Image
                      src={`/uploads/png/${industry.slug}.png`}
                      alt={industry.name}
                      fill
                      className="object-cover object-[center_20%]"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  </div>
                  {/* Card body */}
                  <div className="px-5 pt-[18px] pb-5">
                    <h3 className="text-base font-extrabold text-[var(--navy)] mb-1.5 tracking-[-0.01em]">
                      {industry.name}
                    </h3>
                    <p className="text-[13px] text-gray-500 leading-[1.5] m-0">
                      {industry.description}
                    </p>
                  </div>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Customer Stories ──────────────────────── */}
      <section className="bg-gray-50 px-7 py-20 pb-24 border-t border-gray-200">
        <div className="max-w-[1200px] mx-auto">
          <div className="flex justify-between items-end mb-11">
            <h2
              className="font-extrabold tracking-[-0.02em] text-[var(--navy)] m-0"
              style={{ fontSize: 'clamp(1.75rem,3vw,2.5rem)' }}
            >
              Customer stories
            </h2>
            <Link
              href="/blog"
              className="text-sm font-bold text-[var(--gold-dark)] flex items-center gap-1 hover:underline"
            >
              All stories →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {stories.map((story, i) => (
              <ScrollReveal key={story.logoText} delay={i * 80}>
                <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden transition-all duration-200 hover:shadow-[0_12px_40px_rgba(0,0,0,0.1)] hover:-translate-y-[3px]">
                  {/* Story header image */}
                  <div
                    className="h-[180px] flex items-center justify-center relative overflow-hidden"
                    style={{ background: story.bg }}
                  >
                    <span
                      className="text-[22px] font-extrabold tracking-[-0.02em] italic relative z-10"
                      style={{ color: story.logoColor }}
                    >
                      {story.logoText}
                    </span>
                  </div>

                  {/* Story body */}
                  <div className="px-[22px] pt-[22px] pb-6">
                    <div className="text-[10px] font-bold tracking-[0.12em] uppercase text-[var(--gold-dark)] mb-2.5">
                      {story.tag}
                    </div>
                    <h3 className="text-[17px] font-extrabold text-[var(--navy)] leading-[1.25] mb-2.5 tracking-[-0.01em]">
                      {story.headline}
                    </h3>
                    <p className="text-[13px] text-gray-500 leading-[1.55] mb-4">{story.body}</p>

                    {/* Stats */}
                    <div className="flex gap-5 mt-3.5 pt-3.5 border-t border-gray-100">
                      {story.stats.map((stat) => (
                        <div key={stat.label}>
                          <div className="text-[22px] font-extrabold text-[var(--navy)] tracking-[-0.02em]">
                            {stat.value}
                          </div>
                          <div className="text-[11px] text-gray-500 mt-0.5">{stat.label}</div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 text-[13px] font-bold text-[var(--gold-dark)] mt-4">
                      Read the story →
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Bottom CTA ────────────────────────────── */}
      <section className="bg-[var(--navy)] px-7 py-20 text-center">
        <div className="max-w-[640px] mx-auto">
          <div className="text-xs font-bold tracking-widest uppercase text-[var(--gold)] mb-4">
            Built for your industry
          </div>
          <h2
            className="font-extrabold text-white leading-tight mb-5"
            style={{ fontSize: 'clamp(2rem,4vw,3rem)' }}
          >
            Don&apos;t see yours?
            <br />
            Boots figures it out.
          </h2>
          <p className="text-lg text-white/70 leading-relaxed mb-8">
            Paste your URL and Boots reads your business, identifies your industry, and builds your
            brain automatically.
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
