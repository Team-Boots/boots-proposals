import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// POST /api/reports/[id]/duplicate
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = supabaseAdmin();

  const { data: original, error: fetchError } = await db
    .from('reports')
    .select('*')
    .eq('id', id)
    .single();

  if (fetchError || !original) return NextResponse.json({ error: 'Report not found' }, { status: 404 });

  const { id: _id, slug: _slug, status: _status, created_at: _ca, updated_at: _ua, ...fields } = original;

  const { data, error } = await db
    .from('reports')
    .insert({ ...fields, title: `${fields.title} (Copy)`, status: 'draft' })
    .select('id')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
