'use client';

import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { clearSkillSummary, readSkillSummary } from '@/lib/skills/launch-handler';

interface ActiveSkill {
  id: string;
  name: string;
  emoji: string | null;
}

export default function UploadSkillChip() {
  const [skill, setSkill] = useState<ActiveSkill | null>(null);

  useEffect(() => {
    const summary = readSkillSummary();
    if (summary && summary.target === 'upload') {
      setSkill({ id: summary.id, name: summary.name, emoji: summary.emoji });
    }
  }, []);

  if (!skill) return null;

  return (
    <div
      data-testid="active-skill-chip"
      className="mb-4 flex items-center gap-2 px-3 py-2 bg-[var(--gold)]/10 border border-[var(--gold)]/30 rounded-lg text-xs"
    >
      <Sparkles size={12} className="text-[var(--gold-dark)]" />
      <span className="font-semibold text-[var(--navy)]">Working on:</span>
      {skill.emoji && <span>{skill.emoji}</span>}
      <span className="text-[var(--navy)]">{skill.name}</span>
      <button
        type="button"
        onClick={() => {
          clearSkillSummary();
          setSkill(null);
        }}
        aria-label="Clear active skill"
        className="ml-auto text-gray-400 hover:text-gray-700"
      >
        <X size={12} />
      </button>
    </div>
  );
}
