import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public routes - no auth required
  if (
    pathname.startsWith('/p/') ||
    pathname.startsWith('/c/') ||
    pathname.startsWith('/r/') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/signup') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/auth/callback') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/track') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname === '/'  // Landing page is public
  ) {
    return NextResponse.next();
  }

  // Check Supabase session cookies
  const hasSession = request.cookies.getAll().some(
    (c) => c.name.startsWith('sb-') && c.name.endsWith('-auth-token')
  );

  if (!hasSession) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/new',
    '/dashboard/:path*',
    '/proposals/:path*',
    '/contracts/:path*',
    '/clients/:path*',
    '/services/:path*',
    '/reports/:path*',
    '/settings/:path*',
    '/api/proposals/:path*',
    '/api/contracts/:path*',
    '/api/clients/:path*',
    '/api/services/:path*',
    '/api/reports/:path*',
    '/api/templates/:path*',
    '/api/views',
    '/api/parse-readme',
    '/api/generate-proposal',
    '/api/generate-contract',
    '/api/extract-text',
  ],
};
