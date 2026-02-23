import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

const LAUNCH_LIMIT = 15;

export async function GET() {
  const admin = supabaseAdmin();

  const { count, error } = await admin
    .from('organizations')
    .select('*', { count: 'exact', head: true });

  if (error) {
    return NextResponse.json({ error: 'Failed to fetch count' }, { status: 500 });
  }

  const signupCount = count ?? 0;
  const remaining = Math.max(0, LAUNCH_LIMIT - signupCount);

  return NextResponse.json(
    { count: signupCount, limit: LAUNCH_LIMIT, remaining, soldOut: remaining === 0 },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30',
      },
    },
  );
}
