/**
 * Worker Tests: buildDynamicSystemPrompt — org_brain context injection
 *
 * Tests that the simple worker's system prompt includes Business Intelligence
 * context from org_brain when available, and omits it when null.
 */

import { describe, test, expect } from 'vitest';
import { buildDynamicSystemPrompt, type PromptContext } from '../../../worker/src/handlers/generate-proposal';

const baseContext: PromptContext = {
  branding: {
    companyName: 'Acme Corp',
    companyShort: 'Acme',
    location: 'Denver, CO',
    proposal: {
      aboutParagraphs: ['We are Acme Corp.'],
      aboutStats: [{ number: '10+', label: 'Years' }],
      nextSteps: [{ title: 'Review', text: 'Review the proposal.' }],
      nextStepsFooter: 'Acme Corp | Denver',
    },
  },
  projectType: null,
  orgName: 'Acme Corp',
  orgBrain: null,
};

describe('buildDynamicSystemPrompt — org_brain context', () => {
  test('omits Business Intelligence section when orgBrain is null', () => {
    const prompt = buildDynamicSystemPrompt({ ...baseContext, orgBrain: null });
    expect(prompt).not.toContain('Business Intelligence');
    expect(prompt).toContain('You are a proposal writer for Acme Corp');
  });

  test('omits Business Intelligence section when orgBrain is empty string', () => {
    const prompt = buildDynamicSystemPrompt({ ...baseContext, orgBrain: '' });
    expect(prompt).not.toContain('Business Intelligence');
  });

  test('includes Business Intelligence section when orgBrain is provided', () => {
    const orgBrain = '[voice] Professional and confident tone.\n\n[service] Web Development: Full-stack solutions.';
    const prompt = buildDynamicSystemPrompt({ ...baseContext, orgBrain });
    expect(prompt).toContain('Business Intelligence');
    expect(prompt).toContain('Professional and confident tone');
    expect(prompt).toContain('Web Development: Full-stack solutions');
  });

  test('includes guideline about using Business Intelligence when orgBrain is provided', () => {
    const orgBrain = '[pricing] Projects start at $5,000.';
    const prompt = buildDynamicSystemPrompt({ ...baseContext, orgBrain });
    expect(prompt).toContain("company's voice");
  });

  test('does not include Business Intelligence guideline when orgBrain is null', () => {
    const prompt = buildDynamicSystemPrompt({ ...baseContext, orgBrain: null });
    expect(prompt).not.toContain("company's voice");
  });

  test('preserves all standard prompt sections regardless of orgBrain', () => {
    const withBrain = buildDynamicSystemPrompt({
      ...baseContext,
      orgBrain: '[service] Test service',
    });
    const withoutBrain = buildDynamicSystemPrompt({
      ...baseContext,
      orgBrain: null,
    });

    // Both should contain core prompt elements
    for (const prompt of [withBrain, withoutBrain]) {
      expect(prompt).toContain('You are a proposal writer');
      expect(prompt).toContain('Return a JSON object');
      expect(prompt).toContain('Guidelines:');
      expect(prompt).toContain('Return ONLY valid JSON');
    }
  });

  test('Business Intelligence block appears before JSON schema', () => {
    const orgBrain = '[voice] Be bold and direct.';
    const prompt = buildDynamicSystemPrompt({ ...baseContext, orgBrain });
    const biIndex = prompt.indexOf('Business Intelligence');
    const jsonIndex = prompt.indexOf('Return a JSON object');
    expect(biIndex).toBeGreaterThan(-1);
    expect(biIndex).toBeLessThan(jsonIndex);
  });
});
