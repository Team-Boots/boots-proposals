import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import Anthropic from '@anthropic-ai/sdk';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { checkRateLimitAsync } from '@/lib/rate-limit';
import { SECTION_PROMPTS } from '@/lib/prompts/section-prompts';
import type { ProposalContextAnswers } from '@/lib/types';
import { buildSkillSystemFragment, loadSkillForRequest } from '@/lib/skills/prompt-injection';

// Pre-population fires 5 sequential calls per editor open (regression from PR #197)
// so 20/hr was too tight — a user opening 4 proposals in an hour would lock themselves
// out before clicking a single toolbar button. Bumped to 60/hr.
const AI_RATE_LIMIT = {
  max: Number(process.env.DRAFT_SECTION_RATE_LIMIT_MAX ?? 60),
  windowSeconds: 3600,
};

const DraftSectionSchema = z.object({
  proposalId: z.string().uuid(),
  sectionKey: z.string().min(1),
  fieldKey: z.string().min(1),
  context: z.object({
    projectName: z.string().optional(),
    problemStatement: z.string().optional(),
    deliverables: z.string().optional(),
    timeline: z.string().optional(),
    investmentRange: z.string().optional(),
    technologies: z.string().optional(),
  }),
  currentContent: z.string().optional(),
  model: z.enum(['haiku', 'sonnet']),
  skill_id: z.string().uuid().nullable().optional(),
});

const client = new Anthropic();

const SYSTEM_PROMPT =
  'You are a proposal writing assistant for Boots On The Ground AI, a company that builds AI systems for small businesses. ' +
  'Write professional, specific, confident proposal content. ' +
  'Tone: Technical & Detailed unless specified otherwise. ' +
  'Never use filler phrases like "In conclusion" or "As we move forward." ' +
  'Return only the content for the requested field — no preamble, no labels, no markdown headers.';

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireSession();
    if (ctx instanceof Response) return ctx;

    // Per-user rate limit (20 AI generations per hour)
    const rl = await checkRateLimitAsync(ctx.userId, 'proposals-draft-section', AI_RATE_LIMIT);
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: "You've used a lot of AI generations today. Try again in an hour." },
        { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
      );
    }

    const body = DraftSectionSchema.safeParse(await request.json());
    if (!body.success) {
      return NextResponse.json({ success: false, error: 'Invalid request.' }, { status: 400 });
    }

    const { sectionKey, fieldKey, context, currentContent, model } = body.data;

    const promptKey = model === 'sonnet' ? 'improve' : `${sectionKey}.${fieldKey}`;
    const promptFn = SECTION_PROMPTS[promptKey];

    if (!promptFn) {
      return NextResponse.json(
        { success: false, error: 'Section not supported for AI generation.' },
        { status: 400 },
      );
    }

    const prompt = promptFn(context as ProposalContextAnswers, currentContent);

    // Skill injection: per-section drafts respect the skill's voice + instructions.
    // Template skeleton is omitted — sections render into specific fields, not
    // into the whole-doc skeleton.
    const supabase = await createSupabaseServer();
    const activeSkill = await loadSkillForRequest(supabase, ctx.orgId, body.data.skill_id ?? null);
    const skillFragment = buildSkillSystemFragment(activeSkill, { omitTemplateSkeleton: true });
    const finalSystem = skillFragment ? `${SYSTEM_PROMPT}\n\n${skillFragment}` : SYSTEM_PROMPT;

    const modelId =
      model === 'sonnet' ? 'claude-sonnet-4-5' : 'claude-haiku-4-5-20251001';

    const message = await client.messages.create({
      model: modelId,
      max_tokens: 1024,
      system: finalSystem,
      messages: [{ role: 'user', content: prompt }],
    });

    const content = message.content[0];
    if (content.type !== 'text') {
      return NextResponse.json(
        { success: false, error: 'AI generation failed. Please try again.' },
        { status: 500 },
      );
    }

    return NextResponse.json({ success: true, content: content.text });
  } catch (err) {
    if (err instanceof Anthropic.APIError) {
      if (err.status === 408 || err.status === 504) {
        return NextResponse.json(
          { success: false, error: 'Generation is taking too long. Please try again.' },
          { status: 504 },
        );
      }
      console.error('[proposals/draft-section] Anthropic API error:', err.status, err.message);
      return NextResponse.json(
        { success: false, error: 'AI generation failed. Please try again.' },
        { status: 500 },
      );
    }
    console.error('[proposals/draft-section] unexpected error:', err);
    return NextResponse.json(
      { success: false, error: 'AI generation failed. Please try again.' },
      { status: 500 },
    );
  }
}
