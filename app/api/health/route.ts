import { NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';

export async function GET() {
  const timestamp = new Date().toISOString();
  const version = process.env.npm_package_version || '0.1.0';

  try {
    const supabase = await createSupabaseServer();
    const { error } = await supabase.from('proposals').select('id', { count: 'exact', head: true });

    if (error) {
      return NextResponse.json(
        { status: 'unhealthy', timestamp, version, error: 'Database check failed' },
        { status: 503 }
      );
    }

    return NextResponse.json({ status: 'healthy', timestamp, version });
  } catch {
    return NextResponse.json(
      { status: 'unhealthy', timestamp, version, error: 'Supabase connectivity check failed' },
      { status: 503 }
    );
  }
}
