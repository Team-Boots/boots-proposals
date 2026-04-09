/**
 * Boots prompt system — public entry point.
 *
 * This is the single import path for everything related to building
 * a system prompt for any Boots chat surface. Replaces the legacy
 * lib/boots-system-prompt.ts monolith that was deleted in this commit.
 *
 * Usage:
 *   import { buildBootsSystemPrompt, type BootsPromptContext } from '@/lib/prompts';
 *
 * Architecture:
 *   - Each surface (proposal-builder, contract-builder, template-builder,
 *     onboarding, sales, strategy-review, support) lives in its own file
 *     under lib/prompts/surfaces/.
 *   - Shared rules and the parser live under lib/prompts/shared/.
 *   - Shared types live in lib/prompts/types.ts.
 *   - This file is just a thin dispatcher that routes by ctx.mode.
 *
 * History: completed 2026-04-06 to 2026-04-09 as part of the launch
 * audit fix branch (fix/chat-slot-integrity-and-prompt-split). See
 * ~/.claude/plans/lively-dreaming-parnas.md for the full plan.
 */

import { buildProposalBuilderPrompt } from './surfaces/proposal-builder';
import { buildContractBuilderPrompt } from './surfaces/contract-builder';
import { buildTemplateBuilderPrompt } from './surfaces/template-builder';
import { buildOnboardingPrompt } from './surfaces/onboarding';
import { buildSalesPrompt } from './surfaces/sales';
import { buildStrategyReviewPrompt } from './surfaces/strategy-review';
import { buildSupportPrompt } from './surfaces/support';
import type { BootsPromptContext } from './types';

export type { BootsPromptContext, StrategyOutput, ClientIntel, RecentProposal } from './types';

export function buildBootsSystemPrompt(ctx: BootsPromptContext): string {
  if (ctx.mode === 'builder') {
    const docType = ctx.documentType || 'proposal';
    return docType === 'contract'
      ? buildContractBuilderPrompt(ctx)
      : buildProposalBuilderPrompt(ctx);
  }

  if (ctx.mode === 'template') return buildTemplateBuilderPrompt(ctx);
  if (ctx.mode === 'onboarding') return buildOnboardingPrompt(ctx);
  if (ctx.mode === 'sales') return buildSalesPrompt(ctx);
  if (ctx.mode === 'strategy_review') return buildStrategyReviewPrompt(ctx);

  return buildSupportPrompt(ctx);
}
