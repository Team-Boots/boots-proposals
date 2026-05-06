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
