import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { safeError } from '@/lib/api-error';

// GET /api/analytics — Aggregated analytics for the org
export async function GET(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();

  const period = request.nextUrl.searchParams.get('period') || '30d';
  const documentType = request.nextUrl.searchParams.get('document_type');

  // Calculate date range
  const days = period === '7d' ? 7 : period === '90d' ? 90 : 30;
  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceStr = since.toISOString();

  // Build base query
  let query = supabase
    .from('page_views')
    .select('id, document_type, document_id, slug, viewer_ip, device_type, duration_seconds, sections_viewed, viewed_at')
    .eq('org_id', ctx.orgId)
    .gte('viewed_at', sinceStr)
    .order('viewed_at', { ascending: false });

  if (documentType) {
    query = query.eq('document_type', documentType);
  }

  const { data: views, error } = await query;

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  const allViews = views || [];

  // Aggregate metrics
  const totalViews = allViews.length;
  const uniqueViewers = new Set(allViews.map((v) => v.viewer_ip)).size;
  const avgDuration = totalViews > 0
    ? Math.round(allViews.reduce((sum, v) => sum + (v.duration_seconds || 0), 0) / totalViews)
    : 0;

  // Views by day
  const viewsByDay: Record<string, number> = {};
  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split('T')[0];
    viewsByDay[key] = 0;
  }
  allViews.forEach((v) => {
    const day = new Date(v.viewed_at).toISOString().split('T')[0];
    if (viewsByDay[day] !== undefined) viewsByDay[day]++;
  });

  const viewsByDayArray = Object.entries(viewsByDay)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  // Top documents
  const docCounts: Record<string, { slug: string; type: string; views: number; avgDuration: number; totalDuration: number }> = {};
  allViews.forEach((v) => {
    const key = `${v.document_type}:${v.slug}`;
    if (!docCounts[key]) {
      docCounts[key] = { slug: v.slug, type: v.document_type, views: 0, avgDuration: 0, totalDuration: 0 };
    }
    docCounts[key].views++;
    docCounts[key].totalDuration += v.duration_seconds || 0;
  });
  const topDocuments = Object.values(docCounts)
    .map((d) => ({ ...d, avgDuration: d.views > 0 ? Math.round(d.totalDuration / d.views) : 0 }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);

  // Recent views (last 50)
  const recentViews = allViews.slice(0, 50).map((v) => ({
    id: v.id,
    document_type: v.document_type,
    slug: v.slug,
    viewer_ip: v.viewer_ip ? maskIp(v.viewer_ip) : 'unknown',
    device_type: v.device_type || 'unknown',
    duration_seconds: v.duration_seconds || 0,
    sections_viewed: v.sections_viewed || [],
    viewed_at: v.viewed_at,
  }));

  return NextResponse.json({
    total_views: totalViews,
    unique_viewers: uniqueViewers,
    avg_duration: avgDuration,
    views_by_day: viewsByDayArray,
    top_documents: topDocuments,
    recent_views: recentViews,
    period,
  });
}

function maskIp(ip: string): string {
  if (ip === 'unknown') return ip;
  const parts = ip.split('.');
  if (parts.length === 4) {
    return `${parts[0]}.${parts[1]}.***.*`;
  }
  return ip.slice(0, 8) + '***';
}
