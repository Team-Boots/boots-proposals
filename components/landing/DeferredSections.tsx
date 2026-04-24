'use client';

import dynamic from 'next/dynamic';

export const DemoChatSection = dynamic(() => import('./DemoChatSection'), {
  ssr: false,
  loading: () => (
    <div className="flex flex-col lg:flex-row items-center gap-8">
      <div className="lg:w-1/2 w-full">
        <div className="bg-white rounded-2xl shadow-lg border border-gray-200 h-[500px] lg:h-[550px] animate-pulse" />
      </div>
      <div className="lg:w-1/2 w-full">
        <div className="bg-[var(--navy)] rounded-2xl shadow-lg h-[500px] lg:h-[550px] animate-pulse opacity-60" />
      </div>
    </div>
  ),
});

export const AnimatedStat = dynamic(() => import('./AnimatedStat'), {
  ssr: false,
  loading: () => <div className="text-center h-16" />,
});

export const LighthouseScore = dynamic(() => import('./LighthouseScore'), {
  ssr: false,
});
