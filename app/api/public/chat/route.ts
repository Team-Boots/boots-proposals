import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { buildBootsSystemPrompt } from '@/lib/boots-system-prompt';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { parseJsonBody } from '@/lib/api-helpers';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface PublicChatBody {
  messages?: ChatMessage[];
  extractedProfile?: Record<string, unknown>;
}

interface ParsedResponse {
  cleanMessage: string;
  extracted: Record<string, unknown> | null;
  action: string | null;
  cards: Array<{ icon: string; label: string; value: string; description?: string }> | null;
  demoTrigger: string | null;
  leadCaptured: { name: string; email: string } | null;
}

function parseSalesResponse(text: string): ParsedResponse {
  const extractedMatch = text.match(/<extracted>\s*([\s\S]*?)\s*<\/extracted>/);
  const cardsMatch = text.match(/<cards>\s*([\s\S]*?)\s*<\/cards>/);
  const demoMatch = text.match(/<demo>\s*([\s\S]*?)\s*<\/demo>/);
  const leadMatch = text.match(/<lead_captured>\s*([\s\S]*?)\s*<\/lead_captured>/);

  const cleanMessage = text
    .replace(/<extracted>[\s\S]*?<\/extracted>/g, '')
    .replace(/<cards>[\s\S]*?<\/cards>/g, '')
    .replace(/<demo>[\s\S]*?<\/demo>/g, '')
    .replace(/<lead_captured>[\s\S]*?<\/lead_captured>/g, '')
    .trim();

  let extracted: Record<string, unknown> | null = null;
  let action: string | null = null;
  let cards: ParsedResponse['cards'] = null;
  let demoTrigger: string | null = null;

  if (extractedMatch) {
    try {
      const parsed = JSON.parse(extractedMatch[1]);
      action = parsed.action || null;
      delete parsed.action;
      extracted = Object.keys(parsed).length > 0 ? parsed : null;
    } catch { /* ignore parse errors */ }
  }

  if (cardsMatch) {
    try {
      cards = JSON.parse(cardsMatch[1]);
    } catch { /* ignore parse errors */ }
  }

  if (demoMatch) {
    demoTrigger = demoMatch[1].trim() || null;
  }

  let leadCaptured: { name: string; email: string } | null = null;
  if (leadMatch) {
    try {
      const parsed = JSON.parse(leadMatch[1]);
      if (parsed.name && parsed.email) {
        leadCaptured = { name: parsed.name, email: parsed.email };
      }
    } catch { /* ignore */ }
  }

  return { cleanMessage, extracted, action, cards, demoTrigger, leadCaptured };
}

/** Max messages to send to Claude to prevent abuse */
const MAX_MESSAGES = 20;

export async function POST(request: NextRequest) {
  // Rate limit by IP — no auth required, so we enforce strictly
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'sales-chat', RATE_LIMITS.salesChat);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const body = await parseJsonBody<PublicChatBody>(request);
  if (body instanceof Response) return body;

  const messages: ChatMessage[] = body.messages ?? [];

  if (!Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: 'Messages are required' }, { status: 400 });
  }

  // Cap conversation length to prevent abuse
  const truncatedMessages = messages.slice(-MAX_MESSAGES);

  const systemPrompt = buildBootsSystemPrompt({
    mode: 'sales',
    documentType: null,
    extractedProfile: body.extractedProfile,
  });

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 400,
      system: systemPrompt,
      messages: truncatedMessages.map((m) => ({ role: m.role, content: m.content })),
    });

    const rawText = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    const { cleanMessage, extracted, action, cards, demoTrigger, leadCaptured } = parseSalesResponse(rawText);

    return NextResponse.json({
      message: cleanMessage,
      extracted,
      action,
      cards,
      demoTrigger,
      leadCaptured,
    });
  } catch (err) {
    console.error('[Public Chat Error]', err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: 'Chat failed. Please try again.' }, { status: 500 });
  }
}
