import { describe, test, expect } from 'vitest';
import {
  buildDynamicSystemPrompt,
  type PromptContext,
} from '../../../src/handlers/generate-proposal';

// ── Helpers ──────────────────────────────────────────────────────────
function buildPrompt(overrides: Partial<PromptContext> = {}): string {
  const ctx: PromptContext = {
    branding: null,
    projectType: null,
    ...overrides,
  };
  return buildDynamicSystemPrompt(ctx);
}

// ── Tests ────────────────────────────────────────────────────────────
describe('buildDynamicSystemPrompt', () => {
  test('web_app includes all 10 sections', () => {
    const prompt = buildPrompt({ projectType: 'web_app' });
    const allSections = [
      'Cover', 'Summary', 'Problem', 'Features', 'Architecture',
      'Tech Stack', 'Timeline', 'Pricing', 'About', 'Next Steps',
    ];
    for (const section of allSections) {
      expect(prompt).toContain(section);
    }
    // Verify sections_included JSON contains all 10
    expect(prompt).toContain(JSON.stringify(allSections));
  });

  test('marketing excludes Architecture and Tech Stack', () => {
    const prompt = buildPrompt({ projectType: 'marketing' });
    // Should NOT include architecture or tech_stack JSON schema blocks
    expect(prompt).not.toContain('"architecture": {');
    expect(prompt).not.toContain('"tech_stack": [');
    // But should contain guidelines saying NOT to include them
    expect(prompt).toContain('Do NOT include "architecture"');
    expect(prompt).toContain('Do NOT include "tech_stack"');
    // sections_included should NOT list Architecture or Tech Stack
    const marketingSections = ['Cover', 'Summary', 'Problem', 'Features', 'Timeline', 'Pricing', 'About', 'Next Steps'];
    expect(prompt).toContain(JSON.stringify(marketingSections));
  });

  test('consulting renames Features to Approach', () => {
    const prompt = buildPrompt({ projectType: 'consulting' });
    expect(prompt).toContain('Approach');
    expect(prompt).toContain('consulting approach');
  });

  test('design renames Architecture to Design System', () => {
    const prompt = buildPrompt({ projectType: 'design' });
    // architectureLabel is used in lowercase within template strings
    expect(prompt).toContain('design system');
    expect(prompt).toContain('design system overview');
  });

  test('org branding overrides company name', () => {
    const prompt = buildPrompt({
      branding: {
        companyName: 'Acme Corp',
        proposal: {
          aboutParagraphs: ['We are Acme.'],
          aboutStats: [{ number: '10', label: 'Years' }],
          nextSteps: [{ title: 'Step 1', text: 'Do it' }],
          nextStepsFooter: 'Acme Corp Footer',
        },
      },
    });
    expect(prompt).toContain('Acme Corp');
    expect(prompt).toContain('We are Acme.');
    expect(prompt).not.toContain('Boots On The Ground AI is a local AI solutions company');
  });

  test('null branding uses generic defaults', () => {
    const prompt = buildPrompt({ branding: null });
    expect(prompt).toContain('the company');
    expect(prompt).toContain('Custom Work');
    expect(prompt).toContain('Always Available');
    expect(prompt).toContain('Review & Approve This Proposal');
  });
});
