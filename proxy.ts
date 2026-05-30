import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimitAsync, RATE_LIMITS } from '@/lib/rate-limit';

// Routes that never require authentication
const PUBLIC_PATHS = new Set([
  '/',
  '/products',
  '/solutions',
  '/trust',
  '/pricing',
  '/signup',
  '/verify-email',
  '/login',
  '/forgot-password',
  '/reset-password',
  '/privacy',
  '/terms',
  '/sitemap.xml',
  '/robots.txt',
]);

// Prefix patterns that never require authentication
const PUBLIC_PREFIXES = [
  '/p/',        // public proposal share links
  '/c/',        // public contract share links
  '/r/',        // public report share links
  '/blog',      // public blog pages
  '/docs',      // public docs pages
  '/releases',  // public releases page
  '/auth/',     // auth callbacks
  '/api/auth/', // auth API routes
  '/api/health',
  '/api/track',
  '/api/webhooks/',
  '/api/public/',
  '/_next/',
  '/favicon',
];

// Pages that logged-in users should be redirected away from
const AUTH_REDIRECT_PATHS = new Set(['/', '/login', '/signup']);

// Paths that don't require onboarding completion
const ONBOARDING_EXEMPT_PATHS = new Set([
  '/onboarding',
  '/logout',
  '/settings',
]);

const ONBOARDING_EXEMPT_PREFIXES = [
  '/api/org',
  '/api/chat',
  '/api/settings/',
  '/api/profile',
  '/api/auth/',
  '/api/webhooks/',
  '/api/health',
  '/api/track',
  '/api/public/',
  '/settings/',
];

// Validate the session by calling Supabase's getUser() which verifies the JWT
// server-side. Returns { user, supabase } or null. Also handles token refresh
// by forwarding Set-Cookie headers from Supabase back to the browser.
// The supabase client is returned so callers can reuse it for additional
// queries (e.g. the onboarding gate's DB fallback) without building a second
// cookie-bound client per request.
async function getValidatedUser(request: NextRequest, response: NextResponse) {
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options: CookieOptions }>) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return { user, supabase };
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Inject a UUID per request so portal → brain calls can be correlated in logs
  const requestId = crypto.randomUUID();
  const forwardedHeaders = new Headers(request.headers);
  forwardedHeaders.set('x-request-id', requestId);

  // Rate limit sensitive auth routes (10 req / 60 s per IP).
  // NextRequest.ip was removed in Next 15, so we read the forwarded header
  // the same way the rest of the codebase does (see lib/audit-log.ts).
  if (pathname === '/login' || pathname === '/forgot-password') {
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
      request.headers.get('x-real-ip') ??
      '127.0.0.1';

    const { allowed, remaining, resetAt } = await checkRateLimitAsync(
      ip,
      pathname,
      RATE_LIMITS.auth,
    );

    if (!allowed) {
      return new NextResponse('Too many requests. Please try again in a minute.', {
        status: 429,
        headers: {
          'X-RateLimit-Limit': String(RATE_LIMITS.auth.max),
          'X-RateLimit-Remaining': String(remaining),
          'X-RateLimit-Reset': String(resetAt),
        },
      });
    }
  }

  // Always allow public prefixes (no auth check needed)
  if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  const isPublic = PUBLIC_PATHS.has(pathname);

  // Public routes that aren't in AUTH_REDIRECT_PATHS don't need validation at all
  if (isPublic && !AUTH_REDIRECT_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  // From here, we need to know if the user has a valid session.
  // Create the response first so getValidatedUser can attach refreshed cookies.
  // Pass forwardedHeaders so API routes can read x-request-id from the request.
  const response = NextResponse.next({ request: { headers: forwardedHeaders } });
  response.headers.set('x-request-id', requestId);
  const auth = await getValidatedUser(request, response);
  const user = auth?.user ?? null;
  const supabase = auth?.supabase ?? null;

  // Redirect logged-in users away from auth/marketing pages
  // Exception: /login?verified=true — user just confirmed email, must sign in manually
  // to establish a proper client-side session (server-set session from callback is incomplete)
  if (user && AUTH_REDIRECT_PATHS.has(pathname)) {
    const verified = request.nextUrl.searchParams.get('verified');
    const googleReturning = request.nextUrl.searchParams.get('google');
    if (pathname === '/login' && (verified === 'true' || googleReturning === 'returning')) {
      return response;
    }
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // Public routes pass through (handles /, /login, /signup for unauthenticated users)
  if (isPublic) {
    return response;
  }

  // Protected routes: require valid session (fail-closed)
  if (!user) {
    // API routes get 401
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // Pages get redirected to login with redirectTo so they return after auth
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirectTo', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Onboarding gate: authenticated users without onboarding complete get redirected.
  // Cookie-first for speed; DB fallback makes the gate server-authoritative so it
  // can't be bypassed by deleting/forging the cookie client-side, and so legitimate
  // users on a fresh device (no cookie yet) aren't trapped.
  let onboardingComplete = request.cookies.get('x-onboarding-complete')?.value === 'true';

  if (!onboardingComplete && supabase) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('active_org_id, organizations:active_org_id(completed_onboarding)')
      .eq('id', user.id)
      .maybeSingle();

    // Supabase types embedded relations as object | object[]; normalize.
    const org = Array.isArray(profile?.organizations)
      ? profile?.organizations[0]
      : profile?.organizations;

    if (org?.completed_onboarding === true) {
      onboardingComplete = true;
      // Warm the cookie so subsequent requests skip the DB hit
      response.cookies.set('x-onboarding-complete', 'true', {
        path: '/',
        maxAge: 31536000,
        sameSite: 'lax',
      });
    }
  }

  if (!onboardingComplete) {
    const isExempt = ONBOARDING_EXEMPT_PATHS.has(pathname)
      || ONBOARDING_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix));
    if (!isExempt) {
      // API routes pass through (page-level checks handle DB fallback)
      if (pathname.startsWith('/api/')) {
        return response;
      }
      return NextResponse.redirect(new URL('/onboarding', request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    // Match all paths except static files
    String.raw`/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|webm)$).*)`,
  ],
};
