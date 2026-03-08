import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { safeError } from '@/lib/api-error';

// POST /api/contracts/[id]/duplicate — Clone a contract as a new draft
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const { id } = await params;
  const supabase = await createSupabaseServer();

  const { data: original, error: fetchError } = await supabase
    .from('contracts')
    .select('*')
    .eq('id', id)
    .eq('org_id', ctx.orgId)
    .single();

  if (fetchError || !original) {
    return NextResponse.json({ error: 'Contract not found' }, { status: 404 });
  }

  // Strip DB-only fields, reset status to draft
  const { id: _id, slug: _slug, status: _status, created_at: _ca, updated_at: _ua, signed_date: _sd, org_id: _oid, ...fields } = original;

  const { data, error } = await supabase
    .from('contracts')
    .insert({
      ...fields,
      org_id: ctx.orgId,
      title: `${fields.title} (Copy)`,
      status: 'draft',
      signed_date: null,
    })
    .select('id')
    .single();

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
