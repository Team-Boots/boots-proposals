import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { safeError } from '@/lib/api-error';
import { getBrainReadiness } from '@/lib/brain-readiness';

export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();

  try {
    const readiness = await getBrainReadiness(supabase, ctx.orgId);
    return NextResponse.json(readiness, {
      headers: {
        // private: org-scoped; a shared CDN must NOT cache and serve to other orgs
        'Cache-Control': 'private, max-age=60',
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: safeError(error, 'Could not load Brain readiness') },
      { status: 500 },
    );
  }
}
