import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// GET /api/templates?type=proposal|contract
export async function GET(request: NextRequest) {
  const db = supabaseAdmin();
  const type = request.nextUrl.searchParams.get('type');

  let query = db
    .from('templates')
    .select('id, name, description, type, created_at, updated_at')
    .order('name');

  if (type) {
    query = query.eq('type', type);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/templates - Save a template
export async function POST(request: NextRequest) {
  const body = await request.json();
  const db = supabaseAdmin();

  const { data, error } = await db
    .from('templates')
    .insert({
      name: body.name || 'Untitled Template',
      description: body.description || '',
      type: body.type,
      data: body.data || {},
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
