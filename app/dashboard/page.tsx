'use client';

import { FileText, ScrollText, Zap, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import PortalHeader from '@/components/PortalHeader';

const FEATURES = [
  {
    title: 'Create Your Proposal',
    description: 'Build a professional proposal from scratch with our guided wizard.',
    href: '/proposals/new',
    icon: FileText,
    iconBg: 'bg-blue-50',
    iconColor: 'text-blue-600',
  },
  {
    title: 'Create Your Contract',
    description: 'Draft a binding contract tailored to your project scope and terms.',
    href: '/contracts/new',
    icon: ScrollText,
    iconBg: 'bg-purple-50',
    iconColor: 'text-purple-600',
  },
  {
    title: 'Agent Proposal Orchestration',
    description: 'Let Boots AI agents research, strategize, and write your proposal.',
    href: '/generate',
    icon: Zap,
    iconBg: 'bg-amber-50',
    iconColor: 'text-amber-600',
  },
  {
    title: 'AI Generation Tools',
    description: 'Upload PDF, DOCX, or Meeting Notes and let AI do the heavy lifting.',
    href: '/contracts/new',
    icon: Sparkles,
    iconBg: 'bg-emerald-50',
    iconColor: 'text-emerald-600',
  },
];

export default function DashboardPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="dashboard" />

      <main className="max-w-5xl mx-auto px-8 py-12">
        <h2 className="text-gray-900 font-bold text-2xl mb-2">Welcome back</h2>
        <p className="text-gray-500 text-sm mb-10">What would you like to work on today?</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="bg-white border border-gray-100 shadow-sm rounded-xl p-6 hover:shadow-md hover:border-gray-200 transition-all flex flex-col"
              >
                <div className={`w-12 h-12 rounded-xl ${feature.iconBg} flex items-center justify-center mb-4`}>
                  <Icon size={24} className={feature.iconColor} />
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
