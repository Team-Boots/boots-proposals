import { createBrowserClient as createSSRBrowserClient, createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

// Placeholder values ONLY for client-side prerender during build (CI).
// The Supabase SSR library validates that URL and key are non-empty, so we
// supply syntactically-valid placeholders for createBrowserClient during SSG.
// No real requests are made during prerender — components call Supabase inside useEffect.
// Server-side code MUST NEVER use these — it must fail loudly if env vars are missing.
const PLACEHOLDER_URL = 'https://placeholder.supabase.co';
const PLACEHOLDER_KEY = 'placeholder';

// For browser client only — falls back to placeholder during build prerender
function getBrowserSupabaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return PLACEHOLDER_URL;
  return url.trim();
}

function getBrowserSupabaseAnonKey(): string {
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!key) return PLACEHOLDER_KEY;
  return key.trim();
}

// For server-side code — NEVER falls back to placeholders
function requireSupabaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!url) {
    throw new Error(
      '[supabase] NEXT_PUBLIC_SUPABASE_URL is not set. ' +
      'Check Vercel environment variables. This is required for all server-side operations.',
    );
  }
  return url;
}

function requireSupabaseAnonKey(): string {
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!key) {
    throw new Error(
      '[supabase] NEXT_PUBLIC_SUPABASE_ANON_KEY is not set. ' +
      'Check Vercel environment variables. This is required for all server-side operations.',
    );
  }
  return key;
}

// Browser client singleton (for client components)
// Uses @supabase/ssr's createBrowserClient so sessions are stored in BOTH
// localStorage AND cookies — critical because middleware checks for cookies.
// Using plain createClient from @supabase/supabase-js only writes to localStorage,
// which means middleware never sees the session and bounces the user to /login.
let _browserClient: ReturnType<typeof createSSRBrowserClient<Database>> | null = null;

export function createBrowserClient() {
  if (typeof window === 'undefined') {
    // Server context (generateMetadata, etc.) — uses browser getters which allow placeholder during build
    return createSSRBrowserClient<Database>(getBrowserSupabaseUrl(), getBrowserSupabaseAnonKey());
  }
  if (!_browserClient) {
    _browserClient = createSSRBrowserClient<Database>(getBrowserSupabaseUrl(), getBrowserSupabaseAnonKey());
  }
  return _browserClient;
}

// Server client (for API routes and server components)
// This client respects the user's session and RLS policies
// cookies() is imported dynamically so this module stays safe to import in client components
// FAILS LOUDLY if env vars are missing — no silent placeholder fallback
export async function createSupabaseServer() {
  const url = requireSupabaseUrl();
  const anonKey = requireSupabaseAnonKey();
  const { cookies } = await import('next/headers');
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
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
// FAILS LOUDLY if env vars are missing
export function supabaseAdmin() {
  const url = requireSupabaseUrl();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error(
      '[supabase] SUPABASE_SERVICE_ROLE_KEY is not set. ' +
      'This is required for admin operations (webhooks, cron, migrations).',
    );
  }
  return createClient(url, serviceRoleKey);
}
