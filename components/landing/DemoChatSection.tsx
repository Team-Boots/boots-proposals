'use client';

import { useState } from 'react';
import DemoOrchestrator, { type DemoType } from '@/components/landing/DemoOrchestrator';
import SalesChat from '@/components/landing/SalesChat';

export default function DemoChatSection() {
  const [activeDemo, setActiveDemo] = useState<DemoType>('idle');
  const [mobileView, setMobileView] = useState<'chat' | 'demo'>('chat');

  return (
    <div className="flex flex-col lg:flex-row items-center gap-8">
      <div className={`lg:w-1/2 ${mobileView === 'demo' ? 'block' : 'hidden lg:block'}`}>
        <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-4 h-[500px] lg:h-[550px]">
          <DemoOrchestrator activeDemo={activeDemo} />
        </div>
      </div>

      <div className={`lg:w-1/2 w-full ${mobileView === 'chat' ? 'block' : 'hidden lg:block'}`}>
        <div className="bg-[var(--navy)] rounded-2xl shadow-lg overflow-hidden h-[500px] lg:h-[550px]">
          <SalesChat onDemoTrigger={setActiveDemo} />
        </div>
      </div>

      <div className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
        <div className="bg-[var(--navy)] border border-white/20 rounded-full p-1 shadow-xl flex">
          <button
            onClick={() => setMobileView('chat')}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${
              mobileView === 'chat' ? 'bg-[var(--gold)] text-[var(--navy)]' : 'text-white/60'
            }`}
          >
            Chat
          </button>
          <button
            onClick={() => setMobileView('demo')}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${
              mobileView === 'demo' ? 'bg-[var(--gold)] text-[var(--navy)]' : 'text-white/60'
            }`}
          >
            Watch Agents
          </button>
        </div>
      </div>
    </div>
  );
}
