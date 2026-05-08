import { describe, it, expect } from 'vitest';
import { skillCreateSchema, SKILL_TARGETS } from '@/lib/skills/types';

describe('skillCreateSchema', () => {
  it('accepts a minimal valid skill', () => {
    const r = skillCreateSchema.safeParse({ name: 'Quick draft', target: 'chat' });
    expect(r.success).toBe(true);
  });

  it('rejects an empty name', () => {
    const r = skillCreateSchema.safeParse({ name: '   ', target: 'chat' });
    expect(r.success).toBe(false);
  });

  it('rejects a target outside the 4-capability enum', () => {
    const r = skillCreateSchema.safeParse({ name: 'Send email', target: 'email' });
    expect(r.success).toBe(false);
  });

  it.each(SKILL_TARGETS)('accepts target=%s', (target) => {
    const r = skillCreateSchema.safeParse({ name: 'Skill', target });
    expect(r.success).toBe(true);
  });

  it('caps name at 80 chars', () => {
    const r = skillCreateSchema.safeParse({ name: 'a'.repeat(81), target: 'chat' });
    expect(r.success).toBe(false);
  });

  it('rejects unknown context_hints keys (strict object)', () => {
    const r = skillCreateSchema.safeParse({
      name: 'Skill',
      target: 'chat',
      context_hints: { problemStatement: 'ok', notARealField: 'nope' },
    });
    expect(r.success).toBe(false);
  });
});
