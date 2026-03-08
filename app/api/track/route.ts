import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

// POST /api/track — Public beacon endpoint (no auth)
export async function POST(request: NextRequest) {
  // Rate limit: public endpoint, protect against abuse
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'track', RATE_LIMITS.tracking);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body.document_type || !body.slug) {
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
  }

  const supabase = supabaseAdmin();

  // Look up the org_id from the document
  let org_id: string | null = null;
  if (body.document_type === 'proposal') {
    const { data } = await supabase
      .from('proposals')
      .select('org_id')
      .eq('slug', body.slug)
      .single();
    org_id = data?.org_id;
  } else if (body.document_type === 'contract') {
    const { data } = await supabase
      .from('contracts')
      .select('org_id')
      .eq('slug', body.slug)
      .single();
    org_id = data?.org_id;
  } else if (body.document_type === 'report') {
    const { data } = await supabase
      .from('reports')
      .select('org_id')
      .eq('slug', body.slug)
      .single();
    org_id = data?.org_id;
  }

  if (!org_id) {
    return NextResponse.json({ error: 'Document not found' }, { status: 404 });
  }

  const forwarded = request.headers.get('x-forwarded-for');
  const viewer_ip = forwarded?.split(',')[0]?.trim() || 'unknown';

  const { data: view, error } = await supabase
    .from('page_views')
    .insert({
      org_id,
      document_type: body.document_type,
      document_id: body.document_id || '00000000-0000-0000-0000-000000000000',
      slug: body.slug,
      viewer_ip,
      user_agent: request.headers.get('user-agent') || '',
      referrer: request.headers.get('referer') || '',
      device_type: body.device_type || '',
    })
    .select('id')
    .single();

  if (error) {
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  return NextResponse.json({ ok: true, id: view.id });
}
