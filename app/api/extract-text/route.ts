import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import { parseJsonBody } from '@/lib/api-helpers';

// POST /api/extract-text — Create an extract_text job for the worker
// Browser uploads file to Supabase Storage first, then calls this with { storage_path, filename }
export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await parseJsonBody<{ storage_path?: string; filename?: string }>(request);
  if (body instanceof Response) return body;
  const { storage_path, filename } = body;

  if (!storage_path || !filename) {
    return NextResponse.json({ error: 'storage_path and filename are required' }, { status: 400 });
  }

  // Server-side file extension validation
  const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'];
  const ext = filename.toLowerCase().slice(filename.lastIndexOf('.'));
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return NextResponse.json(
      { error: 'Unsupported file type. Accepted: PDF, DOCX, TXT, MD.' },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServer();

  // Check file size via storage metadata (10MB limit)
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const pathParts = storage_path.split('/');
  const folder = pathParts.slice(0, -1).join('/');
  const fileName = pathParts[pathParts.length - 1];
  const { data: fileList } = await supabase.storage
    .from('documents')
    .list(folder, { search: fileName, limit: 1 });

  const fileSize = fileList?.[0]?.metadata?.size;
  if (typeof fileSize === 'number' && fileSize > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: 'File too large. Maximum size is 10MB.' },
      { status: 413 },
    );
  }

  // Check org kill switch
  const { data: org } = await supabase
    .from('organizations')
    .select('ai_enabled')
    .eq('id', ctx.orgId)
    .single();

  if (org && org.ai_enabled === false) {
    await writeAuditLog({
      orgId: ctx.orgId, userId: ctx.userId, action: 'extract_text.blocked_by_kill_switch',
      actorScope: 'system', resourceType: 'job',
      metadata: { reason: 'org_ai_disabled', job_type: 'extract_text' }, request,
    });
    return NextResponse.json({ error: 'AI features are disabled for your organization' }, { status: 403 });
  }

  // Check global kill switch
  const { data: setting } = await supabase
    .from('system_settings')
    .select('value')
    .eq('key', 'ai_kill_switch')
    .single();

  if (setting?.value && (setting.value as { enabled?: boolean }).enabled === true) {
    await writeAuditLog({
      orgId: ctx.orgId, userId: ctx.userId, action: 'extract_text.blocked_by_kill_switch',
      actorScope: 'system', resourceType: 'job',
      metadata: { reason: 'global_kill_switch', job_type: 'extract_text' }, request,
    });
    return NextResponse.json({ error: 'AI features are temporarily disabled' }, { status: 503 });
  }

  // Create job for worker to process
  const { data: job, error } = await supabase
    .from('jobs')
    .insert({
      org_id: ctx.orgId,
      created_by: ctx.userId,
      job_type: 'extract_text',
      payload: { storage_path, filename },
    })
    .select('id, status')
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'extract_text.requested',
    actorScope: 'user', resourceType: 'job', resourceId: job.id,
    metadata: { job_type: 'extract_text', input_source: 'file_upload', filename }, request,
  });

  return NextResponse.json({ id: job.id, status: job.status });
}
