import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { BRAND } from '@/config/brand';
import { requireSession } from '@/lib/auth-helpers';

const client = new Anthropic();

const SYSTEM_PROMPT = `You are a proposal writer for ${BRAND.companyName}. Given meeting notes, bullet points, a voice transcript, a brief description of a project, or a PDF document, generate a complete professional proposal.

Return a JSON object with these fields:

{
  "project_name": "The project/product name",
  "client_name": "The client or organization name if mentioned",
  "subtitle": "A compelling one-sentence description of the project",
  "prepared_for": "Client name / Organization",
  "date": "${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}",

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
    "paragraphs": ${JSON.stringify(BRAND.proposal.aboutParagraphs)},
    "stats": ${JSON.stringify(BRAND.proposal.aboutStats)}
  },

  "next_steps": {
    "steps": ${JSON.stringify(BRAND.proposal.nextSteps)},
    "footer": "${BRAND.proposal.nextStepsFooter}"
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

export async function POST(request: NextRequest) {
  const authCheck = await requireSession();
  if (authCheck instanceof Response) return authCheck;

  const body = await request.json();
  const notes = body.notes;

  if (!notes) {
    return NextResponse.json({ error: 'Notes are required' }, { status: 400 });
  }

  try {
    const userContent = `Generate a professional project proposal from these notes:\n\n${notes}`;

    const message = await client.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 16384,
      messages: [
        {
          role: 'user',
          content: userContent,
        },
      ],
      system: [
        {
          type: 'text',
          text: SYSTEM_PROMPT,
          cache_control: { type: 'ephemeral' },
        },
      ],
    });

    if (message.stop_reason === 'max_tokens') {
      return NextResponse.json({ error: 'Response was too long — try shorter input or fewer details' }, { status: 500 });
    }

    const textContent = message.content.find((c) => c.type === 'text');
    if (!textContent || textContent.type !== 'text') {
      return NextResponse.json({ error: 'No text response from Claude' }, { status: 500 });
    }

    // Strip markdown code fences if present, then extract JSON object
    let jsonText = textContent.text.trim();
    const fenceMatch = jsonText.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
    if (fenceMatch) {
      jsonText = fenceMatch[1].trim();
    }

    const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: 'Failed to extract valid JSON from AI response' }, { status: 500 });
    }

    const proposalData = JSON.parse(jsonMatch[0]);

    return NextResponse.json(proposalData);
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
