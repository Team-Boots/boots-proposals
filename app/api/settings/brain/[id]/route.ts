import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { safeError } from '@/lib/api-error';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const { id } = await params;
  const body = await request.json();
  const { content_text } = body as { content_text?: string };

  if (!content_text || content_text.trim().length < 10) {
    return NextResponse.json({ error: 'Content must be at least 10 characters' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from('org_brain')
    .update({ content_text: content_text.trim() })
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .select()
    .single();

  if (error || !data) {
    return NextResponse.json({ error: 'Not found or unauthorized' }, { status: 404 });
  }

  return NextResponse.json({ entry: data });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const { id } = await params;
  const supabase = await createSupabaseServer();

  // RLS ensures only rows from the user's org are visible
  const { error } = await supabase
    .from('org_brain')
    .delete()
    .eq('id', id)
    .eq('org_id', ctx.orgId);

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
