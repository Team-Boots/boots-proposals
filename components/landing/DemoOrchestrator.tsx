'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DemoType = 'idle' | 'onboarding' | 'proposal' | 'enterprise';

interface DemoOrchestratorProps {
  activeDemo: DemoType;
  onDemoComplete?: () => void;
}

interface DemoMessage {
  agent: string;
  color: string;
  text: string;
}

interface AgentStep {
  agent: string;
  color: string;
  messages: string[];
}

// ---------------------------------------------------------------------------
// Agent colors
// ---------------------------------------------------------------------------

const COLORS = {
  researcher: '#60A5FA',
  strategist: '#A78BFA',
  writer: '#34D399',
  reviewer: '#F7B844',
  system: '#60A5FA',
  audit: '#A78BFA',
} as const;

// ---------------------------------------------------------------------------
// Demo sequences
// ---------------------------------------------------------------------------

const ONBOARDING_PIPELINE: AgentStep[] = [
  {
    agent: 'Researcher',
    color: COLORS.researcher,
    messages: [
      'Scanning website...',
      'Reading page content...',
      'Found 4 services',
      'Analyzing tone of voice...',
    ],
  },
  {
    agent: 'Strategist',
    color: COLORS.strategist,
    messages: [
      'Mapping service categories...',
      'Identifying differentiators...',
      'Industry classification: complete',
    ],
  },
  {
    agent: 'Writer',
    color: COLORS.writer,
    messages: [
      'Composing business profile...',
      'Formatting service descriptions...',
    ],
  },
  {
    agent: 'Reviewer',
    color: COLORS.reviewer,
    messages: [
      'Verifying extracted data...',
      'Profile verified.',
    ],
  },
];

const PROPOSAL_PIPELINE: AgentStep[] = [
  {
    agent: 'Researcher',
    color: COLORS.researcher,
    messages: [
      'Analyzing client background...',
      'Pulling industry benchmarks...',
      'Context gathered.',
    ],
  },
  {
    agent: 'Strategist',
    color: COLORS.strategist,
    messages: [
      'Mapping value propositions...',
      'Pricing model selected.',
    ],
  },
  {
    agent: 'Writer',
    color: COLORS.writer,
    messages: [
      'Drafting executive summary...',
      'Writing scope of work...',
      'Building timeline & pricing...',
      'First draft complete.',
    ],
  },
  {
    agent: 'Reviewer',
    color: COLORS.reviewer,
    messages: [
      'Checking consistency...',
      'Polishing language...',
      'Proposal approved.',
    ],
  },
];

const ENTERPRISE_PIPELINE: AgentStep[] = [
  {
    agent: 'System',
    color: COLORS.system,
    messages: [
      'Kill switch check: Active',
      'Org isolation verified: tenant_abc',
      'Role check: owner \u2192 full access',
    ],
  },
  {
    agent: 'Audit',
    color: COLORS.audit,
    messages: [
      'Proposal generation logged',
      'Token usage recorded: 2,847 tokens',
      'Cost tracked: $0.12',
    ],
  },
  {
    agent: 'System',
    color: COLORS.writer, // green for the final governance check
    messages: [
      'All governance checks passed',
    ],
  },
];

const COMPLETION_MESSAGES: Record<Exclude<DemoType, 'idle'>, string> = {
  onboarding: 'Business profile ready \u2014 28 seconds',
  proposal: 'Proposal ready \u2014 47 seconds',
  enterprise: 'Enterprise-grade controls active',
};

const DEMO_LABELS: Record<DemoType, string> = {
  idle: '',
  onboarding: 'onboarding',
  proposal: 'proposal',
  enterprise: 'enterprise',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getPipeline(demo: DemoType): AgentStep[] {
  switch (demo) {
    case 'onboarding':
      return ONBOARDING_PIPELINE;
    case 'proposal':
      return PROPOSAL_PIPELINE;
    case 'enterprise':
      return ENTERPRISE_PIPELINE;
    default:
      return [];
  }
}

function flattenPipeline(pipeline: AgentStep[]): DemoMessage[] {
  return pipeline.flatMap((step) =>
    step.messages.map((msg) => ({ agent: step.agent, color: step.color, text: msg }))
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function DemoOrchestrator({ activeDemo, onDemoComplete }: DemoOrchestratorProps) {
  const feedRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(0);
  const [complete, setComplete] = useState(false);

  const pipeline = getPipeline(activeDemo);
  const allMessages = flattenPipeline(pipeline);

  // Reset state when activeDemo changes
  useEffect(() => {
    setVisibleCount(0);
    setComplete(false);
  }, [activeDemo]);

  // Step through messages
  useEffect(() => {
    if (activeDemo === 'idle') return;
    if (visibleCount >= allMessages.length) {
      const t = setTimeout(() => setComplete(true), 800);
      return () => clearTimeout(t);
    }
    const delay = 500 + Math.random() * 400; // 500-900ms
    const t = setTimeout(() => setVisibleCount((c) => c + 1), delay);
    return () => clearTimeout(t);
  }, [activeDemo, visibleCount, allMessages.length]);

  // Call onDemoComplete when done
  const onDemoCompleteRef = useRef(onDemoComplete);
  useEffect(() => {
    onDemoCompleteRef.current = onDemoComplete;
  }, [onDemoComplete]);

  useEffect(() => {
    if (complete) {
      onDemoCompleteRef.current?.();
    }
  }, [complete]);

  // Auto-scroll feed — use smooth scrollIntoView on last message to avoid layout jump
  const lastMsgRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (lastMsgRef.current) {
      lastMsgRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [visibleCount, complete]);

  // Build unique pipeline steps for the indicator (deduplicate agent names)
  const indicatorSteps = useCallback(() => {
    const seen = new Set<string>();
    const steps: AgentStep[] = [];
    for (const step of pipeline) {
      if (!seen.has(step.agent)) {
        seen.add(step.agent);
        steps.push(step);
      }
    }
    return steps;
  }, [pipeline]);

  const uniqueSteps = indicatorSteps();

  return (
    <div className="w-full h-full flex flex-col">
      {/* Browser chrome */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-lg flex flex-col h-full">
        {/* Title bar */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          </div>
          <span className="text-[10px] text-gray-400 font-mono ml-2">boots-orchestrator</span>
          {activeDemo !== 'idle' && (
            <span className="text-[10px] text-gray-300 font-mono ml-auto">
              {DEMO_LABELS[activeDemo]}
            </span>
          )}
        </div>

        {/* Agent pipeline indicator */}
        {activeDemo !== 'idle' && uniqueSteps.length > 0 && (
          <div className="flex items-center gap-1 px-4 py-2 border-b border-gray-50">
            {uniqueSteps.map((step, i) => {
              // Calculate message offsets for this unique agent across all pipeline entries
              let startIdx = 0;
              let endIdx = 0;
              let found = false;
              for (const s of pipeline) {
                if (s.agent === step.agent && !found) {
                  startIdx = flattenPipeline(pipeline.slice(0, pipeline.indexOf(s))).length;
                  found = true;
                }
                if (s.agent === step.agent) {
                  endIdx = flattenPipeline(
                    pipeline.slice(0, pipeline.indexOf(s) + 1)
                  ).length;
                }
              }

              const isActive = visibleCount > startIdx && visibleCount <= endIdx;
              const isDone = visibleCount > endIdx;

              return (
                <div key={step.agent} className="flex items-center gap-1">
                  {i > 0 && <div className="w-4 h-px bg-gray-200" />}
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full transition-all duration-300"
                    style={{
                      background: isActive ? `${step.color}20` : isDone ? `${step.color}10` : 'transparent',
                      color: isActive ? step.color : isDone ? `${step.color}99` : '#d1d5db',
                      border: isActive ? `1px solid ${step.color}40` : '1px solid transparent',
                    }}
                  >
                    {step.agent}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Messages feed / Idle state */}
        {activeDemo === 'idle' ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-300">
            <span className="text-4xl font-bold mb-2" style={{ fontFamily: 'var(--font-mono, monospace)' }}>
              B.
            </span>
            <span className="text-sm">Waiting for Boots...</span>
          </div>
        ) : (
          <div
            ref={feedRef}
            className="flex-1 p-4 space-y-2 overflow-y-auto font-mono text-sm"
          >
            {allMessages.slice(0, visibleCount).map((msg, i) => (
              <div
                key={i}
                ref={i === visibleCount - 1 && !complete ? lastMsgRef : undefined}
                className="flex items-start gap-2 animate-fade-in-up"
              >
                <span className="shrink-0 mt-0.5" style={{ color: msg.color }}>
                  &rsaquo;
                </span>
                <span className="text-gray-600">
                  <span className="font-bold" style={{ color: msg.color }}>
                    [{msg.agent}]
                  </span>{' '}
                  {msg.text}
                </span>
              </div>
            ))}
            {complete && (
              <div ref={lastMsgRef} className="flex items-center gap-2 mt-4 pt-3 border-t border-gray-200 animate-fade-in-up">
                <span className="text-emerald-500">&#10003;</span>
                <span className="text-emerald-600 font-bold">
                  {COMPLETION_MESSAGES[activeDemo as Exclude<DemoType, 'idle'>]}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
