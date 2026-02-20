import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';

const BRAIN_URL = process.env.BOOTS_BRAIN_URL ?? 'https://boots-brain.fly.dev';

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await request.json().catch(() => null);
  const url = body?.url;
  if (!url || typeof url !== 'string') {
    return NextResponse.json({ error: 'url is required' }, { status: 400 });
  }

  // Inject the authenticated org_id — never trust client-supplied org_id
  const res = await fetch(`${BRAIN_URL}/onboard_company`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ org_id: ctx.orgId, url }),
  }).catch(() => null);

  if (!res || !res.ok) {
    return NextResponse.json({ error: 'Brain service unavailable' }, { status: 502 });
  }

  return NextResponse.json(await res.json());
}
