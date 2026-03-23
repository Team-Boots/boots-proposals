import { NextRequest, NextResponse } from 'next/server';
import { requireSession, requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { safeError } from '@/lib/api-error';

export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();
  const { data: org, error } = await supabase
    .from('organizations')
    .select('id, name, completed_onboarding, chatbot_instructions, branding, plan')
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

  return NextResponse.json({ ok: true });
}
