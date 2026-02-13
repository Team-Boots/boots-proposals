import Anthropic from '@anthropic-ai/sdk';
import { getConfig } from '../config';
import { isJobCancelled } from '../kill-switch';
import { logger } from '../logger';
import { extractJson } from '../utils/extract-json';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';

// ── Default brand constants (used when org has no custom branding) ──
const DEFAULT_COMPANY_NAME = 'Boots On The Ground AI';
const DEFAULT_ABOUT_PARAGRAPHS = [
  'Boots On The Ground AI is a local AI solutions company based in Aurora, Illinois. We build practical, production-ready AI systems for small businesses and organizations &mdash; not concepts, not slides, but working software.',
  'We specialize in conversational AI, workflow automation, RAG knowledge systems, and custom integrations.',
];
const DEFAULT_ABOUT_STATS = [
  { number: 'AI', label: 'First Approach' },
  { number: 'IL', label: 'Local to Chicagoland' },
  { number: '100%', label: 'Builder-Owned' },
  { number: '24/7', label: 'AI Never Sleeps' },
];
const DEFAULT_NEXT_STEPS = [
  { title: 'Review & Approve This Proposal', text: 'Review the scope, timeline, and pricing.' },
  { title: 'Sign Services Agreement', text: 'Execute the services agreement with payment terms.' },
  { title: 'Submit Deposit', text: 'Deposit triggers project kickoff.' },
  { title: 'Kickoff', text: 'Development begins with weekly progress updates.' },
];
const DEFAULT_NEXT_STEPS_FOOTER = 'Boots On The Ground AI | Aurora, Illinois<br/>This proposal is valid for 30 days from the date above.<br/>All engagements require a signed Services Agreement.';

// ── Section definitions by project type ──
const ALL_SECTIONS = [
  'Cover', 'Summary', 'Problem', 'Features', 'Architecture',
  'Tech Stack', 'Timeline', 'Pricing', 'About', 'Next Steps',
];

const SECTIONS_BY_TYPE: Record<string, string[]> = {
  web_app: ALL_SECTIONS,
  mobile_app: ALL_SECTIONS,
  ai_automation: ALL_SECTIONS,
  marketing: ['Cover', 'Summary', 'Problem', 'Features', 'Timeline', 'Pricing', 'About', 'Next Steps'],
  consulting: ['Cover', 'Summary', 'Problem', 'Features', 'Timeline', 'Pricing', 'About', 'Next Steps'],
  design: ['Cover', 'Summary', 'Problem', 'Features', 'Architecture', 'Timeline', 'Pricing', 'About', 'Next Steps'],
  other: ALL_SECTIONS,
};

// ── OrgBranding type (mirrors lib/types.ts OrgBranding) ──
interface OrgBranding {
  companyName?: string;
  companyShort?: string;
  location?: string;
  locationFull?: string;
  tagline?: string;
  contract?: {
    providerName?: string;
    governingState?: string;
  };
  proposal?: {
    coverFooter?: string;
    aboutParagraphs?: string[];
    aboutStats?: Array<{ number: string; label: string }>;
    nextSteps?: Array<{ title: string; text: string }>;
    nextStepsFooter?: string;
  };
}

export interface PromptContext {
  branding: OrgBranding | null;
  projectType: string | null;
}

function getSectionsForType(projectType: string | null): string[] {
  if (!projectType) return ALL_SECTIONS;
  return SECTIONS_BY_TYPE[projectType] || ALL_SECTIONS;
}

export function buildDynamicSystemPrompt(ctx: PromptContext): string {
  const dateStr = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const branding = ctx.branding;
  const sections = getSectionsForType(ctx.projectType);

  // Resolve brand values (org branding overrides defaults)
  const companyName = branding?.companyName || DEFAULT_COMPANY_NAME;
  const aboutParagraphs = branding?.proposal?.aboutParagraphs || DEFAULT_ABOUT_PARAGRAPHS;
  const aboutStats = branding?.proposal?.aboutStats || DEFAULT_ABOUT_STATS;
  const nextSteps = branding?.proposal?.nextSteps || DEFAULT_NEXT_STEPS;
  const nextStepsFooter = branding?.proposal?.nextStepsFooter || DEFAULT_NEXT_STEPS_FOOTER;

  // Build the JSON schema dynamically based on included sections
  const hasArchitecture = sections.includes('Architecture');
  const hasTechStack = sections.includes('Tech Stack');

  // Rename "Features" to "Approach" for consulting
  const featuresLabel = ctx.projectType === 'consulting' ? 'Approach' : 'Features';
  // Rename "Architecture" to "Design System" for design
  const architectureLabel = ctx.projectType === 'design' ? 'Design System' : 'Architecture';

  let jsonSchema = `{
  "project_name": "The project/product name",
  "client_name": "The client or organization name if mentioned",
  "subtitle": "A compelling one-sentence description of the project",
  "prepared_for": "Client name / Organization",
  "date": "${dateStr}",
  "sections_included": ${JSON.stringify(sections)},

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
    "intro": "Brief intro paragraph about the ${featuresLabel.toLowerCase()}",
    "items": [
      { "title": "${featuresLabel} Name", "text": "${featuresLabel} description" }
    ]
  },`;

  if (hasArchitecture) {
    jsonSchema += `

  "architecture": {
    "intro": "Brief ${architectureLabel.toLowerCase()} description",
    "rows": [
      {
        "boxes": [
          { "label": "Component Name", "sub": "Technology Used", "type": "compute|ai|storage|external|delivery" }
        ]
      }
    ],
    "note": "Full interactive ${architectureLabel.toLowerCase()} diagram available in supplementary materials"
  },`;
  }

  if (hasTechStack) {
    jsonSchema += `

  "tech_stack": [
    { "name": "Technology", "role": "What it's used for" }
  ],`;
  }

  jsonSchema += `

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
    "paragraphs": ${JSON.stringify(aboutParagraphs)},
    "stats": ${JSON.stringify(aboutStats)}
  },

  "next_steps": {
    "steps": ${JSON.stringify(nextSteps)},
    "footer": "${nextStepsFooter}"
  }
}`;

  // Build section-specific guidelines
  const sectionGuidelines: string[] = [];
  if (!hasArchitecture) {
    sectionGuidelines.push('- Do NOT include "architecture" in the output (this project type does not need it)');
  }
  if (!hasTechStack) {
    sectionGuidelines.push('- Do NOT include "tech_stack" in the output (this project type does not need it)');
  }
  if (ctx.projectType === 'consulting') {
    sectionGuidelines.push('- Frame "features" as consulting approach/methodology steps rather than software features');
  }
  if (ctx.projectType === 'marketing') {
    sectionGuidelines.push('- Frame "features" as campaign components/deliverables rather than software features');
  }
  if (ctx.projectType === 'design') {
    sectionGuidelines.push('- Frame "architecture" as a design system overview with components, patterns, and style guidelines');
    sectionGuidelines.push('- Frame "features" as design deliverables (wireframes, mockups, prototypes, style guides)');
  }

  const projectTypeHint = ctx.projectType
    ? `\nThis is a ${ctx.projectType.replace(/_/g, ' ')} project. Tailor the language, sections, and pricing accordingly.`
    : '';

  return `You are a proposal writer for ${companyName}. Given meeting notes, bullet points, a voice transcript, a brief description of a project, or a PDF document, generate a complete professional proposal.${projectTypeHint}

Return a JSON object with these fields:

${jsonSchema}

Guidelines:
- Write polished, professional proposal copy — not raw notes
- Infer scope and complexity from the notes to suggest realistic pricing
- Small projects: $3K-8K, Medium: $10K-20K, Large: $25K-50K
- Create 3-6 features based on what the client needs
${hasArchitecture ? '- Build a realistic architecture diagram with 2-4 rows\n' : ''}- Suggest a reasonable tech stack based on requirements
- Create 3-4 timeline phases
- Use HTML entities like &mdash; and <strong> tags for emphasis
- If the client name isn't mentioned, leave client_name as empty string
- Keep about_section and next_steps as the defaults above
- The "sections_included" array MUST be exactly: ${JSON.stringify(sections)}
- Choose icons from: chat, map-pin, target, smartphone, activity, server, user, send, shield, zap, database, code, globe, settings
${sectionGuidelines.join('\n')}

Return ONLY valid JSON, no markdown fences or explanation.`;
}

export async function handleGenerateProposal(job: Job): Promise<HandlerResult> {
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

  // Extract branding and project type from job payload
  const orgBranding = (job.payload.org_branding as OrgBranding) || null;
  const projectType = (job.payload.project_type as string) || null;

  const promptContext: PromptContext = {
    branding: orgBranding,
    projectType,
  };

  log.info('Prompt context', {
    has_branding: !!orgBranding,
    project_type: projectType,
    sections: getSectionsForType(projectType),
  });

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
        text: buildDynamicSystemPrompt(promptContext),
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

  return {
    data: result,
    tokens: {
      input: message.usage.input_tokens,
      output: message.usage.output_tokens,
    },
  };
}
