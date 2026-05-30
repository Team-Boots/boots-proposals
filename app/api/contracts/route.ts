import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { checkLimit } from '@/lib/check-limit';
import { BRAND } from '@/config/brand';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import { parseIsoDate, parseCurrency } from '@/lib/typed-field-helpers';

// GET /api/contracts - List all contracts
export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('contracts')
    .select('id, slug, status, title, project_name, client_name, total_value, total_value_amount, effective_date, effective_on, signed_date, signed_on, created_at, updated_at')
    .eq('org_id', ctx.orgId)
    .order('updated_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/contracts - Create a new contract
export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const limit = await checkLimit(ctx.orgId, 'contracts');
  if (!limit.allowed) {
    return NextResponse.json({
      error: 'limit_reached',
      limit: 'contracts',
      current: limit.current,
      max: limit.max,
      upgrade_url: '/pricing',
    }, { status: 403 });
  }

  const body = await request.json();
  const supabase = await createSupabaseServer();

  const effectiveDateText = body.effective_date || new Date().toISOString().split('T')[0];
  const signedDateText = body.signed_date || null;
  const totalValueText = body.total_value || '';

  const { data, error } = await supabase
    .from('contracts')
    .insert({
      org_id: ctx.orgId,
      client_id: body.client_id || null,
      proposal_id: body.proposal_id || null,
      title: body.title || 'Untitled Contract',
      project_name: body.project_name || '',
      client_name: body.client_name || '',
      provider_name: body.provider_name || BRAND.contract.providerName,
      effective_date: effectiveDateText,
      effective_on: parseIsoDate(effectiveDateText),
      scope_description: body.scope_description || '',
      scope_deliverables: body.scope_deliverables || [],
      payment_deposit: body.payment_deposit || '50%',
      payment_prototype: body.payment_prototype || '25%',
      payment_final: body.payment_final || '25%',
      payment_methods: body.payment_methods || '',
      late_fee_terms: body.late_fee_terms || '',
      ip_option: body.ip_option || 'A',
      ip_details: body.ip_details || '',
      revision_rounds: body.revision_rounds ?? 2,
      revision_rate: body.revision_rate || '$150/hour',
      timeline_days: body.timeline_days || '',
      prototype_review_days: body.prototype_review_days ?? 5,
      maintenance_tier: body.maintenance_tier || 'none',
      maintenance_rate: body.maintenance_rate || '',
      confidentiality_years: body.confidentiality_years ?? 2,
      termination_notice_days: body.termination_notice_days ?? 14,
      governing_state: body.governing_state || 'Illinois',
      total_value: totalValueText,
      total_value_amount: parseCurrency(totalValueText),
      notes: body.notes || '',
      signed_date: signedDateText,
      signed_on: parseIsoDate(signedDateText),
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'contract.created',
    actorScope: 'user', resourceType: 'contract', resourceId: data.id,
    metadata: { title: body.title }, request,
  });

  return NextResponse.json(data, { status: 201 });
}
