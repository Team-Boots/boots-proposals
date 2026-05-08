'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Pin, Plus, Sparkles, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import type { Skill, SkillTarget } from '@/lib/skills/types';
import { applySkillLaunch, planSkillLaunch } from '@/lib/skills/launch-handler';
import SkillCreatorDialog from './SkillCreatorDialog';

interface SkillSuggestion {
  name: string;
  emoji: string;
  target: SkillTarget;
  seed_prompt: string | null;
  industry: string | null;
}

interface Props {
  initialSkills: Skill[];
}

const SUGGESTIONS_DISMISSED_KEY = 'boots_skill_suggestions_dismissed';

export default function SkillsRow({ initialSkills }: Props) {
  const router = useRouter();
  const [skills, setSkills] = useState<Skill[]>(initialSkills);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [creatorPrefill, setCreatorPrefill] = useState<SkillSuggestion | null>(null);
  const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
  const [suggestions, setSuggestions] = useState<SkillSuggestion[]>([]);
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false);

  // Load + dismissal state for starter suggestions when the org has zero skills.
  useEffect(() => {
    if (skills.length > 0) return;
    if (typeof window !== 'undefined' && window.localStorage.getItem(SUGGESTIONS_DISMISSED_KEY) === 'true') {
      setSuggestionsDismissed(true);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/skills/suggest');
        if (!res.ok) return;
        const data = (await res.json()) as SkillSuggestion[];
        if (!cancelled) setSuggestions(data);
      } catch {
        // soft-fail — no suggestions is fine, the empty state still works
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [skills.length]);

  function dismissSuggestions() {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SUGGESTIONS_DISMISSED_KEY, 'true');
    }
    setSuggestionsDismissed(true);
  }

  async function handleLaunch(skill: Skill) {
    const plan = planSkillLaunch(skill);
    applySkillLaunch(plan);
    // Fire-and-forget usage tick — don't block navigation on the network.
    void fetch(`/api/skills/${skill.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bump_usage: true }),
    }).catch(() => {
      // soft-fail — usage telemetry is best-effort
    });
    router.push(plan.route);
  }

  async function handleTogglePin(skill: Skill) {
    const next = !skill.is_pinned;
    setSkills((prev) =>
      [...prev.map((s) => (s.id === skill.id ? { ...s, is_pinned: next } : s))].sort(sortSkills),
    );
    const res = await fetch(`/api/skills/${skill.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_pinned: next }),
    });
    if (!res.ok) {
      // Roll back optimistic update
      setSkills((prev) =>
        [...prev.map((s) => (s.id === skill.id ? { ...s, is_pinned: !next } : s))].sort(sortSkills),
      );
      toast.error('Could not update skill.');
    }
  }

  async function handleDelete(skill: Skill) {
    if (!confirm(`Delete "${skill.name}"? This can't be undone.`)) return;
    const previous = skills;
    setSkills((prev) => prev.filter((s) => s.id !== skill.id));
    const res = await fetch(`/api/skills/${skill.id}`, { method: 'DELETE' });
    if (!res.ok) {
      setSkills(previous);
      toast.error('Could not delete skill.');
      return;
    }
    toast.success('Skill deleted');
  }

  function handleCreatorOpen(prefill: SkillSuggestion | null = null) {
    setEditingSkill(null);
    setCreatorPrefill(prefill);
    setCreatorOpen(true);
  }

  function handleEditOpen(skill: Skill) {
    setCreatorPrefill(null);
    setEditingSkill(skill);
    setCreatorOpen(true);
  }

  function handleCreated(skill: Skill) {
    setSkills((prev) => [skill, ...prev].sort(sortSkills));
    // If the user accepted a starter suggestion, hide the row.
    if (creatorPrefill) {
      setSuggestions((prev) => prev.filter((s) => s.name !== creatorPrefill.name));
    }
  }

  function handleUpdated(skill: Skill) {
    setSkills((prev) => prev.map((s) => (s.id === skill.id ? skill : s)).sort(sortSkills));
  }

  const showStarterRow =
    skills.length === 0 && !suggestionsDismissed && suggestions.length > 0;

  return (
    <>
      <div
        data-testid="skills-row"
        className="mb-5 rounded-xl border border-gray-100 bg-white shadow-sm px-4 py-3"
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700 uppercase tracking-wide">
            <Sparkles size={12} className="text-[var(--gold)]" /> Your skills
          </div>
          <button
            type="button"
            onClick={() => handleCreatorOpen(null)}
            data-testid="skills-add"
            className="flex items-center gap-1 text-xs font-semibold text-[var(--gold)] hover:text-[var(--gold-dark)] transition-colors"
          >
            <Plus size={12} /> New skill
          </button>
        </div>

        {skills.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {skills.map((skill) => (
              <SkillChip
                key={skill.id}
                skill={skill}
                onLaunch={handleLaunch}
                onTogglePin={handleTogglePin}
                onEdit={handleEditOpen}
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : showStarterRow ? (
          <div>
            <p className="text-[11px] text-gray-400 mb-2">
              Suggested starters — tap to save and launch.
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => handleCreatorOpen(s)}
                  data-testid="skill-suggestion"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-dashed border-gray-300 bg-gray-50 text-xs text-gray-600 hover:border-[var(--gold)] hover:text-[var(--navy)] transition-colors"
                >
                  <span className="text-sm">{s.emoji}</span>
                  <span>{s.name}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={dismissSuggestions}
                className="text-[11px] text-gray-400 hover:text-gray-600 px-2"
              >
                Dismiss
              </button>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-gray-400">
            Save a shortcut for the work you do most. One tap → the right path, pre-loaded.
          </p>
        )}
      </div>

      <SkillCreatorDialog
        open={creatorOpen}
        onClose={() => {
          setCreatorOpen(false);
          setCreatorPrefill(null);
          setEditingSkill(null);
        }}
        onCreated={handleCreated}
        onUpdated={handleUpdated}
        prefill={creatorPrefill}
        editing={editingSkill}
      />
    </>
  );
}

interface ChipProps {
  skill: Skill;
  onLaunch: (skill: Skill) => void;
  onTogglePin: (skill: Skill) => void;
  onEdit: (skill: Skill) => void;
  onDelete: (skill: Skill) => void;
}

function SkillChip({ skill, onLaunch, onTogglePin, onEdit, onDelete }: ChipProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="relative inline-flex">
      <button
        type="button"
        onClick={() => onLaunch(skill)}
        onContextMenu={(e) => {
          e.preventDefault();
          setMenuOpen((v) => !v);
        }}
        data-testid="skill-chip"
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
          skill.is_pinned
            ? 'border-[var(--gold)]/40 bg-[var(--gold)]/10 text-[var(--navy)] hover:bg-[var(--gold)]/20'
            : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
        }`}
      >
        {skill.emoji && <span className="text-sm leading-none">{skill.emoji}</span>}
        <span className="max-w-[200px] truncate">{skill.name}</span>
        {skill.is_pinned && <Pin size={10} className="text-[var(--gold-dark)]" />}
      </button>
      <button
        type="button"
        aria-label="Skill options"
        onClick={() => setMenuOpen((v) => !v)}
        className="ml-1 px-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 text-xs"
      >
        ⋯
      </button>
      {menuOpen && (
        <div
          className="absolute right-0 top-full mt-1 z-30 bg-white border border-gray-100 rounded-lg shadow-lg py-1 min-w-[140px]"
          onMouseLeave={() => setMenuOpen(false)}
        >
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onTogglePin(skill);
            }}
            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
          >
            <Pin size={12} />
            {skill.is_pinned ? 'Unpin' : 'Pin'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onEdit(skill);
            }}
            data-testid="skill-edit"
            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50"
          >
            <Pencil size={12} />
            Edit
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onDelete(skill);
            }}
            className="flex items-center gap-2 w-full px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
          >
            <Trash2 size={12} />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

function sortSkills(a: Skill, b: Skill): number {
  if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
  const aTime = a.last_used_at ?? a.created_at;
  const bTime = b.last_used_at ?? b.created_at;
  return bTime.localeCompare(aTime);
}
