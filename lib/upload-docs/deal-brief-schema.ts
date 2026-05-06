// Deal Brief schema — shared between the worker (validates LLM output) and the
// web UI (renders Step 3 grid). PR2 stashes a brief in jobs.result; PR3 will
// write it to proposal_context.answers when it creates the proposals row.
//
// IMPORTANT: the worker keeps a parallel copy at worker/src/lib/deal-brief-schema.ts
// because the worker package's tsconfig rootDir prevents importing from the app
// root. Keep both files in sync — drift means the worker can write a brief the
// web UI does not understand, and vice-versa.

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

export type StringField = z.infer<typeof stringFieldSchema>;
export type ListField = z.infer<typeof listFieldSchema>;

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

export const DEAL_BRIEF_FIELD_LABELS: Record<keyof DealBrief, string> = {
  clientName: 'Client',
  primaryContact: 'Primary contact',
  projectGoal: 'Project goal',
  painPoints: 'Pain points',
  deliverables: 'Deliverables detected',
  budgetSignal: 'Budget signal',
  timeline: 'Timeline',
  pricingModel: 'Pricing model',
  approvalTerms: 'Approval terms',
};

export const DEAL_BRIEF_LIST_FIELDS = ['painPoints', 'deliverables'] as const;
export type DealBriefListField = (typeof DEAL_BRIEF_LIST_FIELDS)[number];

export function isListField(key: keyof DealBrief): key is DealBriefListField {
  return (DEAL_BRIEF_LIST_FIELDS as readonly string[]).includes(key);
}

export function countMissingFields(brief: DealBrief): number {
  return Object.values(brief).filter((field) => field.status === 'missing').length;
}
