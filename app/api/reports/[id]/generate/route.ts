import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import Anthropic from '@anthropic-ai/sdk';
import type { ProtocolData, DataMapping, GenerationStatus, ReportSection } from '@/lib/types';

// POST /api/reports/[id]/generate — AI generates report sections from source docs + example
// Supports: legacy mode (no body), section_key mode, and generate_all mode
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Rate limit: AI generation costs real money
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'report-generate', RATE_LIMITS.aiGeneration);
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

  let body: { section_key?: string; generate_all?: boolean } = {};
  try {
    body = await request.json();
  } catch {
    // No body = legacy mode
  }

  const { data: report, error } = await supabase
    .from('reports')
    .select('*')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (error || !report) {
    return NextResponse.json({ error: 'Report not found' }, { status: 404 });
  }

  const protocolData = report.protocol_data as ProtocolData | null;
  const dataMappings = (report.data_mappings || []) as DataMapping[];
  const genStatus = (report.generation_status || {}) as GenerationStatus;

  // If protocol exists and section_key or generate_all is provided, use protocol-driven mode
  if (protocolData?.measurements && (body.section_key || body.generate_all)) {
    return handleProtocolGeneration(supabase, id, ctx.orgId, report, protocolData, dataMappings, genStatus, body);
  }

  // Legacy mode: generate entire report from source docs
  return handleLegacyGeneration(supabase, id, ctx.orgId, report);
}

async function handleLegacyGeneration(
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>,
  id: string,
  orgId: string,
  report: Record<string, unknown>
) {
  const sourceDocs = (report.source_documents || []) as { filename: string; extracted_text: string }[];
  const exampleText = (report.example_report_text || '') as string;

  if (sourceDocs.length === 0) {
    return NextResponse.json({ error: 'Upload source documents first' }, { status: 400 });
  }

  const sourceTexts = sourceDocs
    .map((doc, i) =>
      `--- SOURCE DOCUMENT ${i + 1}: ${doc.filename} ---\n${doc.extracted_text.slice(0, 15000)}`
    )
    .join('\n\n');

  const exampleSection = exampleText
    ? `\n\n--- EXAMPLE REPORT FORMAT ---\nThe following is an example of a previously completed report. Use this as the structural template — match its section headings, tone, level of detail, and formatting style. Do NOT copy its specific data or findings.\n\n${exampleText.slice(0, 20000)}`
    : '';

  const client = new Anthropic();

  const systemPrompt = `You are an expert technical report writer specializing in scientific and research reports. Your job is to synthesize data from multiple source documents into a well-structured, professional report.

RULES:
- Generate the report as a JSON array of sections: [{"title": "Section Title", "content": "Section content..."}]
- Each section's content should be detailed, professional prose (not bullet points unless appropriate for the data)
- Use the example report's structure and tone as your template if provided
- Synthesize findings from ALL source documents — don't just summarize each one separately
- Include proper scientific/technical language appropriate to the field
- If data tables or numerical results are present in sources, incorporate them clearly
- Include an Executive Summary as the first section
- Include a Conclusions/Recommendations section at the end
- Be thorough — each section should be substantive (multiple paragraphs)
- Return ONLY the JSON array, no other text`;

  const userMessage = `Generate a comprehensive report titled "${report.title}" for ${report.client_name || 'the client'}.
Author: ${report.author_name || 'Not specified'}

SOURCE DOCUMENTS:
${sourceTexts}
${exampleSection}

Generate the full report as a JSON array of sections. Each section should have a "title" and detailed "content". Match the example report's structure if provided, otherwise use standard scientific report format.`;

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 8000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    });

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');

    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return NextResponse.json({ error: 'Failed to parse AI response' }, { status: 500 });
    }

    const sections = JSON.parse(jsonMatch[0]);

    const { data: updated, error: updateError } = await supabase
      .from('reports')
      .update({ sections })
      .eq('id', id)
      .eq('org_id', orgId)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json({ error: 'Failed to save report' }, { status: 500 });
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error('[Report Generation Error]', err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: 'Report generation failed. Please try again.' }, { status: 500 });
  }
}

async function handleProtocolGeneration(
  supabase: Awaited<ReturnType<typeof createSupabaseServer>>,
  id: string,
  orgId: string,
  report: Record<string, unknown>,
  protocol: ProtocolData,
  dataMappings: DataMapping[],
  genStatus: GenerationStatus,
  body: { section_key?: string; generate_all?: boolean }
) {
  const exampleText = (report.example_report_text || '') as string;
  const sections = ((report.sections || []) as ReportSection[]).slice();

  if (body.generate_all) {
    // Generate all pending sections sequentially
    const pendingKeys = Object.entries(genStatus)
      .filter(([, v]) => v.status === 'pending')
      .map(([k]) => k);

    if (pendingKeys.length === 0) {
      return NextResponse.json({ error: 'No pending sections to generate' }, { status: 400 });
    }

    for (const key of pendingKeys) {
      const result = await generateSingleSection(key, protocol, dataMappings, exampleText, sections);
      if (result) {
        upsertSection(sections, result.title, result.content);
        genStatus[key] = { status: 'generated', generated_at: new Date().toISOString(), model_used: 'claude-sonnet-4-5' };
      }
    }

    const { data: updated, error: updateError } = await supabase
      .from('reports')
      .update({ sections, generation_status: genStatus })
      .eq('id', id)
      .eq('org_id', orgId)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json({ error: 'Failed to save report' }, { status: 500 });
    }
    return NextResponse.json(updated);
  }

  // Single section generation
  const sectionKey = body.section_key!;

  // Mark as generating
  genStatus[sectionKey] = { status: 'generating' };
  await supabase.from('reports').update({ generation_status: genStatus }).eq('id', id).eq('org_id', orgId);

  try {
    const result = await generateSingleSection(sectionKey, protocol, dataMappings, exampleText, sections);
    if (!result) {
      genStatus[sectionKey] = { status: 'pending' };
      await supabase.from('reports').update({ generation_status: genStatus }).eq('id', id).eq('org_id', orgId);
      return NextResponse.json({ error: 'Failed to generate section' }, { status: 500 });
    }

    upsertSection(sections, result.title, result.content);
    genStatus[sectionKey] = { status: 'generated', generated_at: new Date().toISOString(), model_used: 'claude-sonnet-4-5' };

    const { data: updated, error: updateError } = await supabase
      .from('reports')
      .update({ sections, generation_status: genStatus })
      .eq('id', id)
      .eq('org_id', orgId)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json({ error: 'Failed to save report' }, { status: 500 });
    }
    return NextResponse.json(updated);
  } catch (err) {
    genStatus[sectionKey] = { status: 'pending' };
    await supabase.from('reports').update({ generation_status: genStatus }).eq('id', id).eq('org_id', orgId);
    console.error('[Section Generation Error]', err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: 'Section generation failed. Please try again.' }, { status: 500 });
  }
}

function upsertSection(sections: ReportSection[], title: string, content: string) {
  const existing = sections.findIndex(s => s.title === title);
  if (existing >= 0) {
    sections[existing] = { title, content };
  } else {
    sections.push({ title, content });
  }
}

function getSectionTitle(key: string, protocol: ProtocolData): string {
  // Standard sections
  const standardTitles: Record<string, string> = {
    '1_title_page': '1. Title Page',
    '2_table_of_contents': '2. Table of Contents',
    '3_summary': '3. Summary',
    '5_discussion': '5. Discussion',
    '6_conclusions': '6. Conclusions',
    '7_references': '7. References',
  };
  if (standardTitles[key]) return standardTitles[key];

  // Look up measurement
  const measurement = protocol.measurements.find(m => m.id === key);
  if (measurement) {
    return `${measurement.report_section} ${measurement.name}`;
  }
  return key;
}

async function generateSingleSection(
  sectionKey: string,
  protocol: ProtocolData,
  dataMappings: DataMapping[],
  exampleText: string,
  existingSections: ReportSection[]
): Promise<{ title: string; content: string } | null> {
  const client = new Anthropic();
  const sectionTitle = getSectionTitle(sectionKey, protocol);

  // Build protocol context
  const protocolContext = `STUDY INFORMATION:
- Study Number: ${protocol.study_number}
- Study Title: ${protocol.study_title}
- Sponsor: ${protocol.sponsor}
- Test Article: ${protocol.test_article}
- Control Article: ${protocol.control_article}
- Species: ${protocol.design.species}
- Duration: ${protocol.design.duration}

EXPERIMENTAL GROUPS:
${protocol.design.groups.map(g =>
  `Group ${g.number}: ${g.name} — ${g.dose_level}, ${g.route}, ${g.animal_count} animals (${g.sex})`
).join('\n')}

STATISTICAL METHODS: ${protocol.statistical_methods}`;

  // Find relevant data for this section
  const measurement = protocol.measurements.find(m => m.id === sectionKey);
  let dataContext = '';
  if (measurement) {
    const mapping = dataMappings.find(dm => dm.measurement_id === measurement.id);
    if (mapping && mapping.documents.length > 0) {
      dataContext = mapping.documents
        .map((doc, i) => `--- DATA FILE ${i + 1}: ${doc.filename} ---\n${doc.extracted_text.slice(0, 25000)}`)
        .join('\n\n');
    }
  }

  // For summary/discussion, include previously generated results sections
  let resultsSummary = '';
  if (['3_summary', '5_discussion', '6_conclusions'].includes(sectionKey)) {
    const resultSections = existingSections.filter(s =>
      s.title.startsWith('4.') || s.title.match(/^4\s/)
    );
    if (resultSections.length > 0) {
      resultsSummary = `\nPREVIOUSLY GENERATED RESULTS SECTIONS:\n${resultSections.map(s => `${s.title}:\n${s.content.slice(0, 3000)}`).join('\n\n')}`;
    }
  }

  const exampleRef = exampleText
    ? `\n\nEXAMPLE REPORT STYLE REFERENCE (match this tone and level of detail):\n${exampleText.slice(0, 10000)}`
    : '';

  const systemPrompt = `You are an expert toxicology report writer. You are generating one section of a preclinical safety assessment report.

RULES:
- Write professional narrative text ONLY — do NOT generate data tables (tables are added separately from validated data)
- Reference specific groups, dose levels, and timepoints from the data provided
- Do NOT fabricate or invent data — only describe findings present in the source data
- If no data is provided for this section, write a placeholder noting that data is pending
- Use appropriate scientific terminology and passive voice typical of regulatory submissions
- Be thorough — write multiple paragraphs with specific findings
- For results sections: describe trends, dose-response relationships, statistical significance, and biological relevance
- For summary: provide a concise overview of all key findings across all endpoints
- For discussion: interpret findings in context of the test article's pharmacological activity
- For conclusions: state clear conclusions about the safety profile

Return ONLY the section content text. Do NOT include the section title or any JSON wrapping.`;

  const userMessage = `Generate the following report section: "${sectionTitle}"

${protocolContext}
${dataContext ? `\nSOURCE DATA FOR THIS SECTION:\n${dataContext}` : '\n(No specific data files uploaded for this section yet)'}
${resultsSummary}
${exampleRef}

Write the content for section "${sectionTitle}". Return only the narrative text.`;

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 4000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    });

    const content = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');

    return { title: sectionTitle, content: content.trim() };
  } catch (err) {
    console.error(`Error generating section ${sectionKey}:`, err);
    return null;
  }
}
