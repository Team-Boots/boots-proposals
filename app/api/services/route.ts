import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// GET /api/services - List all services
export async function GET() {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from('services')
    .select('*')
    .order('sort_order', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/services - Create a new service
export async function POST(request: NextRequest) {
  const body = await request.json();
  const db = supabaseAdmin();

  // Get max sort_order for new service
  const { data: existing } = await db
    .from('services')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1);

  const nextOrder = existing && existing.length > 0 ? existing[0].sort_order + 1 : 1;

  const { data, error } = await db
    .from('services')
    .insert({
      name: body.name || '',
      description: body.description || '',
      color: body.color || 'gray',
      sort_order: body.sort_order ?? nextOrder,
      active: body.active ?? true,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
