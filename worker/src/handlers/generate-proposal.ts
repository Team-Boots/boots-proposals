import Anthropic from '@anthropic-ai/sdk';
import { getConfig } from '../config';
import { isJobCancelled } from '../kill-switch';
import { logger } from '../logger';
import type { Job } from '../jobs';

// Brand constants hardcoded for worker (mirrors config/brand.ts in main app)
const COMPANY_NAME = 'Boots On The Ground AI';
const ABOUT_PARAGRAPHS = [
  'Boots On The Ground AI is a local AI solutions company based in Aurora, Illinois. We build practical, production-ready AI systems for small businesses and organizations &mdash; not concepts, not slides, but working software.',
  'We specialize in conversational AI, workflow automation, RAG knowledge systems, and custom integrations.',
];
const ABOUT_STATS = [
  { number: 'AI', label: 'First Approach' },
  { number: 'IL', label: 'Local to Chicagoland' },
  { number: '100%', label: 'Builder-Owned' },
  { number: '24/7', label: 'AI Never Sleeps' },
];
const NEXT_STEPS = [
  { title: 'Review & Approve This Proposal', text: 'Review the scope, timeline, and pricing.' },
  { title: 'Sign Services Agreement', text: 'Execute the services agreement with payment terms.' },
  { title: 'Submit Deposit', text: 'Deposit triggers project kickoff.' },
  { title: 'Kickoff', text: 'Development begins with weekly progress updates.' },
];
const NEXT_STEPS_FOOTER = 'Boots On The Ground AI | Aurora, Illinois<br/>This proposal is valid for 30 days from the date above.<br/>All engagements require a signed Services Agreement.';

function buildSystemPrompt(): string {
  const dateStr = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return `You are a proposal writer for ${COMPANY_NAME}. Given meeting notes, bullet points, a voice transcript, a brief description of a project, or a PDF document, generate a complete professional proposal.

Return a JSON object with these fields:

{
  "project_name": "The project/product name",
  "client_name": "The client or organization name if mentioned",
  "subtitle": "A compelling one-sentence description of the project",
  "prepared_for": "Client name / Organization",
  "date": "${dateStr}",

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
      "duration": "Weeks 1-2 &mdash; 2 weeks",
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
    "notes": ["<strong style=\\"color: var(--gold);\\">Payment Terms:</strong> 50% deposit to begin, 25% at prototype review, 25% upon delivery."]
  },

  "about_section": {
    "paragraphs": ${JSON.stringify(ABOUT_PARAGRAPHS)},
    "stats": ${JSON.stringify(ABOUT_STATS)}
  },

  "next_steps": {
    "steps": ${JSON.stringify(NEXT_STEPS)},
    "footer": "${NEXT_STEPS_FOOTER}"
  }
}

Guidelines:
- Write polished, professional proposal copy — not raw notes
- Infer scope and complexity from the notes to suggest realistic pricing
- Small projects: $3K-8K, Medium: $10K-20K, Large: $25K-50K
- Create 3-6 features based on what the client needs
- Build a realistic architecture diagram with 2-4 rows
- Suggest a reasonable tech stack based on requirements
- Create 3-4 timeline phases
- Use HTML entities like &mdash; and <strong> tags for emphasis
- If the client name isn't mentioned, leave client_name as empty string
- Keep about_section and next_steps as the defaults above
- Choose icons from: chat, map-pin, target, smartphone, activity, server, user, send, shield, zap, database, code, globe, settings

Return ONLY valid JSON, no markdown fences or explanation.`;
}

function extractJson(text: string): Record<string, unknown> {
  let jsonText = text.trim();
  const fenceMatch = jsonText.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (fenceMatch) {
    jsonText = fenceMatch[1].trim();
  }
  const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Failed to extract valid JSON from AI response');
  }
  return JSON.parse(jsonMatch[0]);
}

export async function handleGenerateProposal(job: Job): Promise<Record<string, unknown>> {
  const log = logger.forJob(job.id);
  const notes = job.payload.notes as string;
  if (!notes) {
    throw new Error('Missing notes in job payload');
  }

  // Check cancellation before calling Claude
  if (await isJobCancelled(job.id)) {
    throw new Error('Job cancelled before processing');
  }

  log.info('Starting proposal generation');

  const config = getConfig();
  const client = new Anthropic({ apiKey: config.ANTHROPIC_API_KEY });

  const message = await client.messages.create({
    model: 'claude-sonnet-4-5',
    max_tokens: 16384,
    messages: [
      {
        role: 'user',
        content: `Generate a professional project proposal from these notes:\n\n${notes}`,
      },
    ],
    system: [
      {
        type: 'text',
        text: buildSystemPrompt(),
        cache_control: { type: 'ephemeral' },
      },
    ],
  });

  const textContent = message.content.find((c) => c.type === 'text');
  if (!textContent || textContent.type !== 'text') {
    throw new Error('No text response from Claude');
  }

  const result = extractJson(textContent.text);
  log.info('Proposal generation complete', {
    input_tokens: message.usage.input_tokens,
    output_tokens: message.usage.output_tokens,
  });

  return result;
}
