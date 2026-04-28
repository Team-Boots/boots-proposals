import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { checkLimit } from '@/lib/check-limit';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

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
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/clients - Create a new client
export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const limit = await checkLimit(ctx.orgId, 'clients');
  if (!limit.allowed) {
    return NextResponse.json({
      error: 'limit_reached',
      limit: 'clients',
      current: limit.current,
      max: limit.max,
      upgrade_url: '/pricing',
    }, { status: 403 });
  }

  const body = await request.json();

  const type = body.type ?? 'Residential';
  if (type !== 'Residential' && type !== 'Commercial') {
    return NextResponse.json(
      { error: "type must be 'Residential' or 'Commercial'" },
      { status: 400 }
    );
  }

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
      website_url: body.website_url || null,
      type,
      company: body.company || null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'client.created',
    actorScope: 'user', resourceType: 'client', resourceId: data.id,
    metadata: { name: body.name }, request,
  });

  return NextResponse.json(data, { status: 201 });
}
