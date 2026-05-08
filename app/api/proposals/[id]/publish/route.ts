import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';
import { deriveDepositCents } from '@/lib/stripe';

function generateSlug(projectName: string, date: string): string {
  const nameSlug = projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const dateSlug = date
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return `${nameSlug}-${dateSlug}`;
}

// PR D: parse the proposal's formatted display amount ("$12,800" / "12800.00")
// into integer cents at publish time. Conservative regex — anything that looks
// like a money string but doesn't match a clean shape returns malformed=true so
// the publisher gets a 400 instead of shipping a buyer-facing P0. Empty/absent
// returns cents=null (allowed; the proposal just has no purchasable total).
function parseAmountToCents(value: unknown): { cents: number | null; malformed: boolean } {
  if (value === null || value === undefined) return { cents: null, malformed: false };
  if (typeof value !== 'string') return { cents: null, malformed: false };
  const trimmed = value.trim();
  if (trimmed === '') return { cents: null, malformed: false };
  if (!/^\$?[0-9,]+(\.[0-9]{1,2})?$/.test(trimmed)) {
    return { cents: null, malformed: true };
  }
  const numeric = parseFloat(trimmed.replace(/[^0-9.]/g, ''));
  if (!isFinite(numeric)) return { cents: null, malformed: true };
  return { cents: Math.round(numeric * 100), malformed: false };
}

// POST /api/proposals/[id]/publish
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data: proposal, error: fetchError } = await supabase
    .from('proposals')
    .select('project_name, date, slug, pricing')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (fetchError) {
    return NextResponse.json({ error: safeError(fetchError, 'Not found') }, { status: 404 });
  }

  let slug = proposal.slug;
  if (!slug) {
    slug = generateSlug(proposal.project_name, proposal.date);

    const { data: existing } = await supabase
      .from('proposals')
      .select('slug')
      .eq('slug', slug);

    if (existing && existing.length > 0) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }
  }

  // Snapshot org branding + deposit policy at publish time so the buyer pays
  // exactly the number they saw, even if the seller later changes their default
  // deposit %. PR D — see docs/architecture/04-deposit-capture-prd.md.
  const { data: org } = await supabase
    .from('organizations')
    .select('branding, deposit_policy_type, deposit_default_percent, deposit_default_fixed_cents')
    .eq('id', ctx.orgId)
    .single();

  const pricing = (proposal.pricing ?? {}) as { total_amount?: unknown };
  const parsed = parseAmountToCents(pricing.total_amount);
  if (parsed.malformed) {
    return NextResponse.json(
      {
        error:
          'Pricing total format is invalid — expected a money string like "$12,800". Fix the proposal pricing before publishing.',
      },
      { status: 400 },
    );
  }

  const totalAmountCents = parsed.cents;
  const depositAmountCents =
    totalAmountCents !== null && org
      ? deriveDepositCents(
          {
            deposit_policy_type: org.deposit_policy_type,
            deposit_default_percent: org.deposit_default_percent,
            deposit_default_fixed_cents: org.deposit_default_fixed_cents,
          },
          totalAmountCents,
        )
      : null;

  const updatePayload: Record<string, unknown> = {
    status: 'published',
    slug,
    total_amount_cents: totalAmountCents,
    deposit_amount_cents: depositAmountCents,
  };
  if (org?.branding) {
    updatePayload.published_branding = org.branding;
  }

  const { data, error } = await supabase
    .from('proposals')
    .update(updatePayload)
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json(data);
}
