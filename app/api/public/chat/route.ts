import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { buildBootsSystemPrompt } from '@/lib/prompts';
import { parseBootsResponse } from '@/lib/prompts/shared/parse-response';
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
      system: [{ type: 'text', text: systemPrompt, cache_control: { type: 'ephemeral' } }],
      messages: truncatedMessages.map((m) => ({ role: m.role, content: m.content })),
    });

    const rawText = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    const { cleanMessage, extracted, action, cards, demoTrigger, leadCaptured } = parseBootsResponse(rawText);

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
