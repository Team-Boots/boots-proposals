'use client';

import { CheckCircle } from 'lucide-react';
import ScrollReveal from '@/components/landing/ScrollReveal';

const categories = [
  'Performance',
  'Accessibility',
  'Best Practices',
  'SEO',
] as const;

export default function LighthouseScore() {
  return (
    <section className="bg-white py-16 md:py-20">
      <div className="max-w-4xl mx-auto px-6 text-center">
        <ScrollReveal>
          <p className="text-[var(--gold)] text-sm uppercase tracking-wider font-semibold mb-4">
            Built Right
          </p>
          <div className="text-7xl md:text-8xl font-extrabold text-[#0CCE6B] mb-3">
            100
          </div>
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-8">
            Perfect Lighthouse Score
          </h2>
        </ScrollReveal>

        <ScrollReveal delay={100}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-8 max-w-2xl mx-auto mb-8">
            {categories.map((category) => (
              <div key={category} className="flex flex-col items-center gap-2">
                <CheckCircle size={20} className="text-[#0CCE6B]" />
                <span className="text-gray-900 text-sm font-semibold">{category}</span>
              </div>
            ))}
          </div>
        </ScrollReveal>

        <ScrollReveal delay={200}>
          <p className="text-gray-500 text-base max-w-2xl mx-auto mb-3">
            Enterprise-grade infrastructure. Your proposals run on a platform that scores perfect across speed, accessibility, best practices, and SEO — because your clients deserve a polished experience.
          </p>
          <p className="text-gray-400 text-xs">
            Verified on Vercel · March 2026
          </p>
        </ScrollReveal>
      </div>
    </section>
  );
}
