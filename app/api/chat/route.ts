import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { buildBootsSystemPrompt } from '@/lib/boots-system-prompt';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { parseJsonBody } from '@/lib/api-helpers';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface StrategyOutput {
  positioning: string;
  key_themes: string[];
  pricing_strategy: string;
  risks_to_address: string[];
  tone: string;
}

interface ChatContext {
  mode: 'builder' | 'support' | 'onboarding' | 'template' | 'strategy_review';
  documentType?: 'proposal' | 'contract' | null;
  userName?: string;
  strategy?: StrategyOutput | null;
  clientName?: string | null;
}

interface ParsedResponse {
  cleanMessage: string;
  extracted: Record<string, unknown> | null;
  action: string | null;
  cards: Array<{ icon: string; label: string; value: string; color?: string }> | null;
  summary: Record<string, unknown> | null;
}

function parseExtracted(text: string): ParsedResponse {
  const extractedMatch = text.match(/<extracted>\s*([\s\S]*?)\s*<\/extracted>/);
  const cardsMatch = text.match(/<cards>\s*([\s\S]*?)\s*<\/cards>/);
  const summaryMatch = text.match(/<summary>\s*([\s\S]*?)\s*<\/summary>/);

  const cleanMessage = text
    .replace(/<extracted>[\s\S]*?<\/extracted>/g, '')
    .replace(/<cards>[\s\S]*?<\/cards>/g, '')
    .replace(/<summary>[\s\S]*?<\/summary>/g, '')
    .replace(/<thinking>[\s\S]*?<\/thinking>/g, '')
    .trim();

  let extracted: Record<string, unknown> | null = null;
  let action: string | null = null;
  let cards: ParsedResponse['cards'] = null;
  let summary: Record<string, unknown> | null = null;

  if (extractedMatch) {
    try {
      const parsed = JSON.parse(extractedMatch[1]);
      action = parsed.action || null;
      delete parsed.action;
      extracted = parsed;
    } catch { /* ignore parse errors */ }
  }

  if (cardsMatch) {
    try {
      cards = JSON.parse(cardsMatch[1]);
    } catch { /* ignore parse errors */ }
  }

  if (summaryMatch) {
    try {
      summary = JSON.parse(summaryMatch[1]);
    } catch { /* ignore parse errors */ }
  }

  return { cleanMessage, extracted, action, cards, summary };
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

  const body = await parseJsonBody<{ messages?: ChatMessage[]; context?: ChatContext }>(request);
  if (body instanceof Response) return body;
  const messages: ChatMessage[] = body.messages ?? [];
  const context: ChatContext = body.context || { mode: 'support', documentType: null };

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ error: 'Messages are required' }, { status: 400 });
  }

  // Fetch org intelligence in parallel — one failed query shouldn't crash chat
  const supabase = await createSupabaseServer();
  const isBuilder = context.mode === 'builder' || context.mode === 'template' || context.mode === 'strategy_review';

  // Org data is always needed; intelligence data only for builder mode
  const orgPromise = supabase.from('organizations').select('chatbot_instructions, branding, name').eq('id', ctx.orgId).single();
  const brainPromise = isBuilder
    ? supabase.from('org_brain').select('content_type, content_text').eq('org_id', ctx.orgId).order('created_at', { ascending: true }).limit(15)
    : null;
  const clientIntelPromise = isBuilder
    ? supabase.from('client_intelligence').select('client_name, deal_history, psychographics').eq('org_id', ctx.orgId).limit(50)
    : null;
  const proposalsPromise = isBuilder
    ? supabase.from('proposals').select('project_name, client_name, pricing, deal_outcome, created_at').eq('org_id', ctx.orgId).order('created_at', { ascending: false }).limit(10)
    : null;

  const [orgResult, brainResult, clientIntelResult, proposalsResult] = await Promise.allSettled([
    orgPromise,
    brainPromise ?? Promise.resolve(null),
    clientIntelPromise ?? Promise.resolve(null),
    proposalsPromise ?? Promise.resolve(null),
  ]);

  const orgData = orgResult.status === 'fulfilled' ? orgResult.value?.data : null;
  const brainEntries = brainResult.status === 'fulfilled' && brainResult.value ? brainResult.value.data : null;
  const clientIntel = clientIntelResult.status === 'fulfilled' && clientIntelResult.value ? clientIntelResult.value.data : null;
  const recentProposals = proposalsResult.status === 'fulfilled' && proposalsResult.value ? proposalsResult.value.data : null;

  const systemPrompt = buildBootsSystemPrompt({
    mode: context.mode,
    documentType: context.documentType || null,
    userName: context.userName,
    orgName: orgData?.name || null,
    orgBrain: brainEntries?.map((e) => `[${e.content_type}] ${e.content_text}`).join('\n\n') || null,
    clientIntelligence: clientIntel?.map((c) => ({
      client_name: c.client_name,
      deal_history: c.deal_history as unknown,
      psychographics: c.psychographics as unknown,
    })) || [],
    recentProposals: recentProposals?.map((p) => ({
      project_name: p.project_name,
      client_name: p.client_name,
      pricing: p.pricing as unknown,
      deal_outcome: p.deal_outcome,
      created_at: p.created_at,
    })) || [],
    strategy: context.strategy || null,
    clientName: context.clientName || null,
  });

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

    const { cleanMessage, extracted, action, cards, summary } = parseExtracted(rawText);

    return NextResponse.json({
      message: cleanMessage,
      extracted,
      action,
      cards,
      summary,
      mode: context.mode,
    });
  } catch (err) {
    console.error('[Chat Error]', err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: 'Chat failed. Please try again.' }, { status: 500 });
  }
}
