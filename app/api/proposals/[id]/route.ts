import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import {
  recordToSections,
  type SectionSourceRow,
} from '@/lib/sections/registry';

// GET /api/proposals/[id]
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('proposals')
    .select('*')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error, 'Not found') }, { status: 404 });
  }

  return NextResponse.json(data);
}

// PUT /api/proposals/[id]
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const body = await request.json();
  const supabase = await createSupabaseServer();

  // Only allow known mutable fields
  const MUTABLE_FIELDS = [
    'project_name', 'client_name', 'subtitle', 'prepared_for', 'cover_footer_text',
    'date', 'version', 'executive_summary', 'problem_section', 'features',
    'architecture', 'tech_stack', 'timeline', 'pricing', 'about_section',
    'next_steps', 'comparison', 'client_id', 'images', 'document_url',
    'status', 'slug', 'requirements_context', 'needs_human_review',
    'deal_outcome', 'website_url',
    'sections_included', 'template_labels',
  ] as const;

  const updateData: Record<string, unknown> = {};
  for (const field of MUTABLE_FIELDS) {
    if (body[field] !== undefined) {
      updateData[field] = body[field];
    }
  }

  // Phase 3 dual-write: derive the new `sections` JSONB array from the
  // post-merge row state and write it alongside the legacy section columns.
  // The read path still uses the 9 legacy columns; this column is shadow data
  // until Phase 4 flips the read path. Fetching the current row first costs
  // one extra round-trip but keeps the derivation total (a partial PUT body
  // alone wouldn't have data for unchanged sections).
  const sectionColumns = [
    'executive_summary',
    'problem_section',
    'features',
    'architecture',
    'tech_stack',
    'timeline',
    'pricing',
    'about_section',
    'next_steps',
    'comparison',
    'sections_included',
    'template_labels',
  ] as const;
  const touchesSections = sectionColumns.some(
    (col) => updateData[col] !== undefined,
  );
  if (touchesSections) {
    const { data: current } = await supabase
      .from('proposals')
      .select(sectionColumns.join(','))
      .eq('id', id)
      .eq('org_id', ctx.orgId)
      .single<SectionSourceRow>();
    if (current) {
      const merged = { ...current, ...updateData } as SectionSourceRow;
      updateData.sections = recordToSections(merged);
    }
  }

  const { data, error } = await supabase
    .from('proposals')
    .update(updateData)
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'proposal.updated',
    actorScope: 'user', resourceType: 'proposal', resourceId: id,
    metadata: { fields: Object.keys(updateData) }, request,
  });

  return NextResponse.json(data);
}

// DELETE /api/proposals/[id]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { error } = await supabase
    .from('proposals')
    .delete()
    .eq('id', id)
    .eq('org_id', ctx.orgId);

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'proposal.deleted',
    actorScope: 'user', resourceType: 'proposal', resourceId: id, request,
  });

  return NextResponse.json({ success: true });
}
