import { describe, it, expect } from 'vitest';
import { buildBootsSystemPrompt } from '@/lib/boots-system-prompt';

describe('buildBootsSystemPrompt - sales mode', () => {
  it('includes lead capture flow instructions', () => {
    const prompt = buildBootsSystemPrompt({
      mode: 'sales',
      documentType: null,
    });

    expect(prompt).toContain('LEAD CAPTURE FLOW');
    expect(prompt).toContain('lead_captured');
    expect(prompt).toContain('5 exchanges');
  });

  it('asks for name and email in the flow', () => {
    const prompt = buildBootsSystemPrompt({
      mode: 'sales',
      documentType: null,
    });

    expect(prompt).toContain("What's your name");
    expect(prompt).toContain('Best email');
  });

  it('does not contain old 3-exchange hard close', () => {
    const prompt = buildBootsSystemPrompt({
      mode: 'sales',
      documentType: null,
    });

    expect(prompt).not.toContain('MAXIMUM of 3 exchanges');
  });
});
