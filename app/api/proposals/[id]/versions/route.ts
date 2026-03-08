import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

// GET /api/proposals/[id]/versions - List version history
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const url = new URL(request.url);
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '20', 10), 50);
  const offset = parseInt(url.searchParams.get('offset') || '0', 10);

  const { data, error, count } = await supabase
    .from('proposal_versions')
    .select('id, version_number, save_type, created_at', { count: 'exact' })
    .eq('proposal_id', id)
    .eq('org_id', ctx.orgId)
    .order('version_number', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json({ versions: data, total: count });
}

// POST /api/proposals/[id]/versions - Create a version snapshot
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const body = await request.json();
  const supabase = await createSupabaseServer();

  const saveType = body.save_type || 'manual';
  if (!['auto', 'manual', 'publish'].includes(saveType)) {
    return NextResponse.json({ error: 'Invalid save_type' }, { status: 400 });
  }

  // Fetch current proposal data to snapshot
  const { data: proposal, error: fetchError } = await supabase
    .from('proposals')
    .select('*')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (fetchError || !proposal) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  // Get next version number
  const { data: maxVersion } = await supabase
    .from('proposal_versions')
    .select('version_number')
    .eq('proposal_id', id)
    .order('version_number', { ascending: false })
    .limit(1)
    .single();

  const nextVersion = (maxVersion?.version_number ?? 0) + 1;

  // Strip metadata fields, keep only proposal content
  const { id: _id, org_id: _oid, created_at: _ca, updated_at: _ua, auto_saved_at: _as, slug: _slug, ...proposalData } = proposal;

  const { data: version, error: insertError } = await supabase
    .from('proposal_versions')
    .insert({
      proposal_id: id,
      org_id: ctx.orgId,
      version_number: nextVersion,
      data: proposalData,
      saved_by: ctx.userId,
      save_type: saveType,
    })
    .select('id, version_number, save_type, created_at')
    .single();

  if (insertError) {
    return NextResponse.json({ error: safeError(insertError) }, { status: 500 });
  }

  // Update auto_saved_at if this is an auto-save
  if (saveType === 'auto') {
    await supabase
      .from('proposals')
      .update({ auto_saved_at: new Date().toISOString() })
      .eq('id', id)
      .eq('org_id', ctx.orgId);
  }

  return NextResponse.json(version, { status: 201 });
}
