import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

// GET /api/views?type=proposal&id=xxx — Get view stats for a document
export async function GET(request: NextRequest) {
  const db = supabaseAdmin();
  const type = request.nextUrl.searchParams.get('type');
  const id = request.nextUrl.searchParams.get('id');

  let query = db
    .from('page_views')
    .select('id, document_type, document_id, slug, viewer_ip, viewed_at')
    .order('viewed_at', { ascending: false });

  if (type) query = query.eq('document_type', type);
  if (id) query = query.eq('document_id', id);

  const { data, error } = await query.limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Compute summary
  const total = data?.length || 0;
  const uniqueIps = new Set(data?.map((v) => v.viewer_ip)).size;
  const lastViewed = data?.[0]?.viewed_at || null;

  return NextResponse.json({ total, unique_viewers: uniqueIps, last_viewed: lastViewed, views: data });
}
