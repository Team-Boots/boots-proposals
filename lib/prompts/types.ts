/**
 * Shared types for the Boots prompt system.
 *
 * Surface files import these types (not the dispatcher) so the surfaces
 * can stay decoupled from each other and from the entry point. The
 * dispatcher in lib/prompts/index.ts also re-exports them for callers
 * that want both the function and the types from one path.
 *
 * Originally lived inline in lib/boots-system-prompt.ts (lines 5-39).
 * Moved here as part of the per-surface prompt split.
 */

export interface ClientIntel {
  client_name: string;
  deal_history: unknown;
  psychographics: unknown;
}

export interface RecentProposal {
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

import type { PageContext } from './page-contexts';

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
  /**
   * Trust Ladder Phase 5 — the page context the user is currently
   * viewing in the portal, if any. When set on a support-mode request,
   * `buildSupportPrompt` appends a focus instruction to bias the
   * model toward FAQ answers relevant to that page. See
   * `lib/prompts/page-contexts.ts` for the set of valid contexts
   * and their focus text.
   */
  pageContext?: PageContext;
}
