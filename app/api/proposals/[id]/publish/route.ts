import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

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
  const { id } = await params;
  const db = supabaseAdmin();

  // Get the proposal first
  const { data: proposal, error: fetchError } = await db
    .from('proposals')
    .select('project_name, date, slug')
    .eq('id', id)
    .single();

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 404 });
  }

  // Generate slug if none exists
  let slug = proposal.slug;
  if (!slug) {
    slug = generateSlug(proposal.project_name, proposal.date);

    // Check for uniqueness, append counter if needed
    const { data: existing } = await db
      .from('proposals')
      .select('slug')
      .eq('slug', slug);

    if (existing && existing.length > 0) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }
  }

  const { data, error } = await db
    .from('proposals')
    .update({ status: 'published', slug })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
