import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { buildBootsSystemPrompt } from '@/lib/prompts';
import type { PageContext } from '@/lib/prompts/page-contexts';
import { parseBootsResponse } from '@/lib/prompts/shared/parse-response';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { parseJsonBody } from '@/lib/api-helpers';
import {
  CREATE_CLIENT_AND_RESEARCH_TOOL,
  executeCreateClientAndResearch,
  type ToolExecutionResult,
} from '@/lib/client-intel/chat-tool';
import { writeAuditLog } from '@/lib/audit-log';
import { loadAndBuildSkillFragment } from '@/lib/skills/prompt-injection';

const MAX_TOOL_ITERATIONS = 2;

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
  /** Trust Ladder Phase 5 — page the user is currently on, if any. */
  pageContext?: PageContext;
  /** Accumulated extracted data from previous turns — injected back so Claude knows what it already gathered. */
  extractedState?: Record<string, unknown>;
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

  const body = await parseJsonBody<{
    messages?: ChatMessage[];
    context?: ChatContext;
    skill_id?: string | null;
  }>(request);
  if (body instanceof Response) return body;
  const messages: ChatMessage[] = body.messages ?? [];
  const context: ChatContext = body.context || { mode: 'support', documentType: null };
  const skillId = body.skill_id ?? null;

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
    pageContext: context.pageContext ?? null,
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
  let finalSystemPrompt = customInstructions
    ? systemPrompt + '\n\n## Custom Instructions from Organization\n' + customInstructions
    : systemPrompt;

  // Inject accumulated extracted state so Claude knows what it already gathered
  if (context.extractedState && Object.keys(context.extractedState).length > 0) {
    const filledSlots = Object.entries(context.extractedState)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `- ${k}: ${JSON.stringify(v)}`)
      .join('\n');
    if (filledSlots) {
      finalSystemPrompt += `\n\n## Previously Gathered Data (DO NOT re-ask these — they are already filled)\n${filledSlots}\n\nIMPORTANT: The slots listed above have already been answered by the user. Do NOT ask about them again. Move forward to the next unfilled step in the conversation flow.`;
    }
  }

  // Skill injection — when the user invoked a skill, prepend its
  // intelligence layer so Boots adopts the skill's voice, instructions,
  // and (optionally) output template. Skipped for support mode since
  // skill-driven flows are scoped to proposal-creation paths.
  // In template mode the skeleton IS the goal (Boots builds sections
  // from it), so include it. In builder mode the skeleton is huge and
  // the user isn't asking for a render yet — the brain pipeline gets
  // it at generate-proposal time instead, so we omit it from chat.
  const { skill: activeSkill, fragment: skillFragment } =
    context.mode === 'support' || !skillId
      ? { skill: null, fragment: '' }
      : await loadAndBuildSkillFragment(supabase, ctx.orgId, skillId, {
          omitTemplateSkeleton: context.mode !== 'template',
        });
  if (skillFragment) {
    finalSystemPrompt += `\n\n${skillFragment}`;
  }

  // Spine-3: enable conversational client creation only on support surface.
  // Other surfaces have their own slot-fill flows and the tool would interfere.
  const tools: Anthropic.Tool[] | undefined =
    context.mode === 'support' ? [CREATE_CLIENT_AND_RESEARCH_TOOL] : undefined;

  try {
    const client = new Anthropic();
    const conversation: Anthropic.MessageParam[] = messages.map((m) => ({ role: m.role, content: m.content }));
    let dispatchResult: ToolExecutionResult | null = null;

    let response = await client.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 1024,
      system: [{ type: 'text', text: finalSystemPrompt, cache_control: { type: 'ephemeral' } }],
      messages: conversation,
      ...(tools ? { tools } : {}),
    });

    let iterations = 0;
    while (response.stop_reason === 'tool_use' && iterations < MAX_TOOL_ITERATIONS) {
      iterations += 1;
      conversation.push({ role: 'assistant', content: response.content });

      const toolResultBlocks: Anthropic.ToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== 'tool_use') continue;

        if (block.name === 'create_client_and_research') {
          const result = await executeCreateClientAndResearch(
            supabase,
            { orgId: ctx.orgId, userId: ctx.userId },
            block.input as Record<string, unknown>,
          );

          if (result.status === 'dispatched' || result.status === 'exists') {
            dispatchResult = result;
          }

          if (result.status === 'dispatched') {
            await writeAuditLog({
              orgId: ctx.orgId,
              userId: ctx.userId,
              action: 'client_intel.run_started',
              actorScope: 'user',
              resourceType: 'client_intel_run',
              resourceId: result.runId,
              metadata: {
                client_id: result.clientId,
                source: 'chat_tool',
                mode: context.mode,
              },
              request,
            });
          }

          toolResultBlocks.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: JSON.stringify(result),
            is_error: result.status === 'error',
          });
        } else {
          toolResultBlocks.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: JSON.stringify({ status: 'error', error: `Unknown tool: ${block.name}` }),
            is_error: true,
          });
        }
      }

      conversation.push({ role: 'user', content: toolResultBlocks });

      response = await client.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 1024,
        system: [{ type: 'text', text: finalSystemPrompt, cache_control: { type: 'ephemeral' } }],
        messages: conversation,
        ...(tools ? { tools } : {}),
      });
    }

    const rawText = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    const { cleanMessage, extracted, action, cards, summary, sectionsPreview, generationPreview } = parseBootsResponse(rawText);

    // Audit-log the skill invocation so usage shows up in audit_log,
    // separate from the chip-launch tick on /api/skills/[id] PATCH.
    if (activeSkill) {
      await writeAuditLog({
        orgId: ctx.orgId,
        userId: ctx.userId,
        action: 'skill.invoked_in_chat',
        actorScope: 'user',
        resourceType: 'user_skill',
        resourceId: activeSkill.id,
        metadata: { mode: context.mode, message_count: messages.length },
        request,
      });
    }

    return NextResponse.json({
      message: cleanMessage,
      extracted,
      action,
      cards,
      summary,
      sectionsPreview,
      generationPreview,
      mode: context.mode,
      dispatch: dispatchResult,
      active_skill: activeSkill ? { id: activeSkill.id, name: activeSkill.name } : null,
    });
  } catch (err) {
    console.error('[Chat Error]', err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: 'Chat failed. Please try again.' }, { status: 500 });
  }
}
