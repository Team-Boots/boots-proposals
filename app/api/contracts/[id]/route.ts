import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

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
