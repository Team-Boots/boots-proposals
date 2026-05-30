import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';
import {
  recordToSections,
  type SectionSourceRow,
} from '@/lib/sections/registry';

// POST /api/proposals/[id]/duplicate — Clone a proposal as a new draft
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data: original, error: fetchError } = await supabase
    .from('proposals')
    .select('*')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (fetchError || !original) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  // Strip DB-only fields, reset status to draft. `sections` is dropped here
  // too — we re-derive it below so the duplicate gets fresh section UUIDs
  // instead of colliding with the original's. The 9 legacy section columns
  // still come along inside `fields`.
  const {
    id: _id,
    slug: _slug,
    status: _status,
    created_at: _ca,
    updated_at: _ua,
    document_url: _du,
    org_id: _oid,
    sections: _sections,
    ...fields
  } = original;

  const insertPayload = {
    ...fields,
    org_id: ctx.orgId,
    project_name: `${fields.project_name} (Copy)`,
    status: 'draft',
  };

  const sections = recordToSections(insertPayload as SectionSourceRow);

  const { data, error } = await supabase
    .from('proposals')
    .insert({ ...insertPayload, sections })
    .select('id')
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
