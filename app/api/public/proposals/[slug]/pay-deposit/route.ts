import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { writeAuditLog } from '@/lib/audit-log';
import { createOrResumeDepositIntent } from '@/lib/stripe';

// Stripe USD card minimum is 50 cents. The deposits table CHECK enforces it
// at the DB level too — this gate just produces a clean 400 instead of a
// constraint violation.
const STRIPE_USD_MIN_CENTS = 50;
// Stripe payment amount ceiling for int4 cents (~$999,999.99).
const STRIPE_AMOUNT_MAX_CENTS = 99_999_999;

const bodySchema = z.object({
  buyer_email: z.string().trim().email().max(254),
});

function clientIp(req: NextRequest): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}

// POST /api/public/proposals/[slug]/pay-deposit
//
// Public (no-auth). Buyer hits this from /p/[slug] after signing. Server
// computes nothing about the amount — `proposals.deposit_amount_cents` was
// frozen at publish time. We just verify gates, hand off to Stripe, and
// return the clientSecret for the Payment Element to confirm.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  const rl = checkRateLimit(
    clientIp(request),
    `proposal-pay-deposit:${slug}`,
    RATE_LIMITS.proposalSign,
  );
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many payment attempts — please wait a few minutes and try again.' },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid request' },
      { status: 400 },
    );
  }
  const { buyer_email: buyerEmail } = parsed.data;

  const admin = supabaseAdmin();

  // Single query: proposal joined to its org so we can run all gate checks.
  const { data, error: lookupErr } = await admin
    .from('proposals')
    .select(
      `id, org_id, signed_at, deposit_amount_cents, deposit_paid_at,
       organizations!inner ( id, stripe_account_id, stripe_account_status )`,
    )
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();

  if (lookupErr || !data) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  // Supabase auto-types the !inner join as an array, but the runtime data is a
  // single object because proposals.org_id → organizations.id is many-to-one.
  // Cast through unknown to match runtime shape (same pattern as app/p/[slug]/page.tsx).
  const proposal = data as unknown as {
    id: string;
    org_id: string;
    signed_at: string | null;
    deposit_amount_cents: number | null;
    deposit_paid_at: string | null;
    organizations: {
      id: string;
      stripe_account_id: string | null;
      stripe_account_status: string | null;
    };
  };
  const org = proposal.organizations;
  if (!org) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  // Fail-closed gate. Order matches the user-facing severity: must-sign-first
  // before already-paid before seller-not-configured before bad-amount.
  if (!proposal.signed_at) {
    return NextResponse.json(
      { error: 'Sign the proposal before paying the deposit.' },
      { status: 412 },
    );
  }
  if (proposal.deposit_paid_at) {
    return NextResponse.json(
      { error: 'This deposit has already been paid. Check your inbox for the receipt.' },
      { status: 409 },
    );
  }
  if (!org.stripe_account_id) {
    return NextResponse.json(
      { error: 'The seller hasn’t finished payment setup. Reach out to them directly.' },
      { status: 503 },
    );
  }
  if (org.stripe_account_status !== 'enabled') {
    return NextResponse.json(
      { error: 'The seller hasn’t finished payment setup. Reach out to them directly.' },
      { status: 503 },
    );
  }
  const depositCents = proposal.deposit_amount_cents;
  if (depositCents === null || depositCents < STRIPE_USD_MIN_CENTS) {
    return NextResponse.json(
      { error: 'No deposit is configured for this proposal.' },
      { status: 400 },
    );
  }
  if (depositCents > STRIPE_AMOUNT_MAX_CENTS) {
    return NextResponse.json(
      { error: 'Deposit amount exceeds the supported maximum.' },
      { status: 400 },
    );
  }

  let result;
  try {
    result = await createOrResumeDepositIntent({
      proposal: { id: proposal.id, deposit_amount_cents: depositCents },
      org: { id: org.id, stripe_account_id: org.stripe_account_id },
      buyerEmail,
    });
  } catch (err) {
    console.error('[pay-deposit] PaymentIntent setup failed:', err);
    return NextResponse.json(
      { error: 'Could not start payment. Please try again in a moment.' },
      { status: 502 },
    );
  }

  if (result.kind === 'already_paid') {
    return NextResponse.json(
      { error: 'This deposit has already been paid. Check your inbox for the receipt.' },
      { status: 409 },
    );
  }

  await writeAuditLog({
    orgId: proposal.org_id,
    action: result.kind === 'created'
      ? 'payment.deposit.intent_created'
      : 'payment.deposit.intent_resumed',
    actorScope: 'public',
    resourceType: 'proposal',
    resourceId: proposal.id,
    metadata: {
      slug,
      stripe_payment_intent_id: result.paymentIntentId,
      amount_cents: depositCents,
      buyer_email: buyerEmail,
    },
    request,
  });

  return NextResponse.json({
    clientSecret: result.clientSecret,
    depositCents,
    currency: 'usd',
  });
}
