'use client';

import { useState } from 'react';
import { Loader2, Sparkles, ArrowUp } from 'lucide-react';
import type { ProposalContextAnswers } from '@/lib/types';
import { getActiveSkillId } from '@/lib/skills/launch-handler';

interface SectionAIToolbarProps {
  proposalId: string | null;
  sectionKey: string;
  fieldKey: string;
  context: ProposalContextAnswers;
  currentContent: string;
  onDraftGenerated: (content: string) => void;
  disabled?: boolean;
}

export default function SectionAIToolbar({
  proposalId,
  sectionKey,
  fieldKey,
  context,
  currentContent,
  onDraftGenerated,
  disabled = false,
}: SectionAIToolbarProps) {
  const [draftLoading, setDraftLoading] = useState(false);
  const [improveLoading, setImproveLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDisabled = disabled || !proposalId;
  const canImprove = currentContent.trim().length > 0;

  async function callDraftSection(model: 'haiku' | 'sonnet') {
    if (!proposalId) return;
    setError(null);

    if (model === 'haiku') setDraftLoading(true);
    else setImproveLoading(true);

    try {
      const res = await fetch('/api/proposals/draft-section', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proposalId,
          sectionKey,
          fieldKey,
          context,
          currentContent,
          model,
          skill_id: getActiveSkillId(),
        }),
      });

      const json = await res.json() as { success: boolean; content?: string; error?: string };

      if (!res.ok || !json.success) {
        if (res.status === 429) {
          setError("You've used a lot of AI generations today. Try again in an hour.");
        } else if (res.status === 504) {
          setError('Generation is taking too long. Please try again.');
        } else {
          setError(json.error ?? 'AI generation failed. Please try again.');
        }
        return;
      }

      if (json.content) {
        onDraftGenerated(json.content);
      }
    } catch {
      setError('AI generation failed. Please try again.');
    } finally {
      setDraftLoading(false);
      setImproveLoading(false);
    }
  }

  return (
    <div className="mb-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => callDraftSection('haiku')}
          disabled={isDisabled || draftLoading || improveLoading}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-[#F5A623] text-[#F5A623] rounded-md hover:bg-[#F5A623] hover:text-white transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {draftLoading
            ? <Loader2 size={13} className="animate-spin" />
            : <Sparkles size={13} />}
          {draftLoading ? 'Generating...' : 'Draft with AI'}
        </button>

        <button
          type="button"
          onClick={() => callDraftSection('sonnet')}
          disabled={isDisabled || !canImprove || draftLoading || improveLoading}
          title={!canImprove ? 'Add content first' : 'Improve with Sonnet'}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-[#F5A623] text-[#F5A623] rounded-md hover:bg-[#F5A623] hover:text-white transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {improveLoading
            ? <Loader2 size={13} className="animate-spin" />
            : <ArrowUp size={13} />}
          {improveLoading ? 'Improving...' : 'Improve'}
        </button>
      </div>

      {error && (
        <p className="mt-1.5 text-[13px] text-red-600">{error}</p>
      )}
    </div>
  );
}
