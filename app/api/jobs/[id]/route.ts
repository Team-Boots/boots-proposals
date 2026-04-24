import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireSession();
    if (ctx instanceof Response) return ctx;

    const { id } = await params;
    const supabase = await createSupabaseServer();

    const { data: job, error } = await supabase
      .from('jobs')
      .select('id, status, result, error, error_code, retry_count')
      .eq('id', id)
      .eq('org_id', ctx.orgId)
      .single();

    if (error || !job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    return NextResponse.json(job);
  } catch (err) {
    console.error('[jobs/GET]', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
