import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { checkLimit } from '@/lib/check-limit';
import { BRAND } from '@/config/brand';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import { parseIsoDate } from '@/lib/typed-field-helpers';
import {
  recordToSections,
  type SectionSourceRow,
} from '@/lib/sections/registry';

// GET /api/proposals - List all proposals
export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('proposals')
    .select('id, slug, status, project_name, client_name, subtitle, date, proposal_date, created_at, updated_at, deal_outcome, generated_by_brain, signed_at')
    .eq('org_id', ctx.orgId)
    .order('updated_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/proposals - Create a new proposal
export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const limit = await checkLimit(ctx.orgId, 'proposals');
  if (!limit.allowed) {
    return NextResponse.json({
      error: 'limit_reached',
      limit: 'proposals',
      current: limit.current,
      max: limit.max,
      upgrade_url: '/pricing',
    }, { status: 403 });
  }

  const body = await request.json();
  const supabase = await createSupabaseServer();

  const insertPayload = {
    org_id: ctx.orgId,
    project_name: body.project_name || 'Untitled Proposal',
    client_name: body.client_name || '',
    subtitle: body.subtitle || '',
    prepared_for: body.prepared_for || '',
    cover_footer_text: body.cover_footer_text || BRAND.proposal.coverFooter,
    date: body.date || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    proposal_date: parseIsoDate(body.proposal_date) ?? new Date().toISOString().split('T')[0],
    version: body.version || '1.0',
    executive_summary: body.executive_summary || { overview_paragraphs: [], cards: [] },
    problem_section: body.problem_section || { title: 'Why This Matters', paragraphs: [] },
    features: body.features || { intro: '', items: [] },
    architecture: body.architecture || { intro: '', rows: [], note: '' },
    tech_stack: body.tech_stack || [],
    timeline: body.timeline || [],
    pricing: body.pricing || { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
    about_section: body.about_section || { paragraphs: [], stats: [] },
    next_steps: body.next_steps || { steps: [], footer: '' },
    comparison: body.comparison || null,
    client_id: body.client_id || null,
    images: body.images || {},
    sections_included: body.sections_included || null,
    template_labels: body.template_labels || null,
  };

  // Phase 3 dual-write parity: derive the sections array from the same row
  // state we're about to insert. The PUT handler does the same after merging
  // the partial body onto the existing row; here, the insert payload IS the
  // row state.
  const sections = recordToSections(insertPayload as SectionSourceRow);

  const { data, error } = await supabase
    .from('proposals')
    .insert({ ...insertPayload, sections })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'proposal.created',
    actorScope: 'user', resourceType: 'proposal', resourceId: data.id,
    metadata: { project_name: body.project_name }, request,
  });

  return NextResponse.json(data, { status: 201 });
}
