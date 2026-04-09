'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, ChevronRight, ChevronDown } from 'lucide-react';

export interface BrainRevealData {
  companyName: string | null;
  industry: string | null;
  tone: string | null;
  services: string[];
  pricing: string | null;
  intelligenceSource: 'website' | 'linkedin' | 'manual' | null;
  sourceDetail: string | null; // e.g. the domain name
}

interface Props {
  data: BrainRevealData;
}

// Graceful-degradation copy for when a field is thin or empty.
// The welcome page MUST NOT show "Industry: null" — it shows a warm placeholder
// that positions the gap as something that will improve over time.
const PLACEHOLDERS = {
  companyName: 'Your company',
  industry: "I'll learn your industry as you create proposals",
  tone: "I'll pick up your tone from your first few proposals",
  services: "I'll learn your services as you add them",
  pricing: "I'll learn your pricing model as you create proposals",
  source: 'Manually entered during onboarding',
} as const;

function sourceLine(src: BrainRevealData['intelligenceSource'], detail: string | null): string {
  if (src === 'website' && detail) return `Inferred from your website — ${detail}`;
  if (src === 'website') return 'Inferred from your website';
  if (src === 'linkedin') return 'Inferred from your LinkedIn profile';
  if (src === 'manual') return PLACEHOLDERS.source;
  return PLACEHOLDERS.source;
}

export default function BrainRevealCard({ data }: Props) {
  const router = useRouter();
  const [servicesExpanded, setServicesExpanded] = useState(false);

  const services = data.services.filter(Boolean);
  const visibleServices = servicesExpanded ? services : services.slice(0, 3);
  const hasMoreServices = services.length > 3;

  return (
    <div className="rounded-2xl overflow-hidden shadow-lg bg-[#FDF9F3] border border-[var(--navy)]/10">
      {/* Dark header — the "concierge dossier" tab */}
      <div className="bg-[var(--navy)] text-white px-6 py-4 flex items-center gap-3">
        <Sparkles size={18} className="text-[var(--gold)]" />
        <div>
          <p className="text-xs text-white/60 uppercase tracking-wider font-semibold">
            Business Brain
          </p>
          <p className="text-sm font-bold">Here&apos;s what I learned</p>
        </div>
      </div>

      {/* Cream body */}
      <div className="px-8 py-7 space-y-5">
        {/* Company name — hero line */}
        <div>
          <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-1">
            Company
          </p>
          <p className="text-2xl font-bold text-[var(--navy)]">
            {data.companyName || PLACEHOLDERS.companyName}
          </p>
        </div>

        {/* Two-column facts grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[var(--navy)]/10">
          <Fact
            label="Industry"
            value={data.industry}
            placeholder={PLACEHOLDERS.industry}
          />
          <Fact
            label="Voice / Tone"
            value={data.tone}
            placeholder={PLACEHOLDERS.tone}
          />
          <Fact
            label="Pricing model"
            value={data.pricing}
            placeholder={PLACEHOLDERS.pricing}
          />
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-1">
              Services detected
            </p>
            {services.length === 0 ? (
              <p className="text-sm text-gray-400 italic">{PLACEHOLDERS.services}</p>
            ) : (
              <>
                <p className="text-sm text-[var(--navy)] font-semibold mb-1">
                  {services.length} {services.length === 1 ? 'service' : 'services'}
                </p>
                <ul className="text-sm text-gray-700 space-y-0.5">
                  {visibleServices.map((service, i) => (
                    <li key={i} className="truncate">• {service}</li>
                  ))}
                </ul>
                {hasMoreServices && (
                  <button
                    type="button"
                    onClick={() => setServicesExpanded((v) => !v)}
                    className="mt-1 flex items-center gap-0.5 text-xs text-[var(--navy)]/60 hover:text-[var(--navy)] transition-colors"
                  >
                    {servicesExpanded ? (
                      <>
                        <ChevronDown size={12} /> Show less
                      </>
                    ) : (
                      <>
                        <ChevronRight size={12} /> Show {services.length - 3} more
                      </>
                    )}
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Source attribution */}
        <p className="text-xs text-gray-500 italic pt-3 border-t border-[var(--navy)]/10">
          {sourceLine(data.intelligenceSource, data.sourceDetail)}
        </p>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={() => router.push('/settings/brain')}
          className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-[var(--navy)] text-white font-bold text-sm rounded-xl hover:bg-[var(--navy)]/90 transition-colors"
        >
          Review your business brain
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

function Fact({
  label,
  value,
  placeholder,
}: {
  label: string;
  value: string | null;
  placeholder: string;
}) {
  return (
    <div>
      <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold mb-1">
        {label}
      </p>
      {value ? (
        <p className="text-sm text-[var(--navy)] font-semibold">{value}</p>
      ) : (
        <p className="text-sm text-gray-400 italic">{placeholder}</p>
      )}
    </div>
  );
}
