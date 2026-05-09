import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { writeAuditLog } from '@/lib/audit-log';

const SIGNATURE_BUCKET = 'client-assets';
const MAX_SIGNATURE_BYTES = 2 * 1024 * 1024;
const SIGNER_NAME_MAX = 200;

const signerNameSchema = z
  .string()
  .trim()
  .min(1, 'Signer name is required')
  .max(SIGNER_NAME_MAX, `Signer name must be ${SIGNER_NAME_MAX} characters or fewer`);

function clientIp(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const rl = checkRateLimit(clientIp(request), `proposal-sign:${slug}`, RATE_LIMITS.proposalSign);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many sign attempts — please wait a few minutes and try again.' },
      { status: 429 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid form body' }, { status: 400 });
  }

  const signerNameResult = signerNameSchema.safeParse(formData.get('signer_name'));
  if (!signerNameResult.success) {
    return NextResponse.json(
      { error: signerNameResult.error.issues[0]?.message ?? 'Invalid signer name' },
      { status: 400 },
    );
  }
  const signerName = signerNameResult.data;

  const signatureField = formData.get('signature');
  if (!(signatureField instanceof Blob)) {
    return NextResponse.json({ error: 'Signature image is required' }, { status: 400 });
  }
  if (signatureField.type !== 'image/png') {
    return NextResponse.json({ error: 'Signature must be a PNG image' }, { status: 400 });
  }
  if (signatureField.size === 0 || signatureField.size > MAX_SIGNATURE_BYTES) {
    return NextResponse.json(
      { error: 'Signature image is empty or exceeds 2 MB' },
      { status: 400 },
    );
  }

  const admin = supabaseAdmin();

  const { data: proposal, error: lookupErr } = await admin
    .from('proposals')
    .select('id, org_id, signed_at')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();

  if (lookupErr || !proposal) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  if (proposal.signed_at) {
    return NextResponse.json(
      { error: 'This proposal has already been signed.' },
      { status: 409 },
    );
  }

  const objectId = crypto.randomUUID();
  const storagePath = `${proposal.org_id}/proposals/${proposal.id}/signatures/${objectId}.png`;

  const buffer = Buffer.from(await signatureField.arrayBuffer());
  const { error: uploadErr } = await admin.storage
    .from(SIGNATURE_BUCKET)
    .upload(storagePath, buffer, { contentType: 'image/png', upsert: false });

  if (uploadErr) {
    return NextResponse.json({ error: 'Could not store signature' }, { status: 500 });
  }

  const signedAt = new Date().toISOString();
  const { error: updateErr } = await admin
    .from('proposals')
    .update({ signed_at: signedAt, signature_path: storagePath })
    .eq('id', proposal.id);

  if (updateErr) {
    await admin.storage.from(SIGNATURE_BUCKET).remove([storagePath]);
    return NextResponse.json({ error: 'Could not record signature' }, { status: 500 });
  }

  await writeAuditLog({
    orgId: proposal.org_id,
    action: 'proposal.signed',
    actorScope: 'public',
    resourceType: 'proposal',
    resourceId: proposal.id,
    metadata: { slug, signer_name: signerName },
    request,
  });

  // Fire-and-forget render of the signed PDF. The sign action is the canonical
  // event; if enqueue fails we still return success — the buyer's signature is
  // recorded, the PDF can be re-rendered later by an ops backfill if needed.
  await enqueueSignedPdfRender(admin, proposal.id, proposal.org_id, signerName);

  return NextResponse.json({ signed_at: signedAt, signature_path: storagePath });
}

async function enqueueSignedPdfRender(
  admin: ReturnType<typeof supabaseAdmin>,
  proposalId: string,
  orgId: string,
  signerName: string,
): Promise<void> {
  // Find any org member to satisfy jobs.created_by NOT NULL. Prefer an owner
  // for clean attribution; fall back to any member. This route runs
  // unauthenticated, so there's no buyer-side user UUID we could use.
  const { data: members } = await admin
    .from('org_members')
    .select('profile_id, role')
    .eq('org_id', orgId)
    .order('role', { ascending: true })
    .limit(5);

  const owner = members?.find((m) => m.role === 'owner') ?? members?.[0];
  if (!owner?.profile_id) {
    console.warn('[sign] could not enqueue render_signed_pdf — no org member found', { orgId });
    return;
  }

  const { error } = await admin.from('jobs').insert({
    org_id: orgId,
    created_by: owner.profile_id,
    job_type: 'render_signed_pdf',
    payload: { proposal_id: proposalId, signer_name: signerName },
  });

  if (error) {
    console.warn('[sign] could not enqueue render_signed_pdf', {
      proposalId,
      error: error.message,
    });
  }
}
