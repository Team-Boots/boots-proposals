import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

const VALID_CONTENT_TYPES = [
  'service',
  'pricing',
  'voice',
  'case_study',
  'proposal_pattern',
] as const;

export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('org_brain')
    .select('id, org_id, content_type, content_text, created_at')
    .eq('org_id', ctx.orgId)
    .order('content_type')
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json({ entries: data || [] });
}

export async function POST(req: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await req.json();
  const { content_type, content_text } = body;

  // Validate content_type
  if (!VALID_CONTENT_TYPES.includes(content_type)) {
    return NextResponse.json(
      { error: `Invalid content_type. Must be one of: ${VALID_CONTENT_TYPES.join(', ')}` },
      { status: 400 }
    );
  }

  // Validate content_text
  if (!content_text || typeof content_text !== 'string' || content_text.trim().length < 10) {
    return NextResponse.json(
      { error: 'content_text must be at least 10 characters' },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('org_brain')
    .insert({
      org_id: ctx.orgId,
      content_type,
      content_text: content_text.trim(),
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  await writeAuditLog({
    orgId: ctx.orgId, userId: ctx.userId, action: 'settings.brain_updated',
    actorScope: 'user', resourceType: 'org_brain', resourceId: data.id,
    metadata: { content_type }, request: req,
  });

  return NextResponse.json({ entry: data }, { status: 201 });
}
