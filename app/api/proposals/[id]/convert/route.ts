import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { BRAND } from '@/config/brand';
import { safeError } from '@/lib/api-error';
import { parseIsoDate, parseCurrency } from '@/lib/typed-field-helpers';

// POST /api/proposals/[id]/convert — Create a contract from a proposal
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  // Fetch the full proposal
  const { data: proposal, error: fetchError } = await supabase
    .from('proposals')
    .select('*')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (fetchError || !proposal) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  // Build scope description from proposal features
  const featureIntro = proposal.features?.intro || '';
  const _featureList = (proposal.features?.items || [])
    .map((f: { title: string; text: string }) => f.title)
    .filter(Boolean);

  // Build deliverables from feature items
  const deliverables = (proposal.features?.items || [])
    .map((f: { title: string; text: string }) => `${f.title} — ${f.text}`)
    .filter(Boolean);

  // Calculate total timeline days from phases
  const timelineSummary = (proposal.timeline || [])
    .map((p: { phase: string; title: string; duration: string }) => `${p.phase}: ${p.title} (${p.duration})`)
    .join('; ');

  // Extract total from pricing
  const totalValue = proposal.pricing?.total_amount || '';
  const effectiveDateText = new Date().toISOString().split('T')[0];

  // Create the contract
  const { data: contract, error: createError } = await supabase
    .from('contracts')
    .insert({
      org_id: ctx.orgId,
      proposal_id: proposal.id,
      client_id: proposal.client_id || null,
      title: `${proposal.project_name} — Services Agreement`,
      project_name: proposal.project_name,
      client_name: proposal.client_name || proposal.prepared_for || '',
      provider_name: BRAND.contract.providerName,
      effective_date: effectiveDateText,
      effective_on: parseIsoDate(effectiveDateText),
      scope_description: featureIntro,
      scope_deliverables: deliverables,
      payment_deposit: '50%',
      payment_prototype: '25%',
      payment_final: '25%',
      payment_methods: BRAND.contract.paymentMethods,
      late_fee_terms: BRAND.contract.lateFeeTerms,
      ip_option: 'A',
      ip_details: '',
      revision_rounds: BRAND.contract.revisionRounds,
      revision_rate: BRAND.contract.revisionRate,
      timeline_days: timelineSummary,
      prototype_review_days: BRAND.contract.prototypeReviewDays,
      maintenance_tier: 'none',
      maintenance_rate: '',
      confidentiality_years: BRAND.contract.confidentialityYears,
      termination_notice_days: BRAND.contract.terminationNoticeDays,
      governing_state: BRAND.contract.governingState,
      total_value: totalValue,
      total_value_amount: parseCurrency(totalValue),
      notes: `Auto-generated from proposal: ${proposal.project_name}`,
      signed_date: null,
      signed_on: null,
    })
    .select('id')
    .single();

  if (createError) {
    return NextResponse.json({ error: safeError(createError) }, { status: 500 });
  }

  return NextResponse.json({ contract_id: contract.id }, { status: 201 });
}
