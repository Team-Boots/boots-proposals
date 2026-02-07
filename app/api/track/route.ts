import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// POST /api/track — Public beacon endpoint (no auth)
export async function POST(request: NextRequest) {
  const body = await request.json();

  if (!body.document_type || !body.slug) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  }

  const forwarded = request.headers.get('x-forwarded-for');
  const viewer_ip = forwarded?.split(',')[0]?.trim() || 'unknown';

  await supabase.from('page_views').insert({
    document_type: body.document_type,
    document_id: body.document_id || '00000000-0000-0000-0000-000000000000',
    slug: body.slug,
    viewer_ip,
    user_agent: request.headers.get('user-agent') || '',
    referrer: request.headers.get('referer') || '',
  });

  return NextResponse.json({ ok: true });
}
