'use client';

import { useEffect, useRef, useState } from 'react';

const competitors = [
  { name: 'LawDepot', time: '30 min', pct: 100, color: 'bg-gray-500' },
  { name: 'PandaDoc', time: '20 min', pct: 66, color: 'bg-gray-400' },
  { name: 'Boots AI', time: '60 sec', pct: 3, color: 'bg-[var(--gold)]', highlight: true },
];

export default function CompetitorComparison() {
  const ref = useRef<HTMLDivElement>(null);
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setAnimate(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setAnimate(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="space-y-5 max-w-lg">
      {competitors.map((c) => (
        <div key={c.name}>
          <div className="flex items-center justify-between mb-2">
            <span className={`text-sm font-semibold ${c.highlight ? 'text-[var(--gold)]' : 'text-gray-500'}`}>
              {c.name}
            </span>
            <span className={`text-sm font-bold ${c.highlight ? 'text-[var(--gold)]' : 'text-gray-400'}`}>
              {c.time}
            </span>
          </div>
          <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${c.color} transition-all duration-1000 ease-out`}
              style={{ width: animate ? `${Math.max(c.pct, 4)}%` : '0%' }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
