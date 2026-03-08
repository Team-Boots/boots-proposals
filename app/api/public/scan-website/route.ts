import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { parseJsonBody } from '@/lib/api-helpers';

interface ScanRequestBody {
  url?: string;
}

interface BusinessProfile {
  companyName: string | null;
  industry: string | null;
  services: string[] | null;
  tone: string | null;
  differentiator: string | null;
  location: string | null;
}

// ── SSRF Prevention ────────────────────────────────────────────────────

const BLOCKED_HOSTNAMES = [
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '[::1]',
];

const BLOCKED_HOSTNAME_SUFFIXES = [
  '.local',
  '.internal',
];

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();

  if (BLOCKED_HOSTNAMES.includes(lower)) return true;
  if (BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => lower.endsWith(suffix))) return true;

  // Block private IP ranges: 10.x.x.x, 192.168.x.x, 172.16-31.x.x
  const ipMatch = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipMatch) {
    const [, a, b] = ipMatch.map(Number);
    if (a === 10) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 127) return true;
    if (a === 0) return true;
  }

  return false;
}

// ── URL Validation ─────────────────────────────────────────────────────

function normalizeUrl(raw: string): string | null {
  let urlStr = raw.trim();
  if (!urlStr) return null;

  // Prepend https:// if no protocol
  if (!/^https?:\/\//i.test(urlStr)) {
    urlStr = `https://${urlStr}`;
  }

  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (isBlockedHost(parsed.hostname)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

// ── Route Handler ──────────────────────────────────────────────────────

const MAX_HTML_LENGTH = 15_000;

export async function POST(request: NextRequest) {
  // Rate limit by IP
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rateLimitResult = checkRateLimit(ip, 'scan-website', RATE_LIMITS.salesChat);
  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      { status: 429 },
    );
  }

  // Parse and validate body
  const body = await parseJsonBody<ScanRequestBody>(request);
  if (body instanceof Response) return body;

  if (!body.url || typeof body.url !== 'string') {
    return NextResponse.json(
      { error: 'A valid URL is required.' },
      { status: 400 },
    );
  }

  const normalizedUrl = normalizeUrl(body.url);
  if (!normalizedUrl) {
    return NextResponse.json(
      { error: 'Invalid or blocked URL. Please provide a public website address.' },
      { status: 400 },
    );
  }

  // Fetch the website HTML
  let html: string;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    const response = await fetch(normalizedUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'BootsAI-Scanner/1.0 (https://agentboots.ai)',
        'Accept': 'text/html',
      },
      redirect: 'follow',
    });

    clearTimeout(timeout);

    if (!response.ok) {
      return NextResponse.json(
        { error: `Could not reach the website (HTTP ${response.status}).` },
        { status: 422 },
      );
    }

    const rawHtml = await response.text();
    html = rawHtml.slice(0, MAX_HTML_LENGTH);
  } catch (err) {
    const message = err instanceof Error && err.name === 'AbortError'
      ? 'The website took too long to respond.'
      : 'Could not reach the website. Please check the URL and try again.';
    return NextResponse.json({ error: message }, { status: 422 });
  }

  // Extract business profile using Claude
  try {
    const anthropic = new Anthropic();

    const extraction = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 512,
      messages: [
        {
          role: 'user',
          content: `Analyze this website HTML and extract a business profile. Return ONLY valid JSON with these fields (use null for anything you cannot determine):

{
  "companyName": "string or null",
  "industry": "string or null",
  "services": ["array of strings"] or null,
  "tone": "string describing brand voice (e.g. professional, friendly, technical)" or null,
  "differentiator": "string - what makes them unique" or null,
  "location": "string or null"
}

Website HTML:
${html}`,
        },
      ],
    });

    // Extract text content from the response
    const textBlock = extraction.content.find((block) => block.type === 'text');
    if (!textBlock || textBlock.type !== 'text') {
      return NextResponse.json(
        { error: 'Failed to analyze the website.' },
        { status: 422 },
      );
    }

    // Parse the JSON from Claude's response — strip markdown fences if present
    let jsonStr = textBlock.text.trim();
    const fenceMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (fenceMatch) {
      jsonStr = fenceMatch[1].trim();
    }

    const profile: BusinessProfile = JSON.parse(jsonStr);

    return NextResponse.json({ profile });
  } catch (err) {
    console.error('Website scan AI extraction failed:', err);
    return NextResponse.json(
      { error: 'Failed to analyze the website content.' },
      { status: 500 },
    );
  }
}
