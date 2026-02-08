import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// POST /api/contracts/[id]/duplicate — Clone a contract as a new draft
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = supabaseAdmin();

  const { data: original, error: fetchError } = await db
    .from('contracts')
    .select('*')
    .eq('id', id)
    .single();

  if (fetchError || !original) {
    return NextResponse.json({ error: 'Contract not found' }, { status: 404 });
  }

  // Strip DB-only fields, reset status to draft
  const { id: _id, slug: _slug, status: _status, created_at: _ca, updated_at: _ua, signed_date: _sd, ...fields } = original;

  const { data, error } = await db
    .from('contracts')
    .insert({
      ...fields,
      title: `${fields.title} (Copy)`,
      status: 'draft',
      signed_date: null,
    })
    .select('id')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
