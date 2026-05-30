import { NextRequest, NextResponse } from 'next/server';
import { resolve4 } from 'node:dns/promises';
import { requireSession } from '@/lib/auth-helpers';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { log } from '@/lib/logger';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** Hostnames/patterns that must never be scraped (SSRF prevention). */
const BLOCKED_HOSTS = new Set([
  'localhost', '127.0.0.1', '0.0.0.0', '[::1]',
  '169.254.169.254',          // AWS/GCP metadata
  'metadata.google.internal', // GCP metadata
]);

/** IPv6 private/reserved patterns */
const IPV6_PRIVATE_PATTERNS = [
  /^::1$/,                    // loopback
  /^fe80:/i,                  // link-local
  /^f[cd]/i,                  // unique local (fc00::/7)
  /^::ffff:(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/i, // IPv4-mapped
];

/** Detect octal (0177.0.0.1) or hex (0x7f.0.0.1) IP notation */
const SUSPICIOUS_IP = /^(0x|0\d)/;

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

  const rawHostname = parsed.hostname.toLowerCase();
  // Strip brackets from IPv6 addresses for pattern matching
  const hostname = rawHostname.replace(/^\[|\]$/g, '');

  if (BLOCKED_HOSTS.has(hostname)) return 'Internal URLs are not allowed';
  if (hostname.endsWith('.internal') || hostname.endsWith('.local')) {
    return 'Internal URLs are not allowed';
  }

  // Block RFC-1918 private IP ranges
  if (/^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(hostname)) {
    return 'Private IP addresses are not allowed';
  }

  // Block IPv6 private/reserved ranges
  for (const pattern of IPV6_PRIVATE_PATTERNS) {
    if (pattern.test(hostname)) return 'Internal URLs are not allowed';
  }

  // Block IPv6 addresses that contain IPv4-mapped private IPs (hex form e.g. ::ffff:a00:1)
  if (/^::ffff:[0-9a-f]+:[0-9a-f]+$/i.test(hostname)) {
    return 'Internal URLs are not allowed';
  }

  // Block octal/hex IP notation (bypass attempts)
  if (SUSPICIOUS_IP.test(hostname)) return 'Suspicious IP format';

  return null; // URL is OK
}

/** Post-validation: resolve hostname and check the actual IP */
async function dnsResolvesToPrivate(hostname: string): Promise<boolean> {
  try {
    const ips = await resolve4(hostname);
    return ips.some((ip) =>
      /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|127\.|0\.)/.test(ip),
    );
  } catch {
    return false; // DNS failure — let the fetch itself handle it
  }
}

export async function POST(request: NextRequest) {
  const BRAIN_URL = requireEnv('BOOTS_BRAIN_URL');
  const BRAIN_API_SECRET = requireEnv('BRAIN_API_SECRET');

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

  // DNS rebinding check — resolve hostname and verify it's not a private IP
  const parsed = new URL(url.trim().startsWith('http') ? url.trim() : `https://${url.trim()}`);
  if (await dnsResolvesToPrivate(parsed.hostname)) {
    return NextResponse.json({ error: 'DNS resolves to private IP' }, { status: 400 });
  }

  // Forward to boots-brain with shared secret + request correlation
  const requestId = request.headers.get('x-request-id') || 'none';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Brain-Secret': BRAIN_API_SECRET,
    'X-Request-Id': requestId,
  };

  let res: Response;
  try {
    res = await fetch(`${BRAIN_URL}/onboard_company`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ org_id: ctx.orgId, url: url.trim() }),
    });
  } catch (err) {
    log('error', 'Network error calling boots-brain', { scope: 'brain/onboard', request_id: requestId, error: err instanceof Error ? err.message : String(err) });
    return NextResponse.json(
      { error: 'Brain service is not reachable. It may be starting up — please retry in 30 seconds.' },
      { status: 502 },
    );
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    log('error', 'boots-brain returned error', { scope: 'brain/onboard', request_id: requestId, status: res.status, body: text.slice(0, 500) });
    return NextResponse.json(
      { error: `Brain service error (${res.status}). Please try again.` },
      { status: 502 },
    );
  }

  return NextResponse.json(await res.json());
}
