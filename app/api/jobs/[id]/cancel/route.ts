import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const { id } = await params;
  const supabase = await createSupabaseServer();

  // RLS ensures org scoping. Only cancel if queued or running.
  const { data: job, error: fetchError } = await supabase
    .from('jobs')
    .select('id, status')
    .eq('id', id)
    .single();

  if (fetchError || !job) {
    return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  }

  if (!['queued', 'running'].includes(job.status)) {
    return NextResponse.json({ error: `Cannot cancel job with status: ${job.status}` }, { status: 400 });
  }

  const { error } = await supabase
    .from('jobs')
    .update({ status: 'cancelled' })
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ id, status: 'cancelled' });
}
