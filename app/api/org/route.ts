import { NextRequest, NextResponse } from 'next/server';
import { requireSession, requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { safeError } from '@/lib/api-error';
import { writeAuditLog } from '@/lib/audit-log';

const PAYMENT_SETTING_KEYS = [
  'deposit_policy_type',
  'deposit_default_percent',
  'deposit_default_fixed_cents',
  'balance_due_trigger',
  'accepted_payment_methods',
  'pass_surcharge_to_buyer',
  'tax_mode',
] as const;

export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();
  const { data: org, error } = await supabase
    .from('organizations')
    .select(
      'id, name, completed_onboarding, chatbot_instructions, branding, plan, ' +
      'deposit_policy_type, deposit_default_percent, deposit_default_fixed_cents, ' +
      'balance_due_trigger, accepted_payment_methods, pass_surcharge_to_buyer, tax_mode, ' +
      'stripe_account_id, stripe_account_status'
    )
    .eq('id', ctx.orgId)
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json(org);
}

export async function PATCH(request: NextRequest) {
  const ctx = await requireRole('owner', 'admin');
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const supabase = await createSupabaseServer();

  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.completed_onboarding !== undefined) updates.completed_onboarding = body.completed_onboarding;
  if (body.branding !== undefined) updates.branding = body.branding;
  if (body.chatbot_instructions !== undefined) updates.chatbot_instructions = body.chatbot_instructions;
  if (body.website_url !== undefined) updates.website_url = body.website_url;
  if (body.intelligence_source !== undefined) updates.intelligence_source = body.intelligence_source;
  if (body.deposit_policy_type !== undefined) updates.deposit_policy_type = body.deposit_policy_type;
  if (body.deposit_default_percent !== undefined) updates.deposit_default_percent = body.deposit_default_percent;
  if (body.deposit_default_fixed_cents !== undefined) updates.deposit_default_fixed_cents = body.deposit_default_fixed_cents;
  if (body.balance_due_trigger !== undefined) updates.balance_due_trigger = body.balance_due_trigger;
  if (body.accepted_payment_methods !== undefined) updates.accepted_payment_methods = body.accepted_payment_methods;
  if (body.pass_surcharge_to_buyer !== undefined) updates.pass_surcharge_to_buyer = body.pass_surcharge_to_buyer;
  if (body.tax_mode !== undefined) updates.tax_mode = body.tax_mode;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
  }

  const { error } = await supabase
    .from('organizations')
    .update(updates)
    .eq('id', ctx.orgId);

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  const changedPaymentKeys = PAYMENT_SETTING_KEYS.filter((k) => k in updates);
  if (changedPaymentKeys.length > 0) {
    const changedFields: Record<string, unknown> = {};
    for (const key of changedPaymentKeys) changedFields[key] = updates[key];
    await writeAuditLog({
      orgId: ctx.orgId,
      userId: ctx.userId,
      action: 'org.payment_settings.updated',
      actorScope: 'user',
      resourceType: 'organization',
      resourceId: ctx.orgId,
      metadata: { changed_fields: changedFields },
      request,
    });
  }

  return NextResponse.json({ ok: true });
}
