import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'report';
}

// POST /api/reports/[id]/publish
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data: report, error: fetchError } = await supabase
    .from('reports')
    .select('title, slug')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (fetchError) return NextResponse.json({ error: safeError(fetchError, 'Not found') }, { status: 404 });

  let slug = report.slug;
  if (!slug) {
    slug = generateSlug(report.title);
    const { data: existing } = await supabase.from('reports').select('slug').eq('slug', slug);
    if (existing && existing.length > 0) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }
  }

  const { data, error } = await supabase
    .from('reports')
    .update({ status: 'published', slug })
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .select()
    .single();

  if (error) return NextResponse.json({ error: safeError(error) }, { status: 500 });
  return NextResponse.json(data);
}
