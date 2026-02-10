import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';

// GET /api/templates?type=proposal|contract
export async function GET(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const supabase = await createSupabaseServer();
  const type = request.nextUrl.searchParams.get('type');

  let query = supabase
    .from('templates')
    .select('id, name, description, type, created_at, updated_at')
    .eq('org_id', ctx.orgId)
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
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const body = await request.json();
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('templates')
    .insert({
      org_id: ctx.orgId,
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
