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
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/track') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon')
  ) {
    return NextResponse.next();
  }

  // Protected routes - check JWT cookie
  const token = request.cookies.get('boots-proposals-auth')?.value;

  if (!token) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Basic JWT structure check (full verification happens server-side)
  try {
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error('Invalid token');
    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
    if (payload.exp && payload.exp * 1000 < Date.now()) throw new Error('Expired');
  } catch {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const response = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.delete('boots-proposals-auth');
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/new', '/edit/:path*', '/preview/:path*', '/api/proposals/:path*', '/api/parse-readme', '/api/generate-proposal', '/api/extract-text', '/clients', '/clients/:path*', '/api/clients/:path*', '/services', '/api/services/:path*', '/contracts', '/contracts/:path*', '/api/contracts/:path*', '/contract-preview/:path*', '/reports', '/reports/:path*', '/api/reports/:path*', '/report-preview/:path*', '/api/templates/:path*', '/api/views'],
};
