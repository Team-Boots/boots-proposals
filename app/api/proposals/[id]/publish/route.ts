import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

function generateSlug(projectName: string, date: string): string {
  const nameSlug = projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const dateSlug = date
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return `${nameSlug}-${dateSlug}`;
}

// POST /api/proposals/[id]/publish
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  // Get the proposal first
  const { data: proposal, error: fetchError } = await supabase
    .from('proposals')
    .select('project_name, date, slug')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (fetchError) {
    return NextResponse.json({ error: safeError(fetchError, 'Not found') }, { status: 404 });
  }

  // Generate slug if none exists
  let slug = proposal.slug;
  if (!slug) {
    slug = generateSlug(proposal.project_name, proposal.date);

    // Check for uniqueness, append counter if needed
    const { data: existing } = await supabase
      .from('proposals')
      .select('slug')
      .eq('slug', slug);

    if (existing && existing.length > 0) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }
  }

  // Snapshot org branding at publish time
  const { data: org } = await supabase
    .from('organizations')
    .select('branding')
    .eq('id', ctx.orgId)
    .single();

  const updatePayload: Record<string, unknown> = { status: 'published', slug };
  if (org?.branding) {
    updatePayload.published_branding = org.branding;
  }

  const { data, error } = await supabase
    .from('proposals')
    .update(updatePayload)
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json(data);
}
