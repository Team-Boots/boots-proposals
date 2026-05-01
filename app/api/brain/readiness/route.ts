import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { safeError } from '@/lib/api-error';

const BRAIN_CONTENT_TYPES = [
  'service',
  'pricing',
  'voice',
  'case_study',
  'proposal_pattern',
  'company_profile',
] as const;

type BrainContentType = (typeof BRAIN_CONTENT_TYPES)[number];

type Breakdown = Record<BrainContentType, boolean>;

function emptyBreakdown(): Breakdown {
  return {
    service: false,
    pricing: false,
    voice: false,
    case_study: false,
    proposal_pattern: false,
    company_profile: false,
  };
}

export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('org_brain')
    .select('content_type')
    .eq('org_id', ctx.orgId);

  if (error) {
    return NextResponse.json(
      { error: safeError(error, 'Could not load Brain readiness') },
      { status: 500 },
    );
  }

  const breakdown = emptyBreakdown();
  for (const row of data ?? []) {
    const t = row.content_type as BrainContentType;
    if (t in breakdown) breakdown[t] = true;
  }

  const typesPresent = Object.values(breakdown).filter(Boolean).length;
  const pct = Math.round((typesPresent / BRAIN_CONTENT_TYPES.length) * 100);

  return NextResponse.json(
    { pct, breakdown },
    {
      headers: {
        // private: org-scoped; a shared CDN must NOT cache and serve to other orgs
        'Cache-Control': 'private, max-age=60',
      },
    },
  );
}
