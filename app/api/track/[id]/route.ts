import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// PATCH /api/track/[id] — Heartbeat endpoint (no auth, public beacon)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();

  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }

  const supabase = supabaseAdmin();

  const updates: Record<string, unknown> = {};
  if (body.duration_seconds !== undefined) updates.duration_seconds = body.duration_seconds;
  if (body.sections_viewed !== undefined) updates.sections_viewed = body.sections_viewed;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ ok: true });
  }

  const { data } = await supabase
    .from('page_views')
    .update(updates)
    .eq('id', id)
    .select('id');

  if (!data || data.length === 0) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
