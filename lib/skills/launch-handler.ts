import type { Skill } from './types';

export interface SkillLaunchPlan {
  route: string;
  sessionStorage: Record<string, string>;
}

// SessionStorage keys consumed by the 4 path pages.
// `boots_proposal_notes` / `boots_proposal_project_type` / `boots_proposal_context`
// are pre-existing and read by ProposalEditor — do not rename.
// `boots_proposal_skill` is new: a JSON-serialized skill summary the path pages
// render as a "Working on: <skill name>" header chip.
export const SKILL_STORAGE_KEY = 'boots_proposal_skill';
export const NOTES_STORAGE_KEY = 'boots_proposal_notes';
export const PROJECT_TYPE_STORAGE_KEY = 'boots_proposal_project_type';
export const CONTEXT_STORAGE_KEY = 'boots_proposal_context';

interface SkillSummary {
  id: string;
  name: string;
  emoji: string | null;
  target: Skill['target'];
}

// Pure function: given a skill, return where to route and what to write to
// sessionStorage. Side-effect free so it tests cleanly without a DOM.
export function planSkillLaunch(skill: Skill): SkillLaunchPlan {
  const summary: SkillSummary = {
    id: skill.id,
    name: skill.name,
    emoji: skill.emoji,
    target: skill.target,
  };
  const storage: Record<string, string> = {
    [SKILL_STORAGE_KEY]: JSON.stringify(summary),
  };

  if (skill.seed_prompt) {
    storage[NOTES_STORAGE_KEY] = skill.seed_prompt;
  }
  if (skill.project_type) {
    storage[PROJECT_TYPE_STORAGE_KEY] = skill.project_type;
  }
  if (skill.context_hints) {
    storage[CONTEXT_STORAGE_KEY] = JSON.stringify(skill.context_hints);
  }

  switch (skill.target) {
    case 'chat': {
      // Chat page reads ?q= for the first user message.
      const q = skill.seed_prompt ?? skill.name;
      return {
        route: `/proposals/new/chat?q=${encodeURIComponent(q)}`,
        sessionStorage: storage,
      };
    }
    case 'notes':
      return { route: '/proposals/new/notes', sessionStorage: storage };
    case 'upload':
      return { route: '/proposals/new/upload', sessionStorage: storage };
    case 'template':
      return { route: '/templates/new', sessionStorage: storage };
  }
}

// Apply a launch plan to the browser. Caller is responsible for navigation.
export function applySkillLaunch(plan: SkillLaunchPlan): void {
  if (typeof window === 'undefined') return;
  for (const [key, value] of Object.entries(plan.sessionStorage)) {
    window.sessionStorage.setItem(key, value);
  }
}

// Read the skill summary written by applySkillLaunch (used by path pages
// to render the "Working on: <name>" header chip).
export function readSkillSummary(): SkillSummary | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(SKILL_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SkillSummary;
  } catch {
    return null;
  }
}

export function clearSkillSummary(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(SKILL_STORAGE_KEY);
}

// Convenience for client-side fetches that need to attach the active
// skill id to a request body (chat, generate-proposal, draft-section).
// Returns null if no skill summary is set.
export function getActiveSkillId(): string | null {
  return readSkillSummary()?.id ?? null;
}
