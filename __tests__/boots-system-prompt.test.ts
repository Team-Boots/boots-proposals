import { describe, it, expect } from 'vitest';
import { buildBootsSystemPrompt } from '@/lib/prompts';

describe('buildBootsSystemPrompt - sales mode', () => {
  it('includes signup pivot flow instructions', () => {
    const prompt = buildBootsSystemPrompt({
      mode: 'sales',
      documentType: null,
    });

    expect(prompt).toContain('SIGNUP PIVOT FLOW');
    expect(prompt).toContain('MAXIMUM of 5 exchanges');
    expect(prompt).toContain('Magic Onboarding');
  });

  it('asks for name but never email', () => {
    const prompt = buildBootsSystemPrompt({
      mode: 'sales',
      documentType: null,
    });

    expect(prompt).toContain("What's your name");
    expect(prompt).toContain("NEVER ask for the visitor's email address");
    expect(prompt).not.toContain('Best email');
  });

  it('does not contain old 3-exchange hard close', () => {
    const prompt = buildBootsSystemPrompt({
      mode: 'sales',
      documentType: null,
    });

    expect(prompt).not.toContain('MAXIMUM of 3 exchanges');
  });
});
