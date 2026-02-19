'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import Image from 'next/image';
import Link from 'next/link';
import { FileText, Zap, Share2, Sparkles } from 'lucide-react';

const features = [
  {
    icon: Sparkles,
    title: 'Magic Conversation',
    description:
      'Forget complex forms. Just chat with Boots like a project manager. He gathers the details and handles the heavy lifting.',
  },
  {
    icon: Zap,
    title: 'Ready in 60 Seconds',
    description:
      'From a quick chat to a professional PDF in under a minute. Spend less time writing and more time building.',
  },
  {
    icon: FileText,
    title: 'Smart Contracts',
    description:
      'Generate bulletproof service agreements with auto-injected terms, payment schedules, and legal boilerplate.',
  },
  {
    icon: Share2,
    title: 'Branded Live Links',
    description:
      'Send your clients a high-end, branded experience. Track exactly when they view and engage with your pitch.',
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
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--gold)]/10 border border-[var(--gold)]/20 text-[var(--gold-dark)] text-xs font-bold uppercase tracking-wider mb-6">
          <Sparkles className="w-3 h-3" />
          The World&apos;s First Conversational Proposal Platform
        </div>
        <h1 className="text-4xl md:text-6xl lg:text-7xl font-extrabold text-[var(--navy)] leading-tight tracking-tight">
          Stop Filling Forms.
          <br />
          <span className="text-[var(--gold-dark)]">Start Chatting Deals.</span>
        </h1>
        <p className="mt-6 text-lg md:text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed">
          The fastest way to close your next client. Tell Boots about your project, 
          and watch him build a professional proposal in under 60 seconds.
        </p>
        <div className="mt-10 flex items-center justify-center gap-4 flex-wrap">
          <Link
            href="/signup"
            className="px-8 py-4 bg-[var(--navy)] text-white font-bold rounded-lg hover:bg-[#1a2536] transition-all shadow-xl hover:shadow-2xl hover:-translate-y-0.5 text-base"
          >
            Start Building with Boots &mdash; Free
          </Link>
          <Link
            href="/pricing"
            className="px-8 py-4 border-2 border-gray-200 text-gray-700 font-bold rounded-lg hover:border-[var(--gold)] hover:text-[var(--gold-dark)] transition-all text-base"
          >
            See Pricing
          </Link>
        </div>
      </section>

      {/* Mock Chat Demo */}
      <section className="max-w-4xl mx-auto px-6 py-12">
        <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
          <div className="bg-gray-50 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-[var(--gold)] flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[var(--navy)]" />
              </div>
              <span className="font-bold text-gray-900">Chatting with Boots Agent</span>
            </div>
            <div className="flex gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
              <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            </div>
          </div>
          <div className="p-8 space-y-6 bg-gradient-to-b from-white to-gray-50">
            <div className="flex gap-3">
              <Image src="https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/builder3.jpg" alt="Boots" width={40} height={40} className="rounded-full shadow-sm" />
              <div className="bg-gray-100 rounded-2xl rounded-tl-none px-5 py-3 text-sm text-gray-800 shadow-sm max-w-[80%]">
                Hey! I&apos;m Boots. Ready to build that proposal? What&apos;s the client name and project?
              </div>
            </div>
            <div className="flex gap-3 justify-end">
              <div className="bg-[var(--navy)] text-white rounded-2xl rounded-tr-none px-5 py-3 text-sm shadow-md max-w-[80%]">
                It&apos;s for &quot;Hello Gorgeous Med Spa&quot;. We&apos;re building them a Voice AI Receptionist for booking and FAQs.
              </div>
            </div>
            <div className="flex gap-3">
              <Image src="https://gqqzaphchpedaczatonq.supabase.co/storage/v1/object/public/Images/builder3.jpg" alt="Boots" width={40} height={40} className="rounded-full shadow-sm" />
              <div className="bg-gray-100 rounded-2xl rounded-tl-none px-5 py-3 text-sm text-gray-800 shadow-sm max-w-[80%]">
                Got it! A Voice AI system for Hello Gorgeous. What&apos;s the budget and timeline for this build?
              </div>
            </div>
            <div className="flex gap-3 justify-end">
              <div className="bg-[var(--navy)] text-white rounded-2xl rounded-tr-none px-5 py-3 text-sm shadow-md max-w-[80%]">
                Budget is $5k - $15k. Need it live in 3 weeks. Ready to generate!
              </div>
            </div>
            <div className="pt-4 border-t border-gray-100">
              <div className="flex items-center justify-between bg-[var(--gold)]/10 rounded-2xl p-4 border border-[var(--gold)]/30">
                <div className="flex items-center gap-3 text-[var(--gold-dark)]">
                  <Zap className="w-5 h-5 fill-current" />
                  <span className="font-bold text-sm">Boots has everything he needs!</span>
                </div>
                <div className="px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-xs rounded-lg uppercase tracking-wider shadow-sm">
                  Generating Proposal...
                </div>
              </div>
            </div>
          </div>
        </div>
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
