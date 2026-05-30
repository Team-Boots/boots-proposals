import { describe, test, expect } from 'vitest';
import {
  coerceModelOutput,
  dealBriefSchema,
} from '../../../src/lib/deal-brief-schema';

const validStringField = (val: string) => ({
  value: val,
  status: 'found' as const,
  evidence: 'snippet',
});

function baseValidBrief(): Record<string, unknown> {
  return {
    clientName: validStringField('Fox River Fitness'),
    primaryContact: validStringField('Rachel'),
    projectGoal: validStringField('Automate post-treatment follow-up'),
    painPoints: { value: ['terrible at asking for reviews'], status: 'found', evidence: null },
    deliverables: { value: ['3-step SMS/email sequence'], status: 'found', evidence: null },
    budgetSignal: validStringField('$10k/mo retainer'),
    timeline: validStringField('phase two starts in 2 weeks'),
    pricingModel: validStringField('retainer'),
    approvalTerms: validStringField('owner sign-off'),
  };
}

describe('coerceModelOutput', () => {
  test('passes through a fully valid object unchanged', () => {
    const input = baseValidBrief();
    const result = coerceModelOutput(input);
    expect(dealBriefSchema.safeParse(result).success).toBe(true);
  });

  test('wraps painPoints when model returns a bare semicolon-delimited string', () => {
    const input = baseValidBrief();
    input.painPoints = 'no review request flow; manual follow-up emails; inconsistent personalization';
    const result = coerceModelOutput(input) as Record<string, { value: string[]; status: string; evidence: string | null }>;
    expect(result.painPoints).toEqual({
      value: [
        'no review request flow',
        'manual follow-up emails',
        'inconsistent personalization',
      ],
      status: 'inferred',
      evidence: null,
    });
    expect(dealBriefSchema.safeParse(result).success).toBe(true);
  });

  test('wraps deliverables when model returns newline-delimited string', () => {
    const input = baseValidBrief();
    input.deliverables = '3-step SMS sequence\nGoogle review request flow\npersonalized copy by service';
    const result = coerceModelOutput(input) as Record<string, { value: string[]; status: string }>;
    expect(result.deliverables.value).toEqual([
      '3-step SMS sequence',
      'Google review request flow',
      'personalized copy by service',
    ]);
    expect(result.deliverables.status).toBe('inferred');
    expect(dealBriefSchema.safeParse(result).success).toBe(true);
  });

  test('wraps a single-clause string as a single-item array', () => {
    const input = baseValidBrief();
    input.painPoints = 'No review request flow';
    const result = coerceModelOutput(input) as Record<string, { value: string[] }>;
    expect(result.painPoints.value).toEqual(['No review request flow']);
  });

  test('wraps an empty string as missing', () => {
    const input = baseValidBrief();
    input.painPoints = '   ';
    const result = coerceModelOutput(input) as Record<string, { value: string[]; status: string }>;
    expect(result.painPoints).toEqual({ value: [], status: 'missing', evidence: null });
  });

  test('does not touch string fields like clientName', () => {
    const input = baseValidBrief();
    const result = coerceModelOutput(input) as Record<string, unknown>;
    expect(result.clientName).toEqual(validStringField('Fox River Fitness'));
  });

  test('returns null/non-object input unchanged', () => {
    expect(coerceModelOutput(null)).toBeNull();
    expect(coerceModelOutput('a string')).toBe('a string');
    expect(coerceModelOutput(42)).toBe(42);
  });

  test('end-to-end: bad model output validates after coercion', () => {
    const badShape = {
      ...baseValidBrief(),
      painPoints: 'a; b; c',
      deliverables: 'x\ny\nz',
    };
    const validation = dealBriefSchema.safeParse(coerceModelOutput(badShape));
    expect(validation.success).toBe(true);
    if (validation.success) {
      expect(validation.data.painPoints.value).toEqual(['a', 'b', 'c']);
      expect(validation.data.deliverables.value).toEqual(['x', 'y', 'z']);
    }
  });
});
