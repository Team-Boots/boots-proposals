// Deal Brief schema — worker copy. Keep in sync with the canonical file at
// lib/upload-docs/deal-brief-schema.ts in the app root. The worker package
// has its own tsconfig rootDir so it cannot import across the boundary; if
// you change one, change both. The web UI parses the brief out of jobs.result
// using the canonical version, so drift here will silently break Step 3.

import { z } from 'zod';

export const FIELD_STATUS_VALUES = ['found', 'inferred', 'missing'] as const;
export type FieldStatus = (typeof FIELD_STATUS_VALUES)[number];

const fieldStatusSchema = z.enum(FIELD_STATUS_VALUES);

const stringFieldSchema = z.object({
  value: z.string(),
  status: fieldStatusSchema,
  evidence: z.string().nullable(),
});

const listFieldSchema = z.object({
  value: z.array(z.string()),
  status: fieldStatusSchema,
  evidence: z.string().nullable(),
});

export const dealBriefSchema = z.object({
  clientName: stringFieldSchema,
  primaryContact: stringFieldSchema,
  projectGoal: stringFieldSchema,
  painPoints: listFieldSchema,
  deliverables: listFieldSchema,
  budgetSignal: stringFieldSchema,
  timeline: stringFieldSchema,
  pricingModel: stringFieldSchema,
  approvalTerms: stringFieldSchema,
});

export type DealBrief = z.infer<typeof dealBriefSchema>;

const LIST_FIELDS = ['painPoints', 'deliverables'] as const;

// Anthropic tool-use schema is a strong suggestion, not a hard constraint.
// On short inputs we have observed claude-sonnet-4-5 collapse list fields
// into a bare string ("a; b; c") instead of the required object shape.
// coerceModelOutput recovers ONLY that known failure mode: when a list
// field is a bare string, split on common delimiters and wrap as
// { value: [...], status: 'inferred', evidence: null }. Any other shape
// drift falls through to zod and surfaces as a validation error so we
// notice. Keep this narrow.
export function coerceModelOutput(input: unknown): unknown {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return input;
  }
  const obj = { ...(input as Record<string, unknown>) };
  for (const key of LIST_FIELDS) {
    if (typeof obj[key] === 'string') {
      obj[key] = wrapStringAsListField(obj[key] as string);
    }
  }
  return obj;
}

function wrapStringAsListField(raw: string): {
  value: string[];
  status: FieldStatus;
  evidence: string | null;
} {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { value: [], status: 'missing', evidence: null };
  }
  const parts = trimmed
    .split(/\s*[;\n]\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return {
    value: parts.length > 0 ? parts : [trimmed],
    status: 'inferred',
    evidence: null,
  };
}
