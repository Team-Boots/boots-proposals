import { describe, it, expect, beforeEach } from 'vitest';
import {
  CONTEXT_STORAGE_KEY,
  NOTES_STORAGE_KEY,
  PROJECT_TYPE_STORAGE_KEY,
  SKILL_STORAGE_KEY,
  applySkillLaunch,
  clearSkillSummary,
  planSkillLaunch,
  readSkillSummary,
} from '@/lib/skills/launch-handler';
import type { Skill } from '@/lib/skills/types';

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    id: 'skill-1',
    org_id: 'org-1',
    created_by: 'user-1',
    name: 'Roofing inspection',
    emoji: '🏠',
    target: 'chat',
    seed_prompt: null,
    project_type: null,
    context_hints: null,
    industry: null,
    is_pinned: false,
    usage_count: 0,
    last_used_at: null,
    created_at: '2026-05-08T00:00:00Z',
    updated_at: '2026-05-08T00:00:00Z',
    instructions: null,
    template_skeleton: null,
    voice_notes: null,
    scope_industry: null,
    scope_service_id: null,
    ...overrides,
  };
}

describe('planSkillLaunch', () => {
  it('routes target=chat to /proposals/new/chat with seed prompt as ?q=', () => {
    const plan = planSkillLaunch(makeSkill({ target: 'chat', seed_prompt: 'Help me with roofing' }));
    expect(plan.route).toBe(`/proposals/new/chat?q=${encodeURIComponent('Help me with roofing')}`);
  });

  it('falls back to skill name when chat target has no seed_prompt', () => {
    const plan = planSkillLaunch(makeSkill({ target: 'chat', seed_prompt: null, name: 'Quick draft' }));
    expect(plan.route).toBe(`/proposals/new/chat?q=${encodeURIComponent('Quick draft')}`);
  });

  it('routes target=notes to /proposals/new/notes and writes seed to notes storage key', () => {
    const plan = planSkillLaunch(
      makeSkill({ target: 'notes', seed_prompt: 'Meeting notes go here' }),
    );
    expect(plan.route).toBe('/proposals/new/notes');
    expect(plan.sessionStorage[NOTES_STORAGE_KEY]).toBe('Meeting notes go here');
  });

  it('routes target=upload to /proposals/new/upload', () => {
    const plan = planSkillLaunch(makeSkill({ target: 'upload' }));
    expect(plan.route).toBe('/proposals/new/upload');
  });

  it('routes target=template to /templates/new', () => {
    const plan = planSkillLaunch(makeSkill({ target: 'template' }));
    expect(plan.route).toBe('/templates/new');
  });

  it('always writes a skill summary blob to sessionStorage so path pages can render the chip', () => {
    const skill = makeSkill({ name: 'Med spa retainer', emoji: '💆' });
    const plan = planSkillLaunch(skill);
    const summary = JSON.parse(plan.sessionStorage[SKILL_STORAGE_KEY]);
    expect(summary).toMatchObject({
      id: skill.id,
      name: 'Med spa retainer',
      emoji: '💆',
      target: 'chat',
    });
  });

  it('writes project_type and context_hints when present', () => {
    const plan = planSkillLaunch(
      makeSkill({
        target: 'notes',
        project_type: 'roofing-inspection',
        context_hints: { problemStatement: 'Storm damage', deliverables: 'Inspection report' },
      }),
    );
    expect(plan.sessionStorage[PROJECT_TYPE_STORAGE_KEY]).toBe('roofing-inspection');
    expect(JSON.parse(plan.sessionStorage[CONTEXT_STORAGE_KEY])).toEqual({
      problemStatement: 'Storm damage',
      deliverables: 'Inspection report',
    });
  });

  it('omits seed/project/context keys when fields are null', () => {
    const plan = planSkillLaunch(makeSkill({ target: 'notes' }));
    expect(plan.sessionStorage[NOTES_STORAGE_KEY]).toBeUndefined();
    expect(plan.sessionStorage[PROJECT_TYPE_STORAGE_KEY]).toBeUndefined();
    expect(plan.sessionStorage[CONTEXT_STORAGE_KEY]).toBeUndefined();
  });

  it('encodes special characters safely in the chat ?q= param', () => {
    const plan = planSkillLaunch(
      makeSkill({ target: 'chat', seed_prompt: 'AI & marketing — 2026 plan' }),
    );
    expect(plan.route).toContain(encodeURIComponent('AI & marketing — 2026 plan'));
  });
});

describe('applySkillLaunch + readSkillSummary', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('persists the plan into sessionStorage and reads it back', () => {
    const plan = planSkillLaunch(makeSkill({ name: 'Roofing inspection', emoji: '🏠' }));
    applySkillLaunch(plan);
    const summary = readSkillSummary();
    expect(summary).toEqual({
      id: 'skill-1',
      name: 'Roofing inspection',
      emoji: '🏠',
      target: 'chat',
    });
  });

  it('returns null when no skill summary is set', () => {
    expect(readSkillSummary()).toBeNull();
  });

  it('clearSkillSummary removes only the skill summary key', () => {
    const plan = planSkillLaunch(
      makeSkill({ target: 'notes', seed_prompt: 'keep me' }),
    );
    applySkillLaunch(plan);
    clearSkillSummary();
    expect(readSkillSummary()).toBeNull();
    // The notes seed remains so the user's pre-fill survives a chip dismiss.
    expect(window.sessionStorage.getItem(NOTES_STORAGE_KEY)).toBe('keep me');
  });
});
