import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireRole, requireSession } from '@/lib/auth-helpers';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

const STATUSES = ['pending', 'accepted', 'rejected'] as const;
const QUOTE_TYPES = ['Quote', 'Proposal'] as const;

const MUTABLE_FIELDS = [
  'status',
  'quote_type',
  'service',
  'service_description',
  'discounted_quote',
  'deposit_paid',
  'photo_path',
  'signature_path',
] as const;

// GET /api/client-quotes/[id]
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from('client_quotes')
    .select('*')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  return NextResponse.json(data);
}

// PUT /api/client-quotes/[id]
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireRole('owner', 'admin', 'member');
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const body = await request.json();
  const supabase = await createSupabaseServer();

  // Whitelist + per-field validation
  const updateData: Record<string, unknown> = {};
  for (const field of MUTABLE_FIELDS) {
    if (body[field] === undefined) continue;

    if (field === 'status' && !STATUSES.includes(body.status)) {
      return NextResponse.json(
        { error: `status must be one of: ${STATUSES.join(', ')}` },
        { status: 400 }
      );
    }
    if (field === 'quote_type' && !QUOTE_TYPES.includes(body.quote_type)) {
      return NextResponse.json(
        { error: `quote_type must be one of: ${QUOTE_TYPES.join(', ')}` },
        { status: 400 }
      );
    }

    updateData[field] = body[field];
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: 'No mutable fields provided' }, { status: 400 });
  }

  // Enforce signature when (final) status is 'accepted'. We need to know the resulting
  // signature_path even if it isn't part of this PUT body, so fetch the existing row.
  if (updateData.status === 'accepted' || (updateData.signature_path === null && body.status === 'accepted')) {
    const { data: existing, error: existingErr } = await supabase
      .from('client_quotes')
      .select('signature_path, status')
      .eq('id', id)
      .eq('org_id', ctx.orgId)
      .maybeSingle();

    if (existingErr || !existing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const finalSignature =
      'signature_path' in updateData
        ? (updateData.signature_path as string | null)
        : existing.signature_path;
    const finalStatus =
      'status' in updateData ? (updateData.status as string) : existing.status;

    if (finalStatus === 'accepted' && !finalSignature) {
      return NextResponse.json(
        { error: 'signature_path required when status is accepted' },
        { status: 400 }
      );
    }
  }

  const { data, error } = await supabase
    .from('client_quotes')
    .update(updateData)
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .select()
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'client_quote.updated',
    actorScope: 'user',
    resourceType: 'client_quote',
    resourceId: id,
    metadata: { fields: Object.keys(updateData) },
    request,
  });

  return NextResponse.json(data);
}

// DELETE /api/client-quotes/[id]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireRole('owner', 'admin', 'member');
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data: existing, error: fetchErr } = await supabase
    .from('client_quotes')
    .select('photo_path, signature_path')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .maybeSingle();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const { error } = await supabase
    .from('client_quotes')
    .delete()
    .eq('id', id)
    .eq('org_id', ctx.orgId);

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  // Best-effort cleanup of associated storage objects. Don't crash if it fails —
  // RLS prevents orphan-access, and a periodic janitor can sweep stragglers.
  const paths = [existing.photo_path, existing.signature_path].filter(
    (p): p is string => typeof p === 'string' && p.length > 0
  );
  if (paths.length > 0) {
    const { error: storageErr } = await supabase.storage.from('client-assets').remove(paths);
    if (storageErr) {
      console.error('[client-quotes] storage cleanup failed:', storageErr.message);
    }
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'client_quote.deleted',
    actorScope: 'user',
    resourceType: 'client_quote',
    resourceId: id,
    request,
  });

  return NextResponse.json({ success: true });
}
