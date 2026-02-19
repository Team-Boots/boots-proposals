import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';
import { requireSession } from '@/lib/auth-helpers';
import { BRAND } from '@/config/brand';

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const { client_name, requirements_context, project_name, client_id } = body;

  if (!client_name?.trim()) {
    return NextResponse.json({ error: 'client_name is required' }, { status: 400 });
  }

  const supabase = await createSupabaseServer();

  const { data, error } = await supabase
    .from('proposals')
    .insert({
      org_id: ctx.orgId,
      project_name: project_name || `${client_name} Proposal`,
      client_name,
      client_id: client_id || null,
      requirements_context: requirements_context || null,
      subtitle: '',
      prepared_for: client_name,
      cover_footer_text: BRAND.proposal.coverFooter,
      date: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      version: '1.0',
      // brain_status = 'queued' — Python brain polls for this
      brain_status: 'queued',
      // Stub JSON fields required by schema (brain overwrites all of these)
      executive_summary: { overview_paragraphs: [], cards: [] },
      problem_section: { title: 'Why This Matters', paragraphs: [] },
      features: { intro: '', items: [] },
      architecture: { intro: '', rows: [], note: '' },
      tech_stack: [],
      timeline: [],
      pricing: { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
      about_section: { paragraphs: [], stats: [] },
      next_steps: { steps: [], footer: '' },
    })
    .select('id, brain_status')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { proposal_id: data.id, brain_status: data.brain_status },
    { status: 201 }
  );
}
