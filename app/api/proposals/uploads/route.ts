import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { parseJsonBody } from '@/lib/api-helpers';
import { safeError } from '@/lib/api-error';
import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  type PersistRequest,
  type PersistResponse,
} from '@/lib/upload-docs/types';

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const ctx = await requireRole('owner', 'admin', 'member');
  if (ctx instanceof Response) return ctx;

  const body = await parseJsonBody<Partial<PersistRequest>>(request);
  if (body instanceof Response) return body;

  const { uploadSessionId, storageKey, filename, mimeType, byteSize } = body;

  if (typeof uploadSessionId !== 'string' || !UUID_V4_RE.test(uploadSessionId)) {
    return NextResponse.json({ error: 'uploadSessionId must be a UUID v4' }, { status: 400 });
  }
  if (typeof storageKey !== 'string' || storageKey.length === 0) {
    return NextResponse.json({ error: 'storageKey is required' }, { status: 400 });
  }
  // Defense-in-depth: client could pass a storageKey for a different org's
  // path. The DB INSERT will pass RLS only because we set org_id from the
  // session, but we also reject the request to avoid orphaned rows pointing
  // at storage paths the inserter can't actually read back.
  const expectedPrefix = `${ctx.orgId}/proposals/${uploadSessionId}/`;
  if (!storageKey.startsWith(expectedPrefix)) {
    return NextResponse.json(
      { error: 'storageKey does not match this session and org' },
      { status: 400 },
    );
  }
  if (typeof filename !== 'string' || filename.length === 0) {
    return NextResponse.json({ error: 'filename is required' }, { status: 400 });
  }
  if (typeof mimeType !== 'string' || !(ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
  }
  if (
    typeof byteSize !== 'number' ||
    !Number.isFinite(byteSize) ||
    byteSize <= 0 ||
    byteSize > MAX_FILE_SIZE_BYTES
  ) {
    return NextResponse.json({ error: 'byteSize is invalid' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from('proposal_uploads')
    .insert({
      org_id: ctx.orgId,
      upload_session_id: uploadSessionId,
      storage_key: storageKey,
      filename,
      mime_type: mimeType,
      byte_size: byteSize,
      created_by: ctx.userId,
    })
    .select('id')
    .single();

  if (error || !data) {
    console.error('[uploads] insert proposal_uploads failed:', error?.message);
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  const payload: PersistResponse = { uploadId: data.id };
  return NextResponse.json(payload);
}
