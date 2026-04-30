import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import { parseIsoDate, parseCurrency } from '@/lib/typed-field-helpers';

// GET /api/contracts/[id]
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('contracts')
    .select('*')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error, 'Not found') }, { status: 404 });
  }

  return NextResponse.json(data);
}

// PUT /api/contracts/[id]
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const body = await request.json();
  const supabase = await createSupabaseServer();

  // Only allow known mutable fields
  const MUTABLE_FIELDS = [
    'title', 'status', 'effective_date', 'project_name', 'client_name',
    'provider_name', 'scope_description', 'scope_deliverables',
    'payment_deposit', 'payment_prototype', 'payment_final', 'payment_methods',
    'late_fee_terms', 'ip_option', 'ip_details', 'revision_rounds',
    'revision_rate', 'timeline_days', 'prototype_review_days',
    'maintenance_tier', 'maintenance_rate', 'confidentiality_years',
    'termination_notice_days', 'governing_state', 'total_value', 'notes',
    'signed_date', 'client_id', 'proposal_id',
  ] as const;

  const updateData: Record<string, unknown> = {};
  for (const field of MUTABLE_FIELDS) {
    if (body[field] !== undefined) {
      updateData[field] = body[field];
    }
  }

  // Dual-write: derive typed columns from accepted text inputs (never trust
  // client-supplied typed values — they're omitted from MUTABLE_FIELDS by design).
  if (updateData.effective_date !== undefined) {
    updateData.effective_on = parseIsoDate(updateData.effective_date as string | null);
  }
  if (updateData.signed_date !== undefined) {
    updateData.signed_on = parseIsoDate(updateData.signed_date as string | null);
  }
  if (updateData.total_value !== undefined) {
    updateData.total_value_amount = parseCurrency(updateData.total_value as string | null);
  }

  const { data, error } = await supabase
    .from('contracts')
    .update(updateData)
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'contract.updated',
    actorScope: 'user', resourceType: 'contract', resourceId: id,
    metadata: { fields: Object.keys(updateData) }, request,
  });

  return NextResponse.json(data);
}

// DELETE /api/contracts/[id]
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { error } = await supabase
    .from('contracts')
    .delete()
    .eq('id', id)
    .eq('org_id', ctx.orgId);

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'contract.deleted',
    actorScope: 'user', resourceType: 'contract', resourceId: id, request,
  });

  return NextResponse.json({ success: true });
}
