import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { buildBootsSystemPrompt } from '@/lib/boots-system-prompt';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatContext {
  mode: 'builder' | 'support';
  documentType?: 'proposal' | 'contract' | null;
}

function parseExtracted(text: string): { cleanMessage: string; extracted: Record<string, unknown> | null; action: string | null } {
  const extractedMatch = text.match(/<extracted>\s*([\s\S]*?)\s*<\/extracted>/);

  if (!extractedMatch) {
    return { cleanMessage: text.trim(), extracted: null, action: null };
  }

  const cleanMessage = text.replace(/<extracted>[\s\S]*?<\/extracted>/, '').trim();

  try {
    const parsed = JSON.parse(extractedMatch[1]);
    const action = parsed.action || null;
    delete parsed.action;
    return { cleanMessage, extracted: parsed, action };
  } catch {
    return { cleanMessage, extracted: null, action: null };
  }
}

export async function POST(request: NextRequest) {
  // Rate limit
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'chat', RATE_LIMITS.chat ?? { max: 30, windowSeconds: 60 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  const body = await request.json();
  const messages: ChatMessage[] = body.messages;
  const context: ChatContext = body.context || { mode: 'support', documentType: null };

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: 'Messages are required' }, { status: 400 });
  }

  const systemPrompt = buildBootsSystemPrompt({
    mode: context.mode,
    documentType: context.documentType || null,
  });

  // Fetch org-level custom chatbot instructions
  const supabase = await createSupabaseServer();
  const { data: orgData } = await supabase
    .from('organizations')
    .select('chatbot_instructions')
    .eq('id', ctx.orgId)
    .single();

  const customInstructions = orgData?.chatbot_instructions || '';
  const finalSystemPrompt = customInstructions
    ? systemPrompt + '\n\n## Custom Instructions from Organization\n' + customInstructions
    : systemPrompt;

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 1024,
      system: finalSystemPrompt,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });

    const rawText = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    const { cleanMessage, extracted, action } = parseExtracted(rawText);

    return NextResponse.json({
      message: cleanMessage,
      extracted,
      action,
      mode: context.mode,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Chat failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
