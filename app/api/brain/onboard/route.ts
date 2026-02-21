import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

const BRAIN_URL = process.env.BOOTS_BRAIN_URL ?? 'https://boots-brain.fly.dev';
const BRAIN_API_SECRET = process.env.BRAIN_API_SECRET;

/** Hostnames/patterns that must never be scraped (SSRF prevention). */
const BLOCKED_HOSTS = new Set([
  'localhost', '127.0.0.1', '0.0.0.0', '[::1]',
  '169.254.169.254',          // AWS/GCP metadata
  'metadata.google.internal', // GCP metadata
]);

function isBlockedUrl(raw: string): string | null {
  let parsed: URL;
  try {
    // Normalise bare domains → https://
    parsed = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
  } catch {
    return 'Invalid URL format';
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return 'Only http/https URLs are allowed';
  }

  const hostname = parsed.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(hostname)) return 'Internal URLs are not allowed';
  if (hostname.endsWith('.internal') || hostname.endsWith('.local')) {
    return 'Internal URLs are not allowed';
  }

  // Block RFC-1918 private IP ranges
  if (/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(hostname)) {
    return 'Private IP addresses are not allowed';
  }

  return null; // URL is OK
}

export async function POST(request: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  // Rate limit — each call triggers a web scrape + AI extraction
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'brain-onboard', RATE_LIMITS.aiGeneration);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  let body: Record<string, unknown> | null = null;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const url = body?.url;
  if (!url || typeof url !== 'string') {
    return NextResponse.json({ error: 'url is required' }, { status: 400 });
  }

  // SSRF protection — block internal/private URLs
  const blocked = isBlockedUrl(url.trim());
  if (blocked) {
    return NextResponse.json({ error: blocked }, { status: 400 });
  }

  // Forward to boots-brain with shared secret
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (BRAIN_API_SECRET) {
    headers['X-Brain-Secret'] = BRAIN_API_SECRET;
  }

  let res: Response;
  try {
    res = await fetch(`${BRAIN_URL}/onboard_company`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ org_id: ctx.orgId, url: url.trim() }),
    });
  } catch (err) {
    console.error('[brain/onboard] Network error calling boots-brain:', err);
    return NextResponse.json(
      { error: 'Brain service is not reachable. It may be starting up — please retry in 30 seconds.' },
      { status: 502 },
    );
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    console.error(`[brain/onboard] boots-brain returned ${res.status}: ${text}`);
    return NextResponse.json(
      { error: `Brain service error (${res.status}). Please try again.` },
      { status: 502 },
    );
  }

  return NextResponse.json(await res.json());
}
