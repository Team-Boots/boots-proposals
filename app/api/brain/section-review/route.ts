import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';
import { BRAIN_CONTENT_TYPES, type BrainContentType } from '@/lib/brain-readiness';

function isValidContentType(value: unknown): value is BrainContentType {
  return typeof value === 'string' && (BRAIN_CONTENT_TYPES as readonly string[]).includes(value);
}

export async function POST(req: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await req.json().catch(() => ({}));
  const { content_type } = body as { content_type?: unknown };

  if (!isValidContentType(content_type)) {
    return NextResponse.json(
      { error: `Invalid content_type. Must be one of: ${BRAIN_CONTENT_TYPES.join(', ')}` },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServer();

  const { error } = await supabase
    .from('org_brain_section_reviews')
    .upsert(
      {
        org_id: ctx.orgId,
        content_type,
        reviewed_by: ctx.userId,
        reviewed_at: new Date().toISOString(),
      },
      { onConflict: 'org_id,content_type' },
    );

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId,
    userId: ctx.userId,
    action: 'settings.brain_section_reviewed',
    actorScope: 'user',
    resourceType: 'org_brain_section_reviews',
    resourceId: `${ctx.orgId}:${content_type}`,
    metadata: { content_type },
    request: req,
  });

  return NextResponse.json({ ok: true, content_type });
}

export async function DELETE(req: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const { searchParams } = new URL(req.url);
  const content_type = searchParams.get('content_type');

  if (!isValidContentType(content_type)) {
    return NextResponse.json(
      { error: `Invalid content_type. Must be one of: ${BRAIN_CONTENT_TYPES.join(', ')}` },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServer();

  const { error } = await supabase
    .from('org_brain_section_reviews')
    .delete()
    .eq('org_id', ctx.orgId)
    .eq('content_type', content_type);

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json({ ok: true, content_type });
}
