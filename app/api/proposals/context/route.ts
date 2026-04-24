import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { checkRateLimitAsync, RATE_LIMITS } from '@/lib/rate-limit';

const ContextSchema = z.object({
  proposalId: z.string().uuid(),
  answers: z.object({
    projectName: z.string().optional(),
    problemStatement: z.string().optional(),
    deliverables: z.string().optional(),
    timeline: z.string().optional(),
    investmentRange: z.string().optional(),
    technologies: z.string().optional(),
  }),
});

export async function GET(request: NextRequest) {
  try {
    const ctx = await requireSession();
    if (ctx instanceof Response) return ctx;

    const proposalId = new URL(request.url).searchParams.get('proposalId');
    if (!proposalId) {
      return NextResponse.json({ success: false, error: 'proposalId required.' }, { status: 400 });
    }

    const supabase = await createSupabaseServer();
    const { data, error } = await supabase
      .from('proposal_context')
      .select('id, answers')
      .eq('proposal_id', proposalId)
      .eq('org_id', ctx.orgId)
      .maybeSingle();

    if (error) {
      console.error('[proposals/context] fetch failed:', error.message);
      return NextResponse.json(
        { success: false, error: 'Something went wrong.' },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true, context: data });
  } catch (err) {
    console.error('[proposals/context] unexpected error:', err);
    return NextResponse.json(
      { success: false, error: 'Something went wrong.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireSession();
    if (ctx instanceof Response) return ctx;

    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
    const rl = await checkRateLimitAsync(ip, 'proposals-context', RATE_LIMITS.standard);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Please try again shortly.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
      );
    }

    const body = ContextSchema.safeParse(await request.json());
    if (!body.success) {
      return NextResponse.json({ success: false, error: 'Invalid request.' }, { status: 400 });
    }

    const supabase = await createSupabaseServer();

    // Verify the proposal belongs to this org before writing context
    const { data: proposal, error: proposalError } = await supabase
      .from('proposals')
      .select('id')
      .eq('id', body.data.proposalId)
      .eq('org_id', ctx.orgId)
      .single();

    if (proposalError || !proposal) {
      return NextResponse.json({ success: false, error: 'Proposal not found.' }, { status: 404 });
    }

    const { data, error } = await supabase
      .from('proposal_context')
      .upsert(
        {
          proposal_id: body.data.proposalId,
          org_id: ctx.orgId,
          answers: body.data.answers,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'proposal_id' },
      )
      .select('id')
      .single();

    if (error) {
      console.error('[proposals/context] upsert failed:', error.message);
      return NextResponse.json(
        { success: false, error: 'Something went wrong. Please try again.' },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true, contextId: data.id });
  } catch (err) {
    console.error('[proposals/context] unexpected error:', err);
    return NextResponse.json(
      { success: false, error: 'Something went wrong. Please try again.' },
      { status: 500 },
    );
  }
}
