import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import Anthropic from '@anthropic-ai/sdk';
import type { ProtocolData } from '@/lib/types';

// POST /api/reports/[id]/parse-protocol — AI parses protocol text into structured data
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Rate limit: AI generation costs real money
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'parse-protocol', RATE_LIMITS.aiGeneration);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data: report, error } = await supabase
    .from('reports')
    .select('*')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (error || !report) {
    return NextResponse.json({ error: 'Report not found' }, { status: 404 });
  }

  const protocolData = report.protocol_data as Partial<ProtocolData> | null;
  if (!protocolData?.raw_text) {
    return NextResponse.json({ error: 'Upload a protocol document first' }, { status: 400 });
  }

  if (protocolData.raw_text.trim().length < 200) {
    return NextResponse.json({
      error: `Protocol text is too short (${protocolData.raw_text.trim().length} chars). The PDF may be scanned/image-based. Try converting to a text-based PDF or uploading a .docx or .txt version.`,
    }, { status: 400 });
  }

  const client = new Anthropic();

  const systemPrompt = `You are a toxicology study protocol parser. Given the raw text of a study protocol (typically Appendix A), extract the structured study design into JSON.

Return a JSON object with these fields:
{
  "study_number": "string — the study/protocol number",
  "study_title": "string — full study title",
  "sponsor": "string — sponsoring organization",
  "test_article": "string — the test article/compound being studied",
  "control_article": "string — the control article (e.g., vehicle control)",
  "design": {
    "species": "string — e.g., Sprague Dawley rat, Beagle dog",
    "duration": "string — e.g., 28 days, 90 days",
    "groups": [
      {
        "number": 1,
        "name": "string — group name or label",
        "dose_level": "string — e.g., 0 mg/kg/day, 100 mg/kg/day",
        "route": "string — e.g., oral gavage, intravenous",
        "animal_count": 10,
        "sex": "string — e.g., Male, Female, Both (5M/5F)"
      }
    ]
  },
  "measurements": [
    {
      "id": "string — snake_case id like body_weights, clinical_observations",
      "name": "string — human readable name",
      "description": "string — brief description of what is measured",
      "frequency": "string — e.g., weekly, daily, at sacrifice",
      "appendix_hint": "string — likely appendix label (B through H) based on standard tox report layout",
      "report_section": "string — standard report section number like 4.1, 4.2, etc."
    }
  ],
  "statistical_methods": "string — description of statistical methods specified",
  "additional_notes": "string — any other relevant protocol details"
}

Standard toxicology report section mapping guide:
- 4.1 Clinical Observations / Mortality → Appendix B
- 4.2 Body Weights → Appendix C
- 4.3 Food Consumption → Appendix D
- 4.4 Clinical Pathology (hematology, clinical chemistry, urinalysis, coagulation) → Appendix E
- 4.5 Organ Weights → Appendix F
- 4.6 Gross Pathology → Appendix G
- 4.7 Histopathology → Appendix H

If the protocol references additional measurements beyond these standard ones, include them with appropriate IDs and reasonable appendix/section guesses.

RULES:
- Extract ONLY what is stated in the protocol — do not fabricate information
- If a field cannot be determined from the text, use an empty string
- For group counts, use the number per sex if specified, or total if only total is given
- Return ONLY the JSON object, no other text`;

  const userMessage = `Parse the following study protocol and extract the structured study design:\n\n${protocolData.raw_text.slice(0, 30000)}`;

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 4000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    });

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');

    // Strip markdown code fences if present
    const cleaned = text.replace(/```(?:json)?\s*/g, '').replace(/```\s*/g, '');
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error('Failed to extract JSON from AI response:', text.slice(0, 500));
      return NextResponse.json({ error: 'AI response did not contain valid JSON. Protocol text may be too short or unclear.' }, { status: 500 });
    }

    let parsed;
    try {
      parsed = JSON.parse(jsonMatch[0]);
    } catch (parseErr) {
      console.error('JSON parse error:', parseErr, 'Raw:', jsonMatch[0].slice(0, 500));
      return NextResponse.json({ error: 'AI returned malformed JSON. Try parsing again.' }, { status: 500 });
    }

    // Merge parsed fields into existing protocol_data (preserving raw_text, filename, storage_path)
    const updatedProtocol: ProtocolData = {
      raw_text: protocolData.raw_text,
      filename: protocolData.filename || '',
      storage_path: protocolData.storage_path || '',
      study_number: parsed.study_number || '',
      study_title: parsed.study_title || '',
      sponsor: parsed.sponsor || '',
      test_article: parsed.test_article || '',
      control_article: parsed.control_article || '',
      design: parsed.design || { groups: [], species: '', duration: '' },
      measurements: parsed.measurements || [],
      statistical_methods: parsed.statistical_methods || '',
      additional_notes: parsed.additional_notes || '',
    };

    // Initialize generation_status with pending for each measurement's report section
    const genStatus: Record<string, { status: string }> = {};
    // Standard report skeleton sections
    const standardSections = [
      '1_title_page', '2_table_of_contents', '3_summary',
    ];
    for (const key of standardSections) {
      genStatus[key] = { status: 'pending' };
    }
    for (const m of updatedProtocol.measurements) {
      genStatus[m.id] = { status: 'pending' };
    }
    genStatus['5_discussion'] = { status: 'pending' };
    genStatus['6_conclusions'] = { status: 'pending' };
    genStatus['7_references'] = { status: 'pending' };

    // Auto-fill report metadata from protocol if fields are empty
    const metadataUpdates: Record<string, string> = {};
    if (!report.title || report.title === 'Untitled Report') {
      metadataUpdates.title = updatedProtocol.study_title || report.title;
    }
    if (!report.subtitle) {
      metadataUpdates.subtitle = updatedProtocol.study_number || '';
    }
    if (!report.client_name) {
      metadataUpdates.client_name = updatedProtocol.sponsor || '';
    }

    const { data: updated, error: updateError } = await supabase
      .from('reports')
      .update({
        protocol_data: updatedProtocol,
        generation_status: genStatus,
        ...metadataUpdates,
      })
      .eq('id', id)
      .eq('org_id', ctx.orgId)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json({ error: 'Failed to save parsed protocol' }, { status: 500 });
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error('[Protocol Parsing Error]', err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: 'Protocol parsing failed. Please try again.' }, { status: 500 });
  }
}
