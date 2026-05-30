import { describe, it, expect } from 'vitest';
import { briefToAnswers } from '@/lib/upload-docs/brief-to-answers';
import type { DealBrief } from '@/lib/upload-docs/deal-brief-schema';

// Build a fully-found brief, overridable per field.
function makeBrief(overrides: Partial<DealBrief> = {}): DealBrief {
  return {
    clientName: { value: 'Acme Dental', status: 'found', evidence: 't' },
    primaryContact: { value: 'Michelle Park', status: 'found', evidence: 't' },
    projectGoal: { value: 'Modernize the booking site', status: 'found', evidence: 't' },
    painPoints: { value: ['Slow load times', 'No online booking'], status: 'found', evidence: 't' },
    deliverables: { value: ['New site', 'Booking widget'], status: 'found', evidence: 't' },
    budgetSignal: { value: '~$25k', status: 'found', evidence: 't' },
    timeline: { value: '6 weeks', status: 'found', evidence: 't' },
    pricingModel: { value: 'Fixed bid', status: 'found', evidence: 't' },
    approvalTerms: { value: 'NET 30', status: 'found', evidence: 't' },
    ...overrides,
  };
}

const KEYS = [
  'projectName',
  'problemStatement',
  'deliverables',
  'timeline',
  'investmentRange',
  'technologies',
] as const;

describe('briefToAnswers', () => {
  it('maps a fully-found brief to the flat answers shape', () => {
    const answers = briefToAnswers(makeBrief());
    expect(answers).toEqual({
      projectName: 'Modernize the booking site',
      problemStatement: 'Slow load times, No online booking',
      deliverables: 'New site, Booking widget',
      timeline: '6 weeks',
      investmentRange: '~$25k',
      technologies: undefined,
    });
  });

  it('CONTRACT: every value is a non-empty string or undefined — never an object/array/empty string', () => {
    // This is the guard for the original bug: draft-section/context validate
    // answers as flat strings, so a nested object or array leaking through
    // (e.g. deliverables/timeline as {value,...}) reproduces the empty-proposal
    // failure. Assert the shape can never regress to that.
    for (const brief of [makeBrief(), makeBrief({ painPoints: { value: [], status: 'missing', evidence: null } })]) {
      const answers = briefToAnswers(brief) as Record<string, unknown>;
      for (const [key, value] of Object.entries(answers)) {
        const ok = value === undefined || (typeof value === 'string' && value.length > 0);
        expect(ok, `field "${key}" must be a non-empty string or undefined, got ${JSON.stringify(value)}`).toBe(true);
      }
    }
  });

  it('projectName falls back to clientName when projectGoal is empty', () => {
    const answers = briefToAnswers(
      makeBrief({ projectGoal: { value: '   ', status: 'missing', evidence: null } }),
    );
    expect(answers.projectName).toBe('Acme Dental');
  });

  it('investmentRange falls back to pricingModel when budgetSignal is empty', () => {
    const answers = briefToAnswers(
      makeBrief({ budgetSignal: { value: '', status: 'missing', evidence: null } }),
    );
    expect(answers.investmentRange).toBe('Fixed bid');
  });

  it('emits undefined (not empty string) for missing/whitespace fields so prompt fallbacks apply', () => {
    const answers = briefToAnswers(
      makeBrief({
        projectGoal: { value: '', status: 'missing', evidence: null },
        clientName: { value: '   ', status: 'missing', evidence: null },
        painPoints: { value: [], status: 'missing', evidence: null },
        deliverables: { value: ['   ', ''], status: 'missing', evidence: null },
        timeline: { value: '', status: 'missing', evidence: null },
        budgetSignal: { value: '', status: 'missing', evidence: null },
        pricingModel: { value: '', status: 'missing', evidence: null },
      }),
    );
    for (const key of KEYS) {
      expect(answers[key], `expected ${key} to be undefined`).toBeUndefined();
    }
  });

  it('filters empty entries out of list fields before joining', () => {
    const answers = briefToAnswers(
      makeBrief({ deliverables: { value: ['New site', '  ', '', 'Booking widget'], status: 'found', evidence: 't' } }),
    );
    expect(answers.deliverables).toBe('New site, Booking widget');
  });
});
