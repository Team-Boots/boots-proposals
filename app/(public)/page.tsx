'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import Link from 'next/link';
import { FileText, Zap, Users, Share2, Sparkles } from 'lucide-react';

const features = [
  {
    icon: Zap,
    title: 'AI Proposals in 60 Seconds',
    description:
      'Upload a brief or describe your project. Our AI generates a polished, professional proposal ready to send.',
  },
  {
    icon: FileText,
    title: 'Contracts & Agreements',
    description:
      'Auto-generate services agreements with your terms, payment schedules, and legal boilerplate.',
  },
  {
    icon: Users,
    title: 'Client Management',
    description:
      'Track clients, projects, and proposal history in one place. Multi-team support built in.',
  },
  {
    icon: Share2,
    title: 'Public Share Links',
    description:
      'Share proposals and contracts via branded public links. Track views and engagement.',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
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
      {/* Launch Banner */}
      <div className="bg-[var(--navy)] border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-center gap-2 text-sm">
          <Sparkles className="w-4 h-4 text-[var(--gold)]" />
          <span className="text-white/90 font-medium">
            Now Live &mdash; AI-powered proposals & contracts for small business
          </span>
          <span className="ml-2 px-2 py-0.5 bg-[var(--gold)]/20 text-[var(--gold)] text-xs font-bold rounded-full uppercase tracking-wide">
            Free to Start
          </span>
        </div>
      </div>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-6 pt-20 pb-16 text-center">
        <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-[var(--navy)] leading-tight tracking-tight">
          Professional Proposals,
          <br />
          <span className="text-[var(--gold-dark)]">Powered by Boots AI</span>
        </h1>
        <p className="mt-6 text-lg md:text-xl text-gray-600 max-w-2xl mx-auto">
          Tell Boots what you need. Get a polished proposal or contract in under a minute.
          Built for small businesses that close deals fast.
        </p>
        <div className="mt-10 flex items-center justify-center gap-4 flex-wrap">
          <Link
            href="/signup"
            className="px-8 py-3.5 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-base"
          >
            Start Free &mdash; No Credit Card
          </Link>
          <Link
            href="/pricing"
            className="px-8 py-3.5 border-2 border-gray-200 text-gray-700 font-semibold rounded-lg hover:border-gray-300 hover:bg-gray-50 transition-colors text-base"
          >
            See Pricing
          </Link>
        </div>
        <p className="mt-4 text-sm text-gray-400">
          Free forever plan available. No credit card required to get started.
        </p>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {features.map((f) => (
            <div
              key={f.title}
              className="p-6 rounded-xl border border-white/10 bg-[#1a2536] hover:bg-[#1f2d42] hover:shadow-lg transition-all"
            >
              <div className="w-10 h-10 rounded-lg bg-[var(--gold)]/20 flex items-center justify-center mb-4">
                <f.icon className="w-5 h-5 text-[var(--gold)]" />
              </div>
              <h3 className="font-bold text-white text-lg mb-2">
                {f.title}
              </h3>
              <p className="text-white/60 text-sm leading-relaxed">
                {f.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Social proof placeholder */}
      <section className="bg-[var(--navy)]">
        <div className="max-w-4xl mx-auto px-6 py-16 text-center">
          <p className="text-sm font-semibold text-[var(--gold)] uppercase tracking-wider mb-3">
            Trusted by Small Businesses
          </p>
          <p className="text-2xl font-bold text-white">
            &ldquo;We went from spending 3 hours on proposals to under 2 minutes.&rdquo;
          </p>
          <p className="mt-4 text-white/50 text-sm">
            &mdash; Toxicology Research Lab Director
          </p>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-6 py-20 text-center">
        <h2 className="text-3xl font-extrabold text-[var(--navy)] mb-4">
          Ready to close deals faster?
        </h2>
        <p className="text-gray-600 mb-8 max-w-lg mx-auto">
          Create your free account in 30 seconds. No credit card required.
          Chat with Boots AI and get your first proposal today.
        </p>
        <Link
          href="/signup"
          className="inline-block px-10 py-4 bg-[var(--gold)] text-[var(--navy)] font-bold rounded-lg hover:bg-[var(--gold-dark)] transition-colors text-lg"
        >
          Start Free &mdash; No Credit Card
        </Link>
        <p className="mt-3 text-xs text-gray-400">
          3 free AI proposals every month. Upgrade anytime.
        </p>
      </section>
    </>
  );
}
