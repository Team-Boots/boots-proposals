import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { parseJsonBody } from '@/lib/api-helpers';
import { safeError } from '@/lib/api-error';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  type PresignRequest,
  type PresignResponse,
} from '@/lib/upload-docs/types';

// Multi-file drops can fire 5-10 presign calls in parallel for one user, so
// the per-IP budget here is intentionally generous. Burst, not abuse.
const PRESIGN_RATE_LIMIT = { max: 60, windowSeconds: 60 };

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sanitizeFilename(name: string): string {
  const trimmed = name.normalize('NFKC').replace(/^[./\\]+/, '');
  const safe = trimmed.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_');
  return safe.slice(0, 200) || 'file';
}

function extOf(filename: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(filename);
  return m ? m[1].toLowerCase() : '';
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const limit = checkRateLimit(ip, '/api/proposals/uploads/presign', PRESIGN_RATE_LIMIT);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many upload requests — slow down and try again.' },
      { status: 429 },
    );
  }

  const ctx = await requireRole('owner', 'admin', 'member');
  if (ctx instanceof Response) return ctx;

  const body = await parseJsonBody<Partial<PresignRequest>>(request);
  if (body instanceof Response) return body;

  const { uploadSessionId, filename, mimeType, byteSize } = body;

  if (typeof uploadSessionId !== 'string' || !UUID_V4_RE.test(uploadSessionId)) {
    return NextResponse.json({ error: 'uploadSessionId must be a UUID v4' }, { status: 400 });
  }
  if (typeof filename !== 'string' || filename.trim().length === 0) {
    return NextResponse.json({ error: 'filename is required' }, { status: 400 });
  }
  if (typeof mimeType !== 'string' || !(ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return NextResponse.json(
      { error: `Unsupported file type. Accepted: ${ALLOWED_EXTENSIONS.join(', ')}` },
      { status: 400 },
    );
  }
  if (typeof byteSize !== 'number' || !Number.isFinite(byteSize) || byteSize <= 0) {
    return NextResponse.json({ error: 'byteSize must be a positive number' }, { status: 400 });
  }
  if (byteSize > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: `File too large. Max size is ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB.` },
      { status: 400 },
    );
  }

  const safeName = sanitizeFilename(filename);
  const ext = extOf(safeName);
  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    return NextResponse.json(
      { error: `Unsupported file extension. Accepted: ${ALLOWED_EXTENSIONS.join(', ')}` },
      { status: 400 },
    );
  }

  const storageKey = `${ctx.orgId}/proposals/${uploadSessionId}/${safeName}`;

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .storage
    .from('client-assets')
    .createSignedUploadUrl(storageKey, { upsert: false });

  if (error || !data?.signedUrl || !data?.token) {
    console.error('[uploads/presign] createSignedUploadUrl failed:', error?.message);
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  const payload: PresignResponse = {
    signedUrl: data.signedUrl,
    token: data.token,
    storageKey,
  };
  return NextResponse.json(payload);
}
