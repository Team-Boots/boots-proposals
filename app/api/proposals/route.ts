import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { BRAND } from '@/config/brand';

// GET /api/proposals - List all proposals
export async function GET() {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from('proposals')
    .select('id, slug, status, project_name, client_name, subtitle, date, created_at, updated_at')
    .order('updated_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST /api/proposals - Create a new proposal
export async function POST(request: NextRequest) {
  const body = await request.json();
  const db = supabaseAdmin();

  const { data, error } = await db
    .from('proposals')
    .insert({
      project_name: body.project_name || 'Untitled Proposal',
      client_name: body.client_name || '',
      subtitle: body.subtitle || '',
      prepared_for: body.prepared_for || '',
      cover_footer_text: body.cover_footer_text || BRAND.proposal.coverFooter,
      date: body.date || new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      version: body.version || '1.0',
      executive_summary: body.executive_summary || { overview_paragraphs: [], cards: [] },
      problem_section: body.problem_section || { title: 'Why This Matters', paragraphs: [] },
      features: body.features || { intro: '', items: [] },
      architecture: body.architecture || { intro: '', rows: [], note: '' },
      tech_stack: body.tech_stack || [],
      timeline: body.timeline || [],
      pricing: body.pricing || { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
      about_section: body.about_section || { paragraphs: [], stats: [] },
      next_steps: body.next_steps || { steps: [], footer: '' },
      comparison: body.comparison || null,
      client_id: body.client_id || null,
      images: body.images || {},
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}
