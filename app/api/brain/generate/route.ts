import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { BRAND } from '@/config/brand';
import { safeError } from '@/lib/api-error';
import {
  recordToSections,
  type SectionSourceRow,
} from '@/lib/sections/registry';

const MAX_REQUIREMENTS_LENGTH = 50_000; // ~50KB

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  // Rate limit — each call triggers the full multi-agent AI pipeline
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'brain-generate', RATE_LIMITS.aiGeneration);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const body = await request.json();
  const { client_name, requirements_context, project_name, client_id, website_url, resume_from, source_proposal_id } = body;

  // Input size limit — prevents cost amplification
  if (requirements_context && typeof requirements_context === 'string' && requirements_context.length > MAX_REQUIREMENTS_LENGTH) {
    return NextResponse.json({ error: `Requirements text too long (max ${MAX_REQUIREMENTS_LENGTH.toLocaleString()} characters)` }, { status: 400 });
  }

  if (!client_name?.trim()) {
    return NextResponse.json({ error: 'client_name is required' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  const insertPayload = {
    org_id: ctx.orgId,
    project_name: project_name || `${client_name} Proposal`,
    client_name,
    client_id: client_id || null,
    requirements_context: requirements_context || null,
    website_url: website_url || null,
    subtitle: '',
    prepared_for: client_name,
    cover_footer_text: BRAND.proposal.coverFooter,
    date: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    version: '1.0',
    // brain_status = 'queued' — Python brain polls for this
    brain_status: 'queued',
    // Stub JSON fields required by schema (brain overwrites all of these)
    executive_summary: { overview_paragraphs: [], cards: [] },
    problem_section: { title: 'Why This Matters', paragraphs: [] },
    features: { intro: '', items: [] },
    architecture: { intro: '', rows: [], note: '' },
    tech_stack: [],
    timeline: [],
    pricing: { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
    about_section: { paragraphs: [], stats: [] },
    next_steps: { steps: [], footer: '' },
  };

  // Dual-write parity. The Python brain's commit_node.py overwrites the
  // legacy section columns when it completes, and Phase 4a does NOT yet
  // teach it to derive `sections` — that lands in PR 4b before the read
  // flip. Until then, this stub array is correct for the moment the row
  // is created; once commit_node runs, sections may drift back to "stale"
  // until the next save through PUT. The backfill script catches that
  // window. See docs/handoffs/pr-336-sections-scaffolding-shipped-next-
  // phases-4-and-5.md.
  const sections = recordToSections(insertPayload as SectionSourceRow);

  const { data, error } = await supabase
    .from('proposals')
    .insert({ ...insertPayload, sections })
    .select('id, brain_status')
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  // If resuming from a failed step, copy cached writer output and pre-create agent_run
  if (resume_from === 'reviewer' && source_proposal_id) {
    const { data: sourceRun } = await supabase
      .from('agent_runs')
      .select('cached_writer_output')
      .eq('proposal_id', source_proposal_id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sourceRun?.cached_writer_output) {
      await supabase.from('agent_runs').insert({
        org_id: ctx.orgId,
        proposal_id: data.id,
        status: 'thinking',
        current_step: 'Preparing to resume from reviewer...',
        resume_from: 'reviewer',
        cached_writer_output: sourceRun.cached_writer_output,
      });
    }
  }

  return NextResponse.json(
    { proposal_id: data.id, brain_status: data.brain_status },
    { status: 201 }
  );
}
