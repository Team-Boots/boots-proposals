import Anthropic from '@anthropic-ai/sdk';
import { getConfig } from '../config';
import { isJobCancelled } from '../kill-switch';
import { logger } from '../logger';
import { extractJson } from '../utils/extract-json';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';

// No Boots-specific defaults — onboarding gate ensures branding is populated.

// Mirrors OrgBranding.contract from lib/types.ts
interface OrgBrandingContract {
  providerName?: string;
  governingState?: string;
  paymentMethods?: string;
  lateFeeTerms?: string;
  revisionRate?: string;
  revisionRounds?: number;
  prototypeReviewDays?: number;
  confidentialityYears?: number;
  terminationNoticeDays?: number;
}

interface OrgBranding {
  companyName?: string;
  contract?: OrgBrandingContract;
}

function buildSystemPrompt(branding: OrgBranding | null, orgName: string | null): string {
  const companyName = branding?.companyName || orgName || 'the company';
  const contractDefaults = branding?.contract;

  // Use org-specific defaults or fallbacks
  const revisionRounds = contractDefaults?.revisionRounds ?? 2;
  const governingState = contractDefaults?.governingState || 'Illinois';

  return `You are a contract writer for ${companyName}. Given a scope of work document, an RFP, meeting notes, or any project description, generate a complete services agreement in JSON format.

Return a JSON object with these fields:

{
  "title": "Services Agreement title (e.g. 'AI Chatbot Services Agreement')",
  "project_name": "The project name",
  "client_name": "The client or organization name if mentioned",
  "scope_description": "A comprehensive description of the project scope and goals",
  "scope_deliverables": ["Deliverable 1", "Deliverable 2", "Deliverable 3"],
  "total_value": "$X,XXX",
  "timeline_days": "30",
  "payment_deposit": "50%",
  "payment_prototype": "25%",
  "payment_final": "25%",
  "ip_option": "A",
  "revision_rounds": ${revisionRounds},
  "maintenance_tier": "none",
  "maintenance_rate": "",
  "governing_state": "${governingState}",
  "notes": ""
}

Guidelines:
- Extract all relevant project details from the input document
- Create 3-8 specific, actionable deliverables
- Infer a realistic total value based on scope complexity:
  - Small projects: $3K-8K
  - Medium: $10K-20K
  - Large: $25K-50K
- Estimate timeline in days based on scope
- IP Option A = full transfer to client, B = shared license, C = provider retains
- Default to IP Option A for most projects
- Set maintenance_tier to "basic" if the project involves ongoing systems, "none" for one-time deliverables
- If maintenance is set, use rates: basic=$500/month, standard=$1,000/month, premium=$2,000/month
- If client name isn't mentioned, leave client_name as empty string
- Keep payment split at 50/25/25 unless the document specifies otherwise

Return ONLY valid JSON, no markdown fences or explanation.`;
}

export async function handleGenerateContract(job: Job): Promise<HandlerResult> {
  const log = logger.forJob(job.id);
  const notes = job.payload.notes as string;
  if (!notes) {
    throw new Error('Missing notes in job payload');
  }

  // Check cancellation before calling Claude
  if (await isJobCancelled(job.id)) {
    throw new Error('Job cancelled before processing');
  }

  log.info('Starting contract generation');

  // Extract branding and org name from job payload
  const orgBranding = (job.payload.org_branding as OrgBranding) || null;
  const orgName = (job.payload.org_name as string) || null;

  log.info('Contract prompt context', {
    has_branding: !!orgBranding,
    provider_name: orgBranding?.companyName || orgName || 'unknown',
  });

  const config = getConfig();
  const client = new Anthropic({
    apiKey: config.ANTHROPIC_API_KEY,
    timeout: 90_000, // 90s hard ceiling — prevents runaway API spend
  });

  const message = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 16384,
    messages: [
      {
        role: 'user',
        content: `Generate a professional services agreement from these notes:\n\n${notes}`,
      },
    ],
    system: [
      {
        type: 'text',
        text: buildSystemPrompt(orgBranding, orgName),
        cache_control: { type: 'ephemeral' },
      },
    ],
  });

  const textContent = message.content.find((c) => c.type === 'text');
  if (!textContent || textContent.type !== 'text') {
    throw new Error('No text response from Claude');
  }

  const result = extractJson(textContent.text);
  log.info('Contract generation complete', {
    input_tokens: message.usage.input_tokens,
    output_tokens: message.usage.output_tokens,
  });

  return {
    data: result,
    tokens: {
      input: message.usage.input_tokens,
      output: message.usage.output_tokens,
    },
  };
}
