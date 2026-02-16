import { describe, test, expect } from 'vitest';
import { buildBootsSystemPrompt } from '@/lib/boots-system-prompt';

describe('buildBootsSystemPrompt', () => {
  test('returns a non-empty string', () => {
    const prompt = buildBootsSystemPrompt({ mode: 'support', documentType: null });
    expect(typeof prompt).toBe('string');
    expect(prompt.length).toBeGreaterThan(200);
  });

  test('includes Boots identity in all modes', () => {
    const support = buildBootsSystemPrompt({ mode: 'support', documentType: null });
    expect(support).toContain('Boots');
    const builder = buildBootsSystemPrompt({ mode: 'builder', documentType: 'proposal' });
    expect(builder).toContain('Boots');
  });

  test('builder mode includes extraction instructions', () => {
    const prompt = buildBootsSystemPrompt({ mode: 'builder', documentType: 'proposal' });
    expect(prompt).toContain('extracted');
    expect(prompt).toContain('JSON');
  });

  test('builder mode for contracts mentions contract-specific fields', () => {
    const prompt = buildBootsSystemPrompt({ mode: 'builder', documentType: 'contract' });
    expect(prompt).toContain('contract');
    expect(prompt).toContain('parties');
  });

  test('support mode includes escalation contact', () => {
    const prompt = buildBootsSystemPrompt({ mode: 'support', documentType: null });
    expect(prompt).toContain('support@bootsagentai.com');
    expect(prompt).toContain('331-758-5224');
  });

  test('includes product knowledge', () => {
    const prompt = buildBootsSystemPrompt({ mode: 'support', documentType: null });
    expect(prompt).toContain('Pricing Tiers');
  });
});
