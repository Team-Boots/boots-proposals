import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';

// GET /api/templates?type=proposal|contract
export async function GET(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const supabase = await createSupabaseServer();
  const type = request.nextUrl.searchParams.get('type');

  const includeSystem = request.nextUrl.searchParams.get('include_system') !== 'false';

  // Fetch org templates
  let orgQuery = supabase
    .from('templates')
    .select('id, name, description, type, industry, project_type, sections_config, is_system, created_at, updated_at')
    .eq('org_id', ctx.orgId)
    .order('name');

  if (type) {
    orgQuery = orgQuery.eq('type', type);
  }

  const { data: orgTemplates, error: orgError } = await orgQuery;

  if (orgError) {
    return NextResponse.json({ error: orgError.message }, { status: 500 });
  }

  // Also fetch system templates if requested
  let systemTemplates: typeof orgTemplates = [];
  if (includeSystem) {
    let sysQuery = supabase
      .from('templates')
      .select('id, name, description, type, industry, project_type, sections_config, is_system, created_at, updated_at')
      .eq('is_system', true)
      .is('org_id', null)
      .order('name');

    if (type) {
      sysQuery = sysQuery.eq('type', type);
    }

    const { data: sysData } = await sysQuery;
    systemTemplates = sysData || [];
  }

  const data = [...systemTemplates, ...(orgTemplates || [])];

  return NextResponse.json(data);
}

// POST /api/templates - Save a template
export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const body = await request.json();
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('templates')
    .insert({
      org_id: ctx.orgId,
      name: body.name || 'Untitled Template',
      description: body.description || '',
      type: body.type,
      data: body.data || {},
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
