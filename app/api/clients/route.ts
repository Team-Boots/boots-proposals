import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';

// GET /api/clients - List all clients
export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('org_id', ctx.orgId)
    .order('updated_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/clients - Create a new client
export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const body = await request.json();
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('clients')
    .insert({
      org_id: ctx.orgId,
      name: body.name || '',
      location: body.location || '',
      email: body.email || '',
      phone: body.phone || '',
      service_category: body.service_category || '',
      notes: body.notes || '',
      status: body.status || 'lead',
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
