import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// POST /api/proposals/[id]/duplicate — Clone a proposal as a new draft
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = supabaseAdmin();

  const { data: original, error: fetchError } = await db
    .from('proposals')
    .select('*')
    .eq('id', id)
    .single();

  if (fetchError || !original) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  // Strip DB-only fields, reset status to draft
  const { id: _id, slug: _slug, status: _status, created_at: _ca, updated_at: _ua, document_url: _du, ...fields } = original;

  const { data, error } = await db
    .from('proposals')
    .insert({
      ...fields,
      project_name: `${fields.project_name} (Copy)`,
      status: 'draft',
    })
    .select('id')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
