import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServer } from '@/lib/supabase';

// POST /api/auth/signup — Create account + org
export async function POST(request: NextRequest) {
  const { email, password, fullName, orgName } = await request.json();
  const supabase = await createSupabaseServer();

  // Sign up user
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, org_name: orgName },
    },
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Profile + org creation happens in database trigger (see Section 4)
  return NextResponse.json({
    success: true,
    user: { id: data.user?.id, email: data.user?.email },
  });
}
