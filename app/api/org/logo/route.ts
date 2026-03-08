import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { getTierLimits } from '@/lib/tier-limits';
import { safeError } from '@/lib/api-error';

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg'];
const MAX_SIZE = 2 * 1024 * 1024; // 2MB

export async function POST(request: NextRequest) {
  const ctx = await requireRole('owner', 'admin');
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();

  // Check plan allows custom branding
  const { data: org } = await supabase
    .from('organizations')
    .select('plan, branding')
    .eq('id', ctx.orgId)
    .single();

  const plan = org?.plan || 'free';
  const limits = getTierLimits(plan);
  if (!limits.custom_branding) {
    return NextResponse.json(
      { error: 'Custom branding requires Starter plan or above' },
      { status: 403 }
    );
  }

  const formData = await request.formData();
  const file = formData.get('file') as File | null;

  if (!file) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 });
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json({ error: 'Only PNG and JPG files are allowed' }, { status: 400 });
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: 'File must be under 2MB' }, { status: 400 });
  }

  // Upload to Supabase Storage
  const ext = file.name.split('.').pop() || 'png';
  const filename = `${ctx.orgId}/${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('logos')
    .upload(filename, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: safeError(uploadError) }, { status: 500 });
  }

  const { data: urlData } = supabase.storage.from('logos').getPublicUrl(filename);
  const logoUrl = urlData.publicUrl;

  // Update org branding with logo URL
  const currentBranding = (org?.branding as Record<string, unknown>) || {};
  const updatedBranding = { ...currentBranding, logoUrl };

  const { error: updateError } = await supabase
    .from('organizations')
    .update({ branding: updatedBranding })
    .eq('id', ctx.orgId);

  if (updateError) {
    return NextResponse.json({ error: safeError(updateError) }, { status: 500 });
  }

  return NextResponse.json({ logoUrl });
}

export async function DELETE() {
  const ctx = await requireRole('owner', 'admin');
  if (ctx instanceof Response) return ctx;

  const supabase = await createSupabaseServer();

  const { data: org } = await supabase
    .from('organizations')
    .select('branding')
    .eq('id', ctx.orgId)
    .single();

  const currentBranding = (org?.branding as Record<string, unknown>) || {};

  // Remove logoUrl from branding
  const { logoUrl: _removed, ...rest } = currentBranding;
  void _removed;

  const { error } = await supabase
    .from('organizations')
    .update({ branding: rest })
    .eq('id', ctx.orgId);

  if (error) {
    return NextResponse.json({ error: safeError(error) }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
