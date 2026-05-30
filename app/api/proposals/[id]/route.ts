import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import {
  recordToSections,
  sectionsToColumns,
  type SectionSourceRow,
} from '@/lib/sections/registry';
import type { SectionsArray } from '@/lib/sections/types';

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

  // Only allow known mutable fields. `sections` is the V2 editor's source of
  // truth (Phase 4b); the 9 legacy section columns are still accepted for the
  // legacy editor and are dual-written from `sections` when V2 saves.
  const MUTABLE_FIELDS = [
    'project_name', 'client_name', 'subtitle', 'prepared_for', 'cover_footer_text',
    'date', 'version', 'executive_summary', 'problem_section', 'features',
    'architecture', 'tech_stack', 'timeline', 'pricing', 'about_section',
    'next_steps', 'comparison', 'client_id', 'images', 'document_url',
    'status', 'slug', 'requirements_context', 'needs_human_review',
    'deal_outcome', 'website_url',
    'sections_included', 'template_labels',
    'sections',
  ] as const;

  const updateData: Record<string, unknown> = {};
  for (const field of MUTABLE_FIELDS) {
    if (body[field] !== undefined) {
      updateData[field] = body[field];
    }
  }

  // Dual-write between the `sections` jsonb array and the 9 legacy section
  // columns. Two paths:
  //
  //  1. V2 editor (Phase 4b): body.sections is present. The array is the
  //     source of truth — derive the legacy columns via sectionsToColumns
  //     so the legacy renderer / existing reads keep working until PR 5
  //     drops the columns.
  //  2. Legacy editor (pre-V2): body.sections is absent, but body may carry
  //     legacy section column updates. Run the Phase 3 derivation: fetch
  //     the current row, merge in the partial update, derive the array.
  //
  // Either path keeps the two shapes consistent on every save.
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

  if (body.sections !== undefined) {
    // V2 path: derive legacy columns from the V2-sourced array. The array
    // itself is already in updateData via the MUTABLE_FIELDS loop above.
    const legacyData = sectionsToColumns(body.sections as SectionsArray);
    Object.assign(updateData, legacyData);
  } else {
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
