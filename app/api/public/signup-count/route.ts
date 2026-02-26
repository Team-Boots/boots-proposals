import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

const DEFAULT_LAUNCH_LIMIT = 50;

export async function GET() {
  const admin = supabaseAdmin();

  // Fetch launch limit from system_settings (dynamic, not hard-coded)
  const { data: settingsData, error: settingsError } = await admin
    .from('system_settings')
    .select('value')
    .eq('key', 'launch_limit')
    .single();

  const launchLimit =
    !settingsError && settingsData?.value?.limit
      ? Number(settingsData.value.limit)
      : DEFAULT_LAUNCH_LIMIT;

  // Count only real orgs (exclude test orgs)
  const { count, error } = await admin
    .from('organizations')
    .select('*', { count: 'exact', head: true })
    .eq('is_test', false);

  if (error) {
    return NextResponse.json({ error: 'Failed to fetch count' }, { status: 500 });
  }

  const signupCount = count ?? 0;
  const remaining = Math.max(0, launchLimit - signupCount);

  return NextResponse.json(
    { count: signupCount, limit: launchLimit, remaining, soldOut: remaining === 0 },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30',
      },
    },
  );
}
