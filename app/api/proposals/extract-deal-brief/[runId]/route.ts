import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { dealBriefSchema, type DealBrief } from '@/lib/upload-docs/deal-brief-schema';

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface ExtractRunStatus {
  runId: string;
  status: string;
  brief: DealBrief | null;
  error: string | null;
  errorCode: string | null;
  filesParsed: number | null;
  filesFailed: number | null;
  corpusTruncated: boolean | null;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ runId: string }> },
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const { runId } = await params;
  if (!UUID_V4_RE.test(runId)) {
    return NextResponse.json({ error: 'runId must be a UUID v4' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();
  const { data: job, error } = await supabase
    .from('jobs')
    .select('id, status, result, error, error_code, job_type')
    .eq('id', runId)
    .eq('org_id', ctx.orgId)
    .single();

  if (error || !job) {
    return NextResponse.json({ error: 'Run not found' }, { status: 404 });
  }
  if (job.job_type !== 'extract_deal_brief') {
    return NextResponse.json({ error: 'Run is not an extract_deal_brief job' }, { status: 400 });
  }

  const result = (job.result ?? null) as Record<string, unknown> | null;
  let brief: DealBrief | null = null;
  if (result && typeof result === 'object' && result.brief) {
    const parsed = dealBriefSchema.safeParse(result.brief);
    brief = parsed.success ? parsed.data : null;
  }

  const payload: ExtractRunStatus = {
    runId: job.id,
    status: job.status,
    brief,
    error: job.error ?? null,
    errorCode: job.error_code ?? null,
    filesParsed: typeof result?.filesParsed === 'number' ? (result.filesParsed as number) : null,
    filesFailed: typeof result?.filesFailed === 'number' ? (result.filesFailed as number) : null,
    corpusTruncated:
      typeof result?.corpusTruncated === 'boolean' ? (result.corpusTruncated as boolean) : null,
  };

  return NextResponse.json(payload);
}
