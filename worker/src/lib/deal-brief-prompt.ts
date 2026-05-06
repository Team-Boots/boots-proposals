// Anthropic prompt + tool schema for Deal Brief extraction. The system prompt
// is wrapped in cache_control: 'ephemeral' by the handler so the prompt-cache
// hit rate amortizes across uploads in the same five-minute window.
//
// We use Anthropic tool use rather than JSON-in-text because the brief shape
// is rigid (per-field { value, status, evidence }) and the tool schema makes
// the model emit structured output reliably without extractJson() salvage.

import type { Anthropic } from '@anthropic-ai/sdk';

export const DEAL_BRIEF_SYSTEM_PROMPT = `You are extracting a structured "Deal Brief" from client materials a user uploaded — meeting transcripts, RFPs, SOWs, discovery notes, or similar.

The Deal Brief drives a sales-proposal first draft, so accuracy beats completeness. Honor these rules:

- Do not invent facts. If a field is not in the source materials, mark it status="missing" with value="" (or value=[] for list fields).
- Distinguish "found" (explicit in the text) from "inferred" (a reasonable read of context — e.g. "around $25k" mentioned on a call). Use "inferred" sparingly.
- For every "found" or "inferred" field, include a short evidence string — the snippet, file/section, or timestamp that supports it. For "missing" fields, set evidence to null.
- Do not make pricing, legal, medical, or financial commitments. If the materials hint at numbers, mark the field "inferred" rather than "found".
- The user will review the brief before drafting and can edit any field, so a missing field is not a failure — it is a signal.
- Output exactly one tool_use call to the "submit_deal_brief" tool. Do not output any other text, narration, or commentary.

SHAPE RULES — every field in the tool call is an OBJECT. Never emit a bare string or a bare array for any field.

- String fields (clientName, primaryContact, projectGoal, budgetSignal, timeline, pricingModel, approvalTerms) MUST be { "value": "<string>", "status": "found" | "inferred" | "missing", "evidence": "<string>" | null }.
- List fields (painPoints, deliverables) MUST be { "value": ["<item 1>", "<item 2>", ...], "status": "found" | "inferred" | "missing", "evidence": "<string>" | null }. The "value" is ALWAYS a JSON array of separate strings — never one concatenated comma- or semicolon-separated string. If the source mentions three pain points, emit three array elements.

Example of a correct list field:
{ "value": ["intake automation done; need post-treatment follow-up", "Google review request flow", "personalized SMS/email by service type"], "status": "found", "evidence": "Rachel: 'we're terrible at asking for reviews'" }`;

export const SUBMIT_DEAL_BRIEF_TOOL: Anthropic.Tool = {
  name: 'submit_deal_brief',
  description:
    'Submit the structured Deal Brief extracted from the uploaded materials. All fields are required. Mark unknown fields with status "missing".',
  input_schema: {
    type: 'object',
    additionalProperties: false,
    required: [
      'clientName',
      'primaryContact',
      'projectGoal',
      'painPoints',
      'deliverables',
      'budgetSignal',
      'timeline',
      'pricingModel',
      'approvalTerms',
    ],
    properties: {
      clientName: stringFieldProp('Company or client name. e.g. "Acme Dental".'),
      primaryContact: stringFieldProp('Primary contact name and role if available. e.g. "Michelle Park, Owner".'),
      projectGoal: stringFieldProp('One-paragraph summary of what the client is trying to accomplish.'),
      painPoints: listFieldProp('Specific pains the client mentioned (problems, friction points, frustrations).'),
      deliverables: listFieldProp('Concrete things the client needs delivered (features, milestones, artifacts).'),
      budgetSignal: stringFieldProp('Any budget number, range, or signal in the materials. Use "inferred" if soft.'),
      timeline: stringFieldProp('Project timeline, deadlines, or kickoff date if mentioned.'),
      pricingModel: stringFieldProp('Pricing model preference: fixed, retainer, milestone-based, hourly, etc.'),
      approvalTerms: stringFieldProp('Approval workflow: signer name, deposit %, NET terms, contract requirements.'),
    },
  },
};

function fieldStatusEnum() {
  return {
    type: 'string' as const,
    enum: ['found', 'inferred', 'missing'],
    description: '"found" = explicit in source. "inferred" = reasonable read of context. "missing" = not present.',
  };
}

function stringFieldProp(description: string) {
  return {
    type: 'object' as const,
    additionalProperties: false,
    required: ['value', 'status', 'evidence'],
    description,
    properties: {
      value: { type: 'string' as const, description: 'Extracted value, or empty string when missing.' },
      status: fieldStatusEnum(),
      evidence: {
        type: ['string', 'null'] as const,
        description: 'Short snippet, file pointer, or timestamp supporting the value. null when missing.',
      },
    },
  };
}

function listFieldProp(description: string) {
  return {
    type: 'object' as const,
    additionalProperties: false,
    required: ['value', 'status', 'evidence'],
    description,
    properties: {
      value: {
        type: 'array' as const,
        items: { type: 'string' as const },
        description: 'List of items. Empty array when missing.',
      },
      status: fieldStatusEnum(),
      evidence: {
        type: ['string', 'null'] as const,
        description: 'Short snippet or pointer covering the list as a whole. null when missing.',
      },
    },
  };
}

export function buildUserMessage(corpus: string): string {
  return `Extract the Deal Brief from the following client materials.\n\n--- BEGIN MATERIALS ---\n${corpus}\n--- END MATERIALS ---`;
}
