import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

// Routes that never require authentication
const PUBLIC_PATHS = new Set([
  '/',
  '/pricing',
  '/signup',
  '/verify-email',
  '/login',
  '/forgot-password',
  '/reset-password',
  '/privacy',
  '/terms',
]);

// Prefix patterns that never require authentication
const PUBLIC_PREFIXES = [
  '/p/',        // public proposal share links
  '/c/',        // public contract share links
  '/r/',        // public report share links
  '/blog',      // public blog pages
  '/docs',      // public docs pages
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
// server-side. Returns the authenticated user or null. Also handles token refresh
// by forwarding Set-Cookie headers from Supabase back to the browser.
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

  return user;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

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
  const response = NextResponse.next();
  const user = await getValidatedUser(request, response);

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

  // Onboarding gate: authenticated users without onboarding complete get redirected
  const onboardingComplete = request.cookies.get('x-onboarding-complete')?.value === 'true';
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
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|webm)$).*)',
  ],
};
