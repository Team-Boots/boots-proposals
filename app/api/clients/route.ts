import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// GET /api/clients - List all clients
export async function GET() {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from('clients')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/clients - Create a new client
export async function POST(request: NextRequest) {
  const body = await request.json();
  const db = supabaseAdmin();

  const { data, error } = await db
    .from('clients')
    .insert({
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
