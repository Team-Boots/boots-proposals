import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';

const SIGNED_URL_TTL_SECONDS = 60 * 60; // 1 hour
const VALID_KINDS = ['photo', 'signature'] as const;
type AssetKind = (typeof VALID_KINDS)[number];

// GET /api/client-quotes/[id]/asset-url?kind=photo|signature
// Returns a short-lived signed URL for the requested asset on a client_quote
// owned by the caller's org. The bucket is private; this is the only way to read.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;

  const kindParam = request.nextUrl.searchParams.get('kind');
  if (!kindParam || !VALID_KINDS.includes(kindParam as AssetKind)) {
    return NextResponse.json(
      { error: `kind must be one of: ${VALID_KINDS.join(', ')}` },
      { status: 400 }
    );
  }
  const kind = kindParam as AssetKind;

  const supabase = await createSupabaseServer();
  const { data: quote, error } = await supabase
    .from('client_quotes')
    .select('photo_path, signature_path')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .maybeSingle();

  if (error || !quote) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const path = kind === 'photo' ? quote.photo_path : quote.signature_path;
  if (!path) {
    return NextResponse.json({ error: 'Asset not present' }, { status: 404 });
  }

  const { data: signed, error: signErr } = await supabase.storage
    .from('client-assets')
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);

  if (signErr || !signed?.signedUrl) {
    console.error('[asset-url] createSignedUrl failed:', signErr?.message);
    return NextResponse.json({ error: 'Failed to sign URL' }, { status: 500 });
  }

  return NextResponse.json({ url: signed.signedUrl, expires_in: SIGNED_URL_TTL_SECONDS });
}
