import { NextRequest, NextResponse } from 'next/server';
import { requireSession, type SessionContext } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';

// GET /api/templates — list templates (system + org-scoped)
export async function GET(req: NextRequest) {
  try {
    const ctx = await requireSession();
    if (ctx instanceof Response) return ctx;
    const { orgId } = ctx as SessionContext;

    const supabase = await createSupabaseServer();
    const url = new URL(req.url);
    const type = url.searchParams.get('type');
    const industry = url.searchParams.get('industry');
    const systemOnly = url.searchParams.get('system_only');

    // Fetch system templates + org templates in parallel
    let systemQuery = supabase
      .from('templates')
      .select('id, name, description, type, industry, project_type, sections_config, data, is_system, is_featured, badge, ai_fill_config, usage_count, created_at')
      .eq('is_system', true);

    let orgQuery = supabase
      .from('templates')
      .select('id, name, description, type, industry, project_type, sections_config, data, is_system, is_featured, badge, ai_fill_config, usage_count, created_at')
      .eq('org_id', orgId)
      .eq('is_system', false);

    if (type) {
      systemQuery = systemQuery.eq('type', type);
      orgQuery = orgQuery.eq('type', type);
    }
    if (industry) {
      systemQuery = systemQuery.eq('industry', industry);
      orgQuery = orgQuery.eq('industry', industry);
    }

    if (systemOnly === 'true') {
      const { data, error } = await systemQuery.order('industry').order('name');
      if (error) {
        return NextResponse.json({ error: 'Failed to fetch templates' }, { status: 500 });
      }
      return NextResponse.json(data);
    }

    const [systemResult, orgResult] = await Promise.allSettled([
      systemQuery.order('industry').order('name'),
      orgQuery.order('created_at', { ascending: false }),
    ]);

    const systemTemplates = systemResult.status === 'fulfilled' ? (systemResult.value.data ?? []) : [];
    const orgTemplates = orgResult.status === 'fulfilled' ? (orgResult.value.data ?? []) : [];

    return NextResponse.json({
      system: systemTemplates,
      org: orgTemplates,
    });
  } catch (err) {
    console.error('[templates] GET error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST /api/templates — save a new org template
export async function POST(req: NextRequest) {
  try {
    const ctx = await requireSession();
    if (ctx instanceof Response) return ctx;
    const { orgId } = ctx as SessionContext;

    const body = await req.json();
    const { name, description, type, industry, project_type, sections_config, data, badge } = body;

    if (!name || !type) {
      return NextResponse.json({ error: 'name and type are required' }, { status: 400 });
    }

    const validTypes = ['proposal', 'contract', 'sow', 'executive_summary'];
    if (!validTypes.includes(type)) {
      return NextResponse.json({ error: `type must be one of: ${validTypes.join(', ')}` }, { status: 400 });
    }

    const supabase = await createSupabaseServer();
    const { data: template, error } = await supabase
      .from('templates')
      .insert({
        name,
        description: description || '',
        type,
        industry: industry || '',
        project_type: project_type || '',
        sections_config: sections_config || [],
        data: data || {},
        org_id: orgId,
        is_system: false,
        is_featured: false,
        badge: badge || '',
      })
      .select()
      .single();

    if (error) {
      console.error('[templates] POST insert error:', error);
      return NextResponse.json({ error: 'Failed to create template' }, { status: 500 });
    }

    return NextResponse.json(template, { status: 201 });
  } catch (err) {
    console.error('[templates] POST error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
