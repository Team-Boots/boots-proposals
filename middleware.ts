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
  '/dashboard/blog', // blog route (under dashboard group)
  '/docs',      // public docs pages
  '/dashboard/docs', // docs route (under dashboard group)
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

function hasSessionCookie(request: NextRequest): boolean {
  // Supabase auth cookies follow the pattern: sb-<project-ref>-auth-token
  // Large tokens get chunked as: sb-<ref>-auth-token.0, sb-<ref>-auth-token.1, etc.
  return request.cookies.getAll().some(
    (c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'),
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow public prefixes
  if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  const isPublic = PUBLIC_PATHS.has(pathname);
  const hasSession = hasSessionCookie(request);

  // Redirect logged-in users away from auth/marketing pages
  // Exception: /login?verified=true — user just confirmed email, must sign in manually
  // to establish a proper client-side session (server-set session from callback is incomplete)
  if (hasSession && AUTH_REDIRECT_PATHS.has(pathname)) {
    const verified = request.nextUrl.searchParams.get('verified');
    const googleReturning = request.nextUrl.searchParams.get('google');
    if (pathname === '/login' && (verified === 'true' || googleReturning === 'returning')) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // Public routes pass through
  if (isPublic) {
    return NextResponse.next();
  }

  // Protected routes: require session
  if (!hasSession) {
    // API routes get 401
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // Pages get redirected to login
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Onboarding gate: authenticated users without onboarding complete get redirected
  const onboardingComplete = request.cookies.get('x-onboarding-complete')?.value === 'true';
  if (!onboardingComplete) {
    const isExempt = ONBOARDING_EXEMPT_PATHS.has(pathname)
      || ONBOARDING_EXEMPT_PREFIXES.some((prefix) => pathname.startsWith(prefix));
    if (!isExempt) {
      // API routes pass through (page-level checks handle DB fallback)
      if (pathname.startsWith('/api/')) {
        return NextResponse.next();
      }
      return NextResponse.redirect(new URL('/onboarding', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Match all paths except static files
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
