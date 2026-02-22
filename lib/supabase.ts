import { createBrowserClient as createSSRBrowserClient, createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!.trim();
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim();

// Browser client singleton (for client components)
// Uses @supabase/ssr's createBrowserClient so sessions are stored in BOTH
// localStorage AND cookies — critical because middleware checks for cookies.
// Using plain createClient from @supabase/supabase-js only writes to localStorage,
// which means middleware never sees the session and bounces the user to /login.
let _browserClient: ReturnType<typeof createSSRBrowserClient<Database>> | null = null;

export function createBrowserClient() {
  if (typeof window === 'undefined') {
    // Server context (generateMetadata, etc.) — always return fresh client
    return createSSRBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
  }
  if (!_browserClient) {
    _browserClient = createSSRBrowserClient<Database>(supabaseUrl, supabaseAnonKey);
  }
  return _browserClient;
}

// Server client (for API routes and server components)
// This client respects the user's session and RLS policies
// cookies() is imported dynamically so this module stays safe to import in client components
export async function createSupabaseServer() {
  const { cookies } = await import('next/headers');
  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookieStore.set(name, value, options);
        });
      },
    },
  });
}

// Admin client (for migrations, webhooks, cron jobs ONLY — never in user-facing routes)
export function supabaseAdmin() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceRoleKey);
}
