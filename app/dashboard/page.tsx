'use client';

import { FileText, ScrollText, LayoutTemplate, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import PortalHeader from '@/components/PortalHeader';

const FEATURES = [
  {
    title: 'Build Template',
    description: 'Chat with Boots AI to build industry-specific templates for proposals, contracts, and SOWs.',
    href: '/templates/new',
    icon: LayoutTemplate,
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
    sparkle: true,
  },
  {
    title: 'Create Proposal',
    description: 'Build a professional proposal with AI — chat, paste notes, or let agents handle it.',
    href: '/proposals/new',
    icon: FileText,
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-600',
  },
  {
    title: 'Create Contract',
    description: 'Draft a binding contract tailored to your project scope and terms.',
    href: '/contracts/new',
    icon: ScrollText,
    iconBg: 'bg-purple-50',
    iconColor: 'text-purple-600',
  },
];

export default function DashboardPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <style>{`
        @keyframes sparkle {
          0%, 100% { opacity: 0.3; transform: scale(0.8) rotate(0deg); }
          50% { opacity: 1; transform: scale(1.2) rotate(15deg); }
        }
      `}</style>
      <PortalHeader activeTab="dashboard" />

      <main className="max-w-5xl mx-auto px-8 py-12">
        <h2 className="text-gray-900 font-bold text-2xl mb-2">Welcome back</h2>
        <p className="text-gray-500 text-sm mb-10">What would you like to work on today?</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="bg-white border border-gray-100 shadow-sm rounded-xl p-6 hover:shadow-md hover:border-gray-200 transition-all flex flex-col"
              >
                <div className="relative w-12 h-12 mb-4">
                  <div className={`w-12 h-12 rounded-xl ${feature.iconBg} flex items-center justify-center`}>
                    <Icon size={24} className={feature.iconColor} />
                  </div>
                  {feature.sparkle && (
                    <>
                      <Sparkles
                        size={14}
                        className="absolute -top-1.5 -right-1.5 text-amber-400 animate-[sparkle_2s_ease-in-out_infinite]"
                      />
                      <Sparkles
                        size={10}
                        className="absolute -top-0.5 right-3 text-amber-300 animate-[sparkle_2s_ease-in-out_infinite_0.7s]"
                      />
                    </>
                  )}
                </div>
                <h3 className="text-gray-900 font-bold text-lg mb-1">{feature.title}</h3>
                <p className="text-gray-500 text-sm mb-6 flex-1">{feature.description}</p>
                <button
                  onClick={() => router.push(feature.href)}
                  className="w-full py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
                >
                  Get Started &rarr;
                </button>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
