import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

function generateSlug(title: string, clientName: string): string {
  const base = `${title}-${clientName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return base || 'contract';
}

// POST /api/contracts/[id]/publish
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data: contract, error: fetchError } = await supabase
    .from('contracts')
    .select('title, client_name, slug')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (fetchError) {
    return NextResponse.json({ error: safeError(fetchError, 'Not found') }, { status: 404 });
  }

  let slug = contract.slug;
  if (!slug) {
    slug = generateSlug(contract.title, contract.client_name);

    const { data: existing } = await supabase
      .from('contracts')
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

  const updatePayload: Record<string, unknown> = { status: 'sent', slug };
  if (org?.branding) {
    updatePayload.published_branding = org.branding;
  }

  const { data, error } = await supabase
    .from('contracts')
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
