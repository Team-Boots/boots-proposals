import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

async function requireEnterprisePlan(orgId: string): Promise<Response | null> {
  const supabase = await createSupabaseServer();
  const { data: org } = await supabase
    .from('organizations')
    .select('plan')
    .eq('id', orgId)
    .single();
  if (org?.plan !== 'enterprise') {
    return NextResponse.json(
      { error: 'Reports are available on the Enterprise plan', upgrade_url: '/pricing' },
      { status: 403 },
    );
  }
  return null;
}

// GET /api/reports/[id]
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const planCheck = await requireEnterprisePlan(ctx.orgId);
  if (planCheck) return planCheck;

  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (error) return NextResponse.json({ error: safeError(error, 'Not found') }, { status: 404 });
  return NextResponse.json(data);
}

// PUT /api/reports/[id]
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const planCheckPut = await requireEnterprisePlan(ctx.orgId);
  if (planCheckPut) return planCheckPut;

  const { id } = await params;
  const body = await request.json();
  const supabase = await createSupabaseServer();

  // Only allow known mutable fields (allowlist pattern)
  const MUTABLE_FIELDS = [
    'title', 'subtitle', 'client_name', 'author_name', 'sections',
    'source_documents', 'example_report_text', 'protocol_data',
    'data_mappings', 'generation_status', 'report_type',
  ] as const;

  const updateData: Record<string, unknown> = {};
  for (const field of MUTABLE_FIELDS) {
    if (body[field] !== undefined) {
      updateData[field] = body[field];
    }
  }

  const { data, error } = await supabase
    .from('reports')
    .update(updateData)
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .select()
    .single();

  if (error) return NextResponse.json({ error: safeError(error) }, { status: 500 });
  return NextResponse.json(data);
}

// DELETE /api/reports/[id]
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const planCheckDel = await requireEnterprisePlan(ctx.orgId);
  if (planCheckDel) return planCheckDel;

  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { error } = await supabase
    .from('reports')
    .delete()
    .eq('id', id)
    .eq('org_id', ctx.orgId);

  if (error) return NextResponse.json({ error: safeError(error) }, { status: 500 });
  return NextResponse.json({ success: true });
}
