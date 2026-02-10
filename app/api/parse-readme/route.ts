import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { BRAND } from '@/config/brand';
import { requireSession } from '@/lib/auth-helpers';

const client = new Anthropic();

const SYSTEM_PROMPT = `You are a proposal data extractor for ${BRAND.companyName}. Given a project README.md, extract structured data that maps to our proposal format.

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
    "paragraphs": ${JSON.stringify(BRAND.proposal.aboutParagraphs)},
    "stats": ${JSON.stringify(BRAND.proposal.aboutStats)}
  },

  "next_steps": {
    "steps": ${JSON.stringify(BRAND.proposal.nextSteps)},
    "footer": "${BRAND.proposal.nextStepsFooter}"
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

export async function POST(request: NextRequest) {
  const authCheck = await requireSession();
  if (authCheck instanceof Response) return authCheck;

  const { readme } = await request.json();

  if (!readme || typeof readme !== 'string') {
    return NextResponse.json({ error: 'README content is required' }, { status: 400 });
  }

  try {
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
          text: SYSTEM_PROMPT,
          cache_control: { type: 'ephemeral' },
        },
      ],
    });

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
