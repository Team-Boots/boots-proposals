import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireRole, requireSession } from '@/lib/auth-helpers';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

const STATUSES = ['pending', 'accepted', 'rejected'] as const;
const QUOTE_TYPES = ['Quote', 'Proposal'] as const;

type QuoteStatus = (typeof STATUSES)[number];
type QuoteType = (typeof QUOTE_TYPES)[number];

// GET /api/client-quotes?client_id=<uuid> — list quotes for one client (org-scoped)
export async function GET(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const clientId = request.nextUrl.searchParams.get('client_id');
  if (!clientId) {
    return NextResponse.json({ error: 'client_id query param required' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from('client_quotes')
    .select('*')
    .eq('org_id', ctx.orgId)
    .eq('client_id', clientId)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/client-quotes — create a quote (member+ only)
export async function POST(request: NextRequest) {
  const ctx = await requireRole('owner', 'admin', 'member');
  if (ctx instanceof Response) return ctx;

  const body = await request.json();

  if (!body.client_id || typeof body.client_id !== 'string') {
    return NextResponse.json({ error: 'client_id is required' }, { status: 400 });
  }

  const status: QuoteStatus = body.status ?? 'pending';
  if (!STATUSES.includes(status)) {
    return NextResponse.json({ error: `status must be one of: ${STATUSES.join(', ')}` }, { status: 400 });
  }

  const quoteType: QuoteType = body.quote_type ?? 'Quote';
  if (!QUOTE_TYPES.includes(quoteType)) {
    return NextResponse.json({ error: `quote_type must be one of: ${QUOTE_TYPES.join(', ')}` }, { status: 400 });
  }

  const signaturePath: string | null = body.signature_path ?? null;
  if (status === 'accepted' && !signaturePath) {
    return NextResponse.json(
      { error: 'signature_path required when status is accepted' },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServer();

  // Verify the client belongs to this org BEFORE insert. RLS would block the insert anyway,
  // but an explicit 404 is clearer than a confusing RLS error and prevents probe-based enumeration.
  const { data: client, error: clientErr } = await supabase
    .from('clients')
    .select('id')
    .eq('id', body.client_id)
    .eq('org_id', ctx.orgId)
    .maybeSingle();

  if (clientErr || !client) {
    return NextResponse.json({ error: 'Client not found' }, { status: 404 });
  }

  const { data, error } = await supabase
    .from('client_quotes')
    .insert({
      org_id: ctx.orgId,
      client_id: body.client_id,
      status,
      quote_type: quoteType,
      service: body.service ?? null,
      service_description: body.service_description ?? null,
      discounted_quote: body.discounted_quote ?? null,
      deposit_paid: !!body.deposit_paid,
      photo_path: body.photo_path ?? null,
      signature_path: signaturePath,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'client_quote.created',
    actorScope: 'user',
    resourceType: 'client_quote',
    resourceId: data.id,
    metadata: { client_id: data.client_id, status, quote_type: quoteType },
    request,
  });

  return NextResponse.json(data, { status: 201 });
}
