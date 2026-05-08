import { describe, it, expect } from 'vitest';
import { buildSkillSystemFragment } from '@/lib/skills/prompt-injection';
import type { Skill } from '@/lib/skills/types';

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    id: 'skill-1',
    org_id: 'org-1',
    created_by: 'user-1',
    name: 'Proposal Writer',
    emoji: '📋',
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

describe('buildSkillSystemFragment', () => {
  it('returns empty string when skill is null', () => {
    expect(buildSkillSystemFragment(null)).toBe('');
  });

  it('returns empty string when skill has no intelligence fields set', () => {
    expect(buildSkillSystemFragment(makeSkill())).toBe('');
  });

  it('returns empty string when intelligence fields are present but only whitespace', () => {
    expect(
      buildSkillSystemFragment(
        makeSkill({ instructions: '   ', template_skeleton: '\n\n', voice_notes: '\t' }),
      ),
    ).toBe('');
  });

  it('includes the skill name and a header line', () => {
    const out = buildSkillSystemFragment(makeSkill({ instructions: 'Be concise.' }));
    expect(out).toContain('## Active Skill: Proposal Writer');
    expect(out).toMatch(/invoked the "Proposal Writer" skill/);
  });

  it('emits the instructions block when present', () => {
    const out = buildSkillSystemFragment(
      makeSkill({ instructions: '# Proposal Writer\n\nUse 3 sections.' }),
    );
    expect(out).toContain('### Skill instructions');
    expect(out).toContain('# Proposal Writer\n\nUse 3 sections.');
  });

  it('emits the voice notes block when present', () => {
    const out = buildSkillSystemFragment(makeSkill({ voice_notes: 'Always offer 2 pricing options.' }));
    expect(out).toContain('### Voice & pricing notes');
    expect(out).toContain('Always offer 2 pricing options.');
  });

  it('emits the output template block when present', () => {
    const out = buildSkillSystemFragment(
      makeSkill({ template_skeleton: '## Executive Summary\n[content]' }),
    );
    expect(out).toContain('### Output template');
    expect(out).toContain('## Executive Summary\n[content]');
    // Must be wrapped in a markdown fence so the model treats it as a structural reference
    expect(out).toContain('```markdown');
  });

  it('omits the template block when omitTemplateSkeleton is true', () => {
    const out = buildSkillSystemFragment(
      makeSkill({
        instructions: 'Be terse.',
        template_skeleton: '## Executive Summary',
      }),
      { omitTemplateSkeleton: true },
    );
    expect(out).toContain('### Skill instructions');
    expect(out).not.toContain('### Output template');
    expect(out).not.toContain('Executive Summary');
  });

  it('returns empty string when only template is set and omitTemplateSkeleton is true', () => {
    expect(
      buildSkillSystemFragment(
        makeSkill({ template_skeleton: '## Section' }),
        { omitTemplateSkeleton: true },
      ),
    ).toBe('');
  });

  it('combines all three fields in order: instructions, voice, template', () => {
    const out = buildSkillSystemFragment(
      makeSkill({
        instructions: 'INSTR',
        voice_notes: 'VOICE',
        template_skeleton: 'TEMPL',
      }),
    );
    const instrIdx = out.indexOf('### Skill instructions');
    const voiceIdx = out.indexOf('### Voice & pricing notes');
    const templIdx = out.indexOf('### Output template');
    expect(instrIdx).toBeGreaterThan(0);
    expect(voiceIdx).toBeGreaterThan(instrIdx);
    expect(templIdx).toBeGreaterThan(voiceIdx);
  });

  it('trims whitespace around each field but preserves internal newlines', () => {
    const out = buildSkillSystemFragment(
      makeSkill({ instructions: '\n\n  line1\nline2\n\n' }),
    );
    // The internal newline between line1 and line2 should be intact
    expect(out).toContain('line1\nline2');
    // No leading/trailing whitespace bleeding from the trimmed source
    expect(out).not.toContain('\n\n  line1');
  });
});
