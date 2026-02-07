import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

function generateSlug(title: string, clientName: string): string {
  const base = `${title}-${clientName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return base || 'contract';
}

// POST /api/contracts/[id]/publish
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = supabaseAdmin();

  const { data: contract, error: fetchError } = await db
    .from('contracts')
    .select('title, client_name, slug')
    .eq('id', id)
    .single();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 404 });
  }

  let slug = contract.slug;
  if (!slug) {
    slug = generateSlug(contract.title, contract.client_name);

    const { data: existing } = await db
      .from('contracts')
      .select('slug')
      .eq('slug', slug);

    if (existing && existing.length > 0) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }
  }

  const { data, error } = await db
    .from('contracts')
    .update({ status: 'sent', slug })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
