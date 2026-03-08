import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { checkLimit } from '@/lib/check-limit';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

export async function POST(request: NextRequest) {
  // Rate limit: protect against abuse (AI generation costs real money)
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'generate-contract', RATE_LIMITS.aiGeneration);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  // Enforce contracts limit
  const limit = await checkLimit(ctx.orgId, 'contracts');
  if (!limit.allowed) {
    return NextResponse.json({
      error: 'limit_reached',
      limit: 'contracts',
      current: limit.current,
      max: limit.max,
      upgrade_url: '/pricing',
    }, { status: 403 });
  }

  const contentType = request.headers.get('content-type') || '';
  let notes: string | null = null;

  if (contentType.includes('multipart/form-data')) {
    // File upload — extract text server-side then create job with text
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    const name = file.name.toLowerCase();
    const arrayBuffer = await file.arrayBuffer();

    if (name.endsWith('.pdf')) {
      // PDF text extraction using unpdf
      const { extractText } = await import('unpdf');
      const buffer = new Uint8Array(arrayBuffer);
      const { text } = await extractText(buffer);
      notes = Array.isArray(text) ? text.join('\n') : text;
    } else if (name.endsWith('.docx')) {
      const mammoth = await import('mammoth');
      const buffer = Buffer.from(arrayBuffer);
      const result = await mammoth.extractRawText({ buffer });
      notes = result.value;
    } else {
      // TXT, MD, etc.
      notes = Buffer.from(arrayBuffer).toString('utf-8');
    }
  } else {
    const body = await request.json();
    notes = body.notes;
  }

  if (!notes || !notes.trim()) {
    return NextResponse.json({ error: 'Notes or document content is required' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  // Fetch org settings (kill switch + branding + name for prompt personalization)
  const { data: org } = await supabase
    .from('organizations')
    .select('ai_enabled, branding, name')
    .eq('id', ctx.orgId)
    .single();

  if (org && org.ai_enabled === false) {
    await writeAuditLog({
      orgId: ctx.orgId, userId: ctx.userId, action: 'contract.blocked_by_kill_switch',
      actorScope: 'system', resourceType: 'job',
      metadata: { reason: 'org_ai_disabled', job_type: 'generate_contract' }, request,
    });
    return NextResponse.json({ error: 'AI generation is disabled for your organization' }, { status: 403 });
  }

  // Check global kill switch
  const { data: setting } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', 'ai_kill_switch')
    .single();

  if (setting?.value && (setting.value as { enabled?: boolean }).enabled === true) {
    await writeAuditLog({
      orgId: ctx.orgId, userId: ctx.userId, action: 'contract.blocked_by_kill_switch',
      actorScope: 'system', resourceType: 'job',
      metadata: { reason: 'global_kill_switch', job_type: 'generate_contract' }, request,
    });
    return NextResponse.json({ error: 'AI generation is temporarily disabled' }, { status: 503 });
  }

  // Determine input source for audit trail
  const inputSource = contentType.includes('multipart/form-data') ? 'file_upload' : 'notes';

  // Create job for worker to process
  const { data: job, error } = await supabase
    .from('jobs')
    .insert({
      org_id: ctx.orgId,
      created_by: ctx.userId,
      job_type: 'generate_contract',
      max_retries: 2,
      payload: {
        notes: notes.trim(),
        org_branding: org?.branding || null,
        org_name: org?.name || null,
      },
    })
    .select('id, status')
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'generate_contract.requested',
    actorScope: 'user', resourceType: 'job', resourceId: job.id,
    metadata: { job_type: 'generate_contract', input_source: inputSource }, request,
  });

  return NextResponse.json({ id: job.id, status: job.status });
}
