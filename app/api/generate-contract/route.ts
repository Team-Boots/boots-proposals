import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { BRAND } from '@/config/brand';
import { requireSession } from '@/lib/auth-helpers';

const client = new Anthropic();

const SYSTEM_PROMPT = `You are a contract writer for ${BRAND.companyName}. Given a scope of work document, an RFP, meeting notes, or any project description, generate a complete services agreement in JSON format.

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
  "revision_rounds": 2,
  "maintenance_tier": "none",
  "maintenance_rate": "",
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

export async function POST(request: NextRequest) {
  const authCheck = await requireSession();
  if (authCheck instanceof Response) return authCheck;

  const contentType = request.headers.get('content-type') || '';

  let notes: string | null = null;
  let pdfBase64: string | null = null;

  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const name = file.name.toLowerCase();
    const arrayBuffer = await file.arrayBuffer();

    if (name.endsWith('.pdf')) {
      pdfBase64 = Buffer.from(arrayBuffer).toString('base64');
    } else if (name.endsWith('.docx')) {
      const mammoth = await import('mammoth');
      const buffer = Buffer.from(arrayBuffer);
      const result = await mammoth.extractRawText({ buffer });
      notes = result.value;
    } else {
      notes = Buffer.from(arrayBuffer).toString('utf-8');
    }
  } else {
    const body = await request.json();
    notes = body.notes;
  }

  if (!notes && !pdfBase64) {
    return NextResponse.json({ error: 'Notes or document is required' }, { status: 400 });
  }

  try {
    const userContent: Anthropic.MessageCreateParams['messages'][0]['content'] = pdfBase64
      ? [
          {
            type: 'document',
            source: {
              type: 'base64',
              media_type: 'application/pdf',
              data: pdfBase64,
            },
          },
          {
            type: 'text',
            text: 'Generate a professional services agreement based on this document. Extract all relevant project details, deliverables, scope, and pricing information.',
          },
        ]
      : `Generate a professional services agreement from these notes:\n\n${notes}`;

    const message = await client.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 16384,
      messages: [{ role: 'user', content: userContent }],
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

    const contractData = JSON.parse(jsonMatch[0]);
    return NextResponse.json(contractData);
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
