import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

const SIGNED_PDFS_BUCKET = 'signed-pdfs';
// Short TTL on the signed URL — the buyer clicks Download right after we
// hand it back, so 5 minutes is generous. Keeps leaked URLs short-lived.
const SIGNED_URL_TTL_SECONDS = 300;

function clientIp(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}

// GET /api/public/proposals/[slug]/signed-pdf
//
// Public (no-auth). Buyer hits this from /p/[slug] Done step to fetch a
// short-lived signed download URL for the rendered signed PDF. Returns
// { ready: false } when the worker hasn't finished rendering yet (the UI
// polls), or { ready: true, url } once the storage key is populated.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const rl = checkRateLimit(
    clientIp(request),
    `proposal-signed-pdf:${slug}`,
    RATE_LIMITS.tracking,
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests — please wait a moment and try again.' },
      { status: 429 },
    );
  }

  const admin = supabaseAdmin();
  const { data: proposal, error } = await admin
    .from('proposals')
    .select('id, signed_at, signed_pdf_storage_key, status')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();

  if (error || !proposal) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }
  if (!proposal.signed_at) {
    // Not signed yet — refuse rather than expose render state for unsigned proposals.
    return NextResponse.json({ error: 'Proposal is not signed' }, { status: 409 });
  }
  if (!proposal.signed_pdf_storage_key) {
    return NextResponse.json({ ready: false });
  }

  const { data: signed, error: signErr } = await admin.storage
    .from(SIGNED_PDFS_BUCKET)
    .createSignedUrl(proposal.signed_pdf_storage_key, SIGNED_URL_TTL_SECONDS);

  if (signErr || !signed?.signedUrl) {
    return NextResponse.json(
      { error: 'Could not prepare download link' },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ready: true,
    url: signed.signedUrl,
    expires_in: SIGNED_URL_TTL_SECONDS,
  });
}
