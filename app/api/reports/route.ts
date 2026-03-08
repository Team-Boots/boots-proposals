import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { checkLimit } from '@/lib/check-limit';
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

// GET /api/reports - List all reports
export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const planCheck = await requireEnterprisePlan(ctx.orgId);
  if (planCheck) return planCheck;

  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('reports')
    .select('id, slug, status, title, subtitle, client_name, author_name, date, created_at, updated_at')
    .eq('org_id', ctx.orgId)
    .order('updated_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }
  return NextResponse.json(data);
}

// POST /api/reports - Create a new report
export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const planCheck = await requireEnterprisePlan(ctx.orgId);
  if (planCheck) return planCheck;

  const limit = await checkLimit(ctx.orgId, 'reports');
  if (!limit.allowed) {
    return NextResponse.json({
      error: 'limit_reached',
      limit: 'reports',
      current: limit.current,
      max: limit.max,
      upgrade_url: '/pricing',
    }, { status: 403 });
  }

  const body = await request.json();
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('reports')
    .insert({
      org_id: ctx.orgId,
      title: body.title || 'Untitled Report',
      subtitle: body.subtitle || '',
      client_name: body.client_name || '',
      client_id: body.client_id || null,
      author_name: body.author_name || '',
      date: body.date || new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
      version: body.version || '1.0',
      sections: body.sections || [],
      source_documents: body.source_documents || [],
      example_report_text: body.example_report_text || '',
      example_report_filename: body.example_report_filename || '',
      notes: body.notes || '',
      protocol_data: body.protocol_data || null,
      data_mappings: body.data_mappings || [],
      generation_status: body.generation_status || {},
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }
  return NextResponse.json(data, { status: 201 });
}
