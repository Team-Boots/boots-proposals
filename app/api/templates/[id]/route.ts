import { NextRequest, NextResponse } from 'next/server';
import { requireSession, type SessionContext } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';

// GET /api/templates/[id] — get a single template
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireSession();
    if (ctx instanceof Response) return ctx;
    const { orgId } = ctx as SessionContext;

    const { id } = await params;
    const supabase = await createSupabaseServer();

    // Scope to system templates (visible to all orgs) OR this caller's org.
    // Cross-org requests resolve to no rows and return 404 (not 403) so that
    // template existence in other orgs is not disclosed.
    const { data: template, error } = await supabase
      .from('templates')
      .select('*')
      .eq('id', id)
      .or(`is_system.eq.true,org_id.eq.${orgId}`)
      .single();

    if (error || !template) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    return NextResponse.json(template);
  } catch (err) {
    console.error('[templates] GET [id] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PUT /api/templates/[id] — update an org template
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireSession();
    if (ctx instanceof Response) return ctx;
    const { orgId } = ctx as SessionContext;

    const { id } = await params;
    const body = await req.json();

    const supabase = await createSupabaseServer();

    // Verify ownership — cannot edit system templates
    const { data: existing, error: fetchError } = await supabase
      .from('templates')
      .select('id, is_system, org_id')
      .eq('id', id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    if (existing.is_system) {
      return NextResponse.json({ error: 'Cannot edit system templates' }, { status: 403 });
    }

    if (existing.org_id !== orgId) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    const { name, description, type, industry, project_type, sections_config, data, badge } = body;

    const { data: updated, error: updateError } = await supabase
      .from('templates')
      .update({
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(type !== undefined && { type }),
        ...(industry !== undefined && { industry }),
        ...(project_type !== undefined && { project_type }),
        ...(sections_config !== undefined && { sections_config }),
        ...(data !== undefined && { data }),
        ...(badge !== undefined && { badge }),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      console.error('[templates] PUT update error:', updateError);
      return NextResponse.json({ error: 'Failed to update template' }, { status: 500 });
    }

    return NextResponse.json(updated);
  } catch (err) {
    console.error('[templates] PUT error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE /api/templates/[id] — delete an org template
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireSession();
    if (ctx instanceof Response) return ctx;
    const { orgId } = ctx as SessionContext;

    const { id } = await params;
    const supabase = await createSupabaseServer();

    // Verify ownership — cannot delete system templates
    const { data: existing, error: fetchError } = await supabase
      .from('templates')
      .select('id, is_system, org_id')
      .eq('id', id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json({ error: 'Template not found' }, { status: 404 });
    }

    if (existing.is_system) {
      return NextResponse.json({ error: 'Cannot delete system templates' }, { status: 403 });
    }

    if (existing.org_id !== orgId) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    const { error: deleteError } = await supabase
      .from('templates')
      .delete()
      .eq('id', id);

    if (deleteError) {
      console.error('[templates] DELETE error:', deleteError);
      return NextResponse.json({ error: 'Failed to delete template' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[templates] DELETE error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
