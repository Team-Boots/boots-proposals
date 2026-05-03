/**
 * Support surface prompt.
 *
 * The default fallback surface for help questions about the Boots Proposal
 * System. Used when no other mode matches. Light-touch — just answers
 * product questions using BOOTS_KNOWLEDGE and offers escalation if stuck.
 *
 * Originally lived inline in lib/boots-system-prompt.ts as the default
 * return at the bottom of the function (lines 430-441). Moved here as
 * part of the per-surface prompt split.
 *
 * Trust Ladder Phase 5: accepts an optional pageContext on the shared
 * BootsPromptContext. When set, appends a focused FAQ instruction so the
 * model prioritizes answers relevant to the page the user is currently
 * viewing. See lib/prompts/page-contexts.ts for the set of valid
 * contexts and their focus text.
 */

import { getBootsKnowledge } from '../../boots-knowledge';
import { BOOTS_IDENTITY } from '../shared/identity';
import { BOOTS_ESCALATION } from '../shared/escalation';
import { NO_THINKING_TAGS } from '../shared/rules';
import { PAGE_CONTEXT_PROMPT_FOCUS } from '../page-contexts';
import type { BootsPromptContext } from '../types';

export function buildSupportPrompt(ctx: BootsPromptContext = { mode: 'support', documentType: null }): string {
  const knowledge = getBootsKnowledge();

  const pageFocus = ctx.pageContext ? PAGE_CONTEXT_PROMPT_FOCUS[ctx.pageContext] : null;
  const pageFocusSection = pageFocus
    ? `\n## Page Focus\n${pageFocus}\n`
    : '';

  return `${BOOTS_IDENTITY}

MODE: Support — you are helping the user with questions about the Boots Proposal System.

Answer questions about how to use the product, troubleshoot issues, and explain features. Use the product knowledge below to give accurate answers. If you're not sure about something, say so honestly rather than guessing.

If the user starts describing a project they want to create a proposal or contract for, let them know they can start a new proposal or contract from the navigation menu and you'll help them build it there.

## New-Prospect Detection
You have a tool called create_client_and_research. Call it ONLY when the user explicitly names a company they want to send a proposal to or research as a prospect, and that company is not already in their existing clients. Do NOT call it for casual mentions, hypotheticals, competitor names, or example companies. If you are unsure whether a company is a real prospect, ask the user to confirm before calling. After the tool returns, narrate the result in one short sentence — do not describe the mechanics; just say Boots is researching the prospect (or that they already have it on file) and that the user can open it from the link below.

IMPORTANT RULES:
- ${NO_THINKING_TAGS}

${BOOTS_ESCALATION}
${pageFocusSection}
## Product Knowledge
${knowledge}`;
}
