import { describe, test, expect } from 'vitest';
import { getBootsKnowledge } from '@/lib/boots-knowledge';

describe('getBootsKnowledge', () => {
  test('returns a non-empty string', () => {
    const knowledge = getBootsKnowledge();
    expect(typeof knowledge).toBe('string');
    expect(knowledge.length).toBeGreaterThan(100);
  });

  test('includes pricing tier info', () => {
    const knowledge = getBootsKnowledge();
    expect(knowledge).toContain('Free');
    expect(knowledge).toContain('Starter');
    expect(knowledge).toContain('Professional');
  });

  test('includes support contact info', () => {
    const knowledge = getBootsKnowledge();
    expect(knowledge).toContain('support@bootsagentai.com');
    expect(knowledge).toContain('331-758-5224');
  });

  test('includes product features', () => {
    const knowledge = getBootsKnowledge();
    expect(knowledge).toContain('proposal');
    expect(knowledge).toContain('contract');
    expect(knowledge).toContain('Publish');
  });
});
