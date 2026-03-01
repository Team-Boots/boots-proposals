import Anthropic from '@anthropic-ai/sdk';
import { getConfig } from '../config';
import { isJobCancelled } from '../kill-switch';
import { logger } from '../logger';
import { extractJson } from '../utils/extract-json';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';

// Generic fallback defaults — never Boots-specific
const GENERIC_ABOUT_PARAGRAPHS = [
  'We deliver professional, results-driven solutions tailored to your business needs.',
];
const GENERIC_ABOUT_STATS = [
  { number: '100%', label: 'Custom Work' },
  { number: '24/7', label: 'Always Available' },
];
const GENERIC_NEXT_STEPS = [
  { title: 'Review & Approve This Proposal', text: 'Review the scope, timeline, and pricing.' },
  { title: 'Sign Services Agreement', text: 'Execute the services agreement with payment terms.' },
  { title: 'Submit Deposit', text: 'Deposit triggers project kickoff.' },
  { title: 'Kickoff', text: 'Development begins with regular progress updates.' },
];

// Mirrors OrgBranding from generate-proposal.ts
interface OrgBranding {
  companyName?: string;
  proposal?: {
    aboutParagraphs?: string[];
    aboutStats?: Array<{ number: string; label: string }>;
    nextSteps?: Array<{ title: string; text: string }>;
    nextStepsFooter?: string;
  };
}

function buildSystemPrompt(branding: OrgBranding | null, orgName: string | null): string {
  const companyName = branding?.companyName || orgName || 'the company';
  const aboutParagraphs = branding?.proposal?.aboutParagraphs || GENERIC_ABOUT_PARAGRAPHS;
  const aboutStats = branding?.proposal?.aboutStats || GENERIC_ABOUT_STATS;
  const nextSteps = branding?.proposal?.nextSteps || GENERIC_NEXT_STEPS;
  const nextStepsFooter = branding?.proposal?.nextStepsFooter
    || `${companyName}<br/>This proposal is valid for 30 days from the date above.<br/>All engagements require a signed Services Agreement.`;

  return `You are a proposal data extractor for ${companyName}. Given a project README.md, extract structured data that maps to our proposal format.

Return a JSON object with these fields:

{
  "project_name": "The project/product name",
  "client_name": "The client or organization name if mentioned",
  "subtitle": "A one-sentence description of the project",
  "prepared_for": "Client name / Organization",
  "date": "Current month and year, e.g. February 2026",

  "executive_summary": {
    "overview_paragraphs": ["paragraph1", "paragraph2"],
    "cards": [
      { "icon": "chat|map-pin|target|smartphone|activity|server|user|send|shield|zap|database|code|globe|settings", "title": "Card Title", "text": "Card description" }
    ]
  },

  "problem_section": {
    "title": "Why This Matters",
    "paragraphs": ["paragraph about the problem being solved"]
  },

  "features": {
    "intro": "Brief intro paragraph about the solution",
    "items": [
      { "title": "Feature Name", "text": "Feature description" }
    ]
  },

  "architecture": {
    "intro": "Brief architecture description",
    "rows": [
      {
        "boxes": [
          { "label": "Component Name", "sub": "Technology Used", "type": "compute|ai|storage|external|delivery" }
        ]
      }
    ],
    "note": "Full interactive architecture diagram available in supplementary materials"
  },

  "tech_stack": [
    { "name": "Technology", "role": "What it's used for" }
  ],

  "timeline": [
    {
      "phase": "Phase 1",
      "title": "Phase Title",
      "duration": "Weeks 1-2 - 2 weeks",
      "details": ["task1", "task2"],
      "completed": false
    }
  ],

  "pricing": {
    "intro": "Pricing intro text",
    "rows": [
      { "phase": "Phase 1: Name", "includes": "What's included", "amount": "$X,XXX", "note": "" }
    ],
    "total_label": "Total Project Investment",
    "total_amount": "$XX,XXX - $XX,XXX",
    "notes": ["<strong style=\\"color: var(--gold);\\">Payment Terms:</strong> payment terms here"]
  },

  "about_section": {
    "paragraphs": ${JSON.stringify(aboutParagraphs)},
    "stats": ${JSON.stringify(aboutStats)}
  },

  "next_steps": {
    "steps": ${JSON.stringify(nextSteps)},
    "footer": "${nextStepsFooter}"
  }
}

Guidelines:
- Extract 4 summary cards from the key value propositions
- Extract 3-9 features from the README's feature list
- Build a realistic architecture diagram with 3-5 rows of components
- Extract all technologies mentioned and categorize them
- Suggest 3-4 timeline phases based on complexity
- Suggest pricing ranges based on project scope (small: $5K-10K, medium: $15K-25K, large: $25K-40K)
- Use HTML entities like &mdash; and <strong> tags for emphasis in text fields
- Keep the about section and next steps consistent (use the defaults above)
- Choose appropriate icons from: chat, map-pin, target, smartphone, activity, server, user, send, shield, zap, database, code, globe, settings

Return ONLY valid JSON, no markdown fences or explanation.`;
}

export async function handleParseReadme(job: Job): Promise<HandlerResult> {
  const log = logger.forJob(job.id);
  const readme = job.payload.readme as string;
  if (!readme) {
    throw new Error('Missing readme in job payload');
  }

  // Check cancellation before calling Claude
  if (await isJobCancelled(job.id)) {
    throw new Error('Job cancelled before processing');
  }

  log.info('Starting README parsing');

  // Extract branding and org name from job payload
  const orgBranding = (job.payload.org_branding as OrgBranding) || null;
  const orgName = (job.payload.org_name as string) || null;

  const config = getConfig();
  const client = new Anthropic({ apiKey: config.ANTHROPIC_API_KEY });

  const message = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 16384,
    messages: [
      {
        role: 'user',
        content: `Parse this README into proposal data:\n\n${readme}`,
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
  log.info('README parsing complete', {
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
