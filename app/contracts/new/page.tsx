'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { MessageSquare, ClipboardList, ArrowRight } from 'lucide-react';
import PortalHeader from '@/components/PortalHeader';
import { BootsAvatarMark } from '@/components/BootsLogo';
import TemplatePicker from '@/components/templates/TemplatePicker';
import ContractEditor from '@/components/ContractEditor';

function ContractNewContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // If ?blank=true, render the editor directly
  if (searchParams.get('blank') === 'true') {
    return <ContractEditor />;
  }

  const cards = [
    {
      title: 'Chat to Contract',
      description: 'Tell Boots about your deal and get a ready-to-sign contract.',
      icon: MessageSquare,
      iconBg: 'bg-blue-50',
      iconColor: 'text-blue-600',
      href: '/contracts/new/chat',
    },
    {
      title: 'Notes to Contract',
      description: 'Paste your scope of work or meeting notes and let AI draft the agreement.',
      icon: ClipboardList,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
      href: '/contracts/new/notes',
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--apple-gray)]">
      <PortalHeader activeTab="contracts" />

      <main className="max-w-2xl mx-auto px-8 py-12">
        {/* Greeting */}
        <div className="flex items-center gap-3 mb-8">
          <BootsAvatarMark size={44} />
          <h1 className="text-gray-900 font-bold text-2xl">
            Let&apos;s draft your contract.
          </h1>
        </div>

        {/* Template Picker (optional) */}
        <TemplatePicker docType="contract" onSelect={() => {}} />

        {/* Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                onClick={() => router.push(card.href)}
                className="bg-white border border-gray-100 shadow-sm rounded-xl p-6 hover:shadow-md hover:border-gray-200 transition-all text-left flex flex-col"
              >
                <div className={`w-10 h-10 rounded-xl ${card.iconBg} flex items-center justify-center mb-4`}>
                  <Icon size={20} className={card.iconColor} />
                </div>
                <h3 className="text-gray-900 font-bold text-sm mb-1">{card.title}</h3>
                <p className="text-gray-500 text-xs leading-relaxed flex-1">{card.description}</p>
                <div className="flex items-center gap-1 text-[var(--gold)] text-xs font-semibold mt-4">
                  Get Started <ArrowRight size={12} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Skip link */}
        <div className="text-center">
          <button
            onClick={() => router.push('/contracts/new?blank=true')}
            className="text-sm text-gray-400 hover:text-gray-600 transition-colors"
          >
            Skip to blank editor
          </button>
        </div>
      </main>
    </div>
  );
}

export default function ContractNewPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--apple-gray)] flex items-center justify-center"><div className="text-gray-500">Loading...</div></div>}>
      <ContractNewContent />
    </Suspense>
  );
}
