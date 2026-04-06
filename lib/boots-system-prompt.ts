/**
 * Boots system prompt dispatcher.
 *
 * Thin dispatcher that routes a chat request to the appropriate per-surface
 * prompt builder based on `ctx.mode`. Each surface lives in its own file
 * under lib/prompts/surfaces/ — see the imports below.
 *
 * History: this file used to contain all six surface prompts inline as one
 * 643-line if/else chain. The 2026-04 launch audit found that bugs were
 * leaking between surfaces (e.g., the proposal builder schema and template
 * builder schema drifted independently). The split into per-surface files
 * was completed in commits ef48bdd → dd96705 → this commit.
 *
 * Step 6 of the migration plan replaces this dispatcher with
 * lib/prompts/index.ts and deletes this file. Until then, this file
 * preserves the public `buildBootsSystemPrompt` API so existing callers
 * (app/api/chat/route.ts, app/api/public/chat/route.ts) keep working
 * unchanged.
 */

import { buildProposalBuilderPrompt } from './prompts/surfaces/proposal-builder';
import { buildContractBuilderPrompt } from './prompts/surfaces/contract-builder';
import { buildTemplateBuilderPrompt } from './prompts/surfaces/template-builder';
import { buildOnboardingPrompt } from './prompts/surfaces/onboarding';
import { buildSalesPrompt } from './prompts/surfaces/sales';
import { buildStrategyReviewPrompt } from './prompts/surfaces/strategy-review';
import { buildSupportPrompt } from './prompts/surfaces/support';

interface ClientIntel {
  client_name: string;
  deal_history: unknown;
  psychographics: unknown;
}

interface RecentProposal {
  project_name: string;
  client_name: string;
  pricing: unknown;
  deal_outcome: string | null;
  created_at: string | null;
}

export interface StrategyOutput {
  positioning: string;
  key_themes: string[];
  pricing_strategy: string;
  risks_to_address: string[];
  tone: string;
}

export interface BootsPromptContext {
  mode: 'builder' | 'support' | 'onboarding' | 'sales' | 'template' | 'strategy_review';
  documentType: 'proposal' | 'contract' | null;
  userName?: string;
  visitorUrl?: string;
  extractedProfile?: Record<string, unknown>;
  orgName?: string | null;
  orgBrain?: string | null;
  clientIntelligence?: ClientIntel[];
  recentProposals?: RecentProposal[];
  strategy?: StrategyOutput | null;
  clientName?: string | null;
}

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

  return buildSupportPrompt();
}
