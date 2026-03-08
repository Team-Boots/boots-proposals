import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

// GET /api/services - List all services
export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('services')
    .select('*')
    .eq('org_id', ctx.orgId)
    .order('sort_order', { ascending: true });

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/services - Create a new service
export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const body = await request.json();
  const supabase = await createSupabaseServer();

  // Get max sort_order for new service
  const { data: existing } = await supabase
    .from('services')
    .select('sort_order')
    .eq('org_id', ctx.orgId)
    .order('sort_order', { ascending: false })
    .limit(1);

  const nextOrder = existing && existing.length > 0 ? existing[0].sort_order + 1 : 1;

  const { data, error } = await supabase
    .from('services')
    .insert({
      org_id: ctx.orgId,
      name: body.name || '',
      description: body.description || '',
      color: body.color || 'gray',
      sort_order: body.sort_order ?? nextOrder,
      active: body.active ?? true,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
