import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';

// GET /api/clients/[id]/activity — Get all proposals + contracts for a client
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  // Fetch proposals and contracts in parallel
  const [proposalsRes, contractsRes] = await Promise.all([
    supabase
      .from('proposals')
      .select('id, project_name, status, slug, updated_at')
      .eq('client_id', id)
      .eq('org_id', ctx.orgId)
      .order('updated_at', { ascending: false }),
    supabase
      .from('contracts')
      .select('id, title, status, slug, updated_at')
      .eq('client_id', id)
      .eq('org_id', ctx.orgId)
      .order('updated_at', { ascending: false }),
  ]);

  const proposals = (proposalsRes.data || []).map((p) => ({
    id: p.id,
    type: 'proposal' as const,
    name: p.project_name,
    status: p.status,
    slug: p.slug,
    date: new Date(p.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
  }));

  const contracts = (contractsRes.data || []).map((c) => ({
    id: c.id,
    type: 'contract' as const,
    name: c.title,
    status: c.status,
    slug: c.slug,
    date: new Date(c.updated_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
  }));

  // Merge and sort by date (newest first)
  const activity = [...proposals, ...contracts].sort((a, b) => {
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });

  return NextResponse.json(activity);
}
