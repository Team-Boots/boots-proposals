import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer, supabaseAdmin } from '@/lib/supabase';
import { stripe, deriveStripeAccountStatus } from '@/lib/stripe';
import { writeAuditLog } from '@/lib/audit-log';

// GET /api/settings/stripe/return?type=return|refresh
//
// Stripe redirects here at the end of the Account Links onboarding flow:
//   - type=return  → user clicked "Done" or finished onboarding. Re-fetch the
//                    account, persist the new status, redirect to the settings
//                    page so the user sees the updated state.
//   - type=refresh → the Account Link expired or the user abandoned. Mint a
//                    fresh link and redirect them back to Stripe to resume.
export async function GET(request: NextRequest) {
  const ctx = await requireRole('owner', 'admin');
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();
  const { data: org } = await supabase
    .from('organizations')
    .select('id, stripe_account_id')
    .eq('id', ctx.orgId)
    .single();

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
  const settingsUrl = `${baseUrl}/settings/payments`;

  if (!org?.stripe_account_id) {
    return NextResponse.redirect(`${settingsUrl}?stripe=error&reason=no_account`);
  }

  const type = request.nextUrl.searchParams.get('type');

  if (type === 'refresh') {
    try {
      const link = await stripe().accountLinks.create({
        account: org.stripe_account_id,
        type: 'account_onboarding',
        return_url: `${baseUrl}/api/settings/stripe/return?type=return`,
        refresh_url: `${baseUrl}/api/settings/stripe/return?type=refresh`,
      });
      return NextResponse.redirect(link.url);
    } catch (err) {
      console.error('[stripe/return] refresh link failed:', err);
      return NextResponse.redirect(`${settingsUrl}?stripe=error&reason=refresh_failed`);
    }
  }

  // type === 'return' (or anything else): reconcile state and bounce to settings.
  try {
    // Use v1 retrieve here even though the account was created via v2 — they
    // share the acct_* ID space, and the v1 shape (charges_enabled,
    // payouts_enabled, requirements.{disabled_reason, currently_due}) matches
    // what the account.updated webhook handler reads, so one helper covers both.
    const account = await stripe().accounts.retrieve(org.stripe_account_id);
    const status = deriveStripeAccountStatus(account);

    await supabaseAdmin()
      .from('organizations')
      .update({ stripe_account_status: status })
      .eq('id', org.id);

    await writeAuditLog({
      orgId: org.id,
      userId: ctx.userId,
      action: 'stripe.connect.return',
      actorScope: 'user',
      resourceType: 'stripe_account',
      resourceId: org.stripe_account_id,
      metadata: { status },
      request,
    });

    return NextResponse.redirect(
      `${settingsUrl}?stripe=${status === 'enabled' ? 'connected' : 'incomplete'}`,
    );
  } catch (err) {
    console.error('[stripe/return] retrieve failed:', err);
    return NextResponse.redirect(`${settingsUrl}?stripe=error&reason=retrieve_failed`);
  }
}
