'use client';

import { useEffect, useRef, useState } from 'react';

interface AgentStep {
  agent: string;
  color: string;
  messages: string[];
}

const PIPELINE: AgentStep[] = [
  {
    agent: 'Researcher',
    color: '#60A5FA', // blue
    messages: [
      'Analyzing client background...',
      'Pulling industry benchmarks...',
      'Context gathered.',
    ],
  },
  {
    agent: 'Strategist',
    color: '#A78BFA', // purple
    messages: [
      'Mapping value propositions...',
      'Pricing model selected.',
    ],
  },
  {
    agent: 'Writer',
    color: '#34D399', // green
    messages: [
      'Drafting executive summary...',
      'Writing scope of work...',
      'Building timeline & pricing...',
      'First draft complete.',
    ],
  },
  {
    agent: 'Reviewer',
    color: '#F7B844', // gold
    messages: [
      'Checking consistency...',
      'Polishing language...',
      'Proposal approved.',
    ],
  },
];

const ALL_MESSAGES = PIPELINE.flatMap((step) =>
  step.messages.map((msg) => ({ agent: step.agent, color: step.color, text: msg }))
);

export default function LandingDemoOrchestration() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  const [visibleCount, setVisibleCount] = useState(0);
  const [complete, setComplete] = useState(false);

  // Start when scrolled into view
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setStarted(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStarted(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.3 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Step through messages
  useEffect(() => {
    if (!started) return;
    if (visibleCount >= ALL_MESSAGES.length) {
      const t = setTimeout(() => setComplete(true), 800);
      return () => clearTimeout(t);
    }
    const t = setTimeout(
      () => setVisibleCount((c) => c + 1),
      600 + Math.random() * 400
    );
    return () => clearTimeout(t);
  }, [started, visibleCount]);

  // Auto-restart after completion
  useEffect(() => {
    if (!complete) return;
    const t = setTimeout(() => {
      setComplete(false);
      setVisibleCount(0);
      setStarted(true);
    }, 3000);
    return () => clearTimeout(t);
  }, [complete]);

  return (
    <div ref={containerRef} className="w-full max-w-xl">
      {/* Browser chrome */}
      <div className="bg-[#0d1117] rounded-xl border border-white/10 overflow-hidden shadow-2xl">
        {/* Title bar */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-white/10">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/60" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/60" />
          </div>
          <span className="text-[10px] text-white/30 font-mono ml-2">boots-orchestrator</span>
        </div>

        {/* Agent pipeline indicator */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-white/5">
          {PIPELINE.map((step, i) => {
            const stepMsgs = PIPELINE.slice(0, i).flatMap((s) => s.messages);
            const isActive = visibleCount > stepMsgs.length && visibleCount <= stepMsgs.length + step.messages.length;
            const isDone = visibleCount > stepMsgs.length + step.messages.length;
            return (
              <div key={step.agent} className="flex items-center gap-1">
                {i > 0 && <div className="w-4 h-px bg-white/10" />}
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full transition-all duration-300"
                  style={{
                    background: isActive ? `${step.color}20` : isDone ? `${step.color}15` : 'transparent',
                    color: isActive ? step.color : isDone ? `${step.color}99` : 'rgba(255,255,255,0.2)',
                    border: isActive ? `1px solid ${step.color}40` : '1px solid transparent',
                  }}
                >
                  {step.agent}
                </span>
              </div>
            );
          })}
        </div>

        {/* Messages feed */}
        <div className="p-4 space-y-2 min-h-[280px] max-h-[320px] overflow-y-auto font-mono text-sm">
          {ALL_MESSAGES.slice(0, visibleCount).map((msg, i) => (
            <div key={i} className="flex items-start gap-2 animate-fade-in-up">
              <span className="shrink-0 mt-0.5" style={{ color: msg.color }}>
                &rsaquo;
              </span>
              <span className="text-white/70">
                <span className="font-bold" style={{ color: msg.color }}>
                  [{msg.agent}]
                </span>{' '}
                {msg.text}
              </span>
            </div>
          ))}
          {complete && (
            <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/10 animate-fade-in-up">
              <span className="text-emerald-400">&#10003;</span>
              <span className="text-emerald-400 font-bold">Proposal ready — 47 seconds</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
