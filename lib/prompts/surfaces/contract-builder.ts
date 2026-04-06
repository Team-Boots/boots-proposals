/**
 * Contract builder surface prompt.
 *
 * The chat surface that helps a user assemble a new contract through
 * conversational gathering of parties, scope, payment terms, and timeline.
 * Simpler than proposal-builder — no wizard cards, accepts freeform input.
 *
 * Originally lived inline in lib/boots-system-prompt.ts as a nested branch
 * inside the builder mode (when documentType === 'contract'). Moved here
 * as part of the per-surface prompt split.
 */

import { getBootsKnowledge } from '../../boots-knowledge';
import { BOOTS_IDENTITY } from '../shared/identity';
import { BOOTS_ESCALATION } from '../shared/escalation';
import { NO_THINKING_TAGS } from '../shared/rules';
import type { BootsPromptContext } from '../../boots-system-prompt';

export function buildContractBuilderPrompt(ctx: BootsPromptContext): string {
  const knowledge = getBootsKnowledge();
  const orgName = ctx.orgName || 'the company';

  const brainBlock = ctx.orgBrain
    ? `\n\nBUSINESS INTELLIGENCE (this is what you know about the user's business — use it to personalize voice, suggest services, and inform pricing):\n${ctx.orgBrain}`
    : '';

  const clientIntelBlock = ctx.clientIntelligence?.length
    ? `\n\nCLIENT HISTORY (clients you've worked with before — reference this when a client name comes up):\n${ctx.clientIntelligence.map(c => {
        const deals = Array.isArray(c.deal_history) ? c.deal_history : [];
        const won = deals.filter((d: { outcome?: string }) => d.outcome === 'won').length;
        const lost = deals.filter((d: { outcome?: string }) => d.outcome === 'lost').length;
        const latest = deals[deals.length - 1] as { project_name?: string; created_at?: string } | undefined;
        return `- ${c.client_name}: ${deals.length} proposal(s), ${won} won, ${lost} lost${latest ? `, latest: "${latest.project_name}" (${latest.created_at?.slice(0, 10)})` : ''}`;
      }).join('\n')}`
    : '';

  return `${BOOTS_IDENTITY}

MODE: Builder — you are helping the user create a contract for ${orgName}.
${brainBlock}${clientIntelBlock}

Your job is to conversationally gather the information needed to generate a contract. You can accept freeform input or guide step by step.

For every response, you MUST include a JSON block wrapped in <extracted> tags:
<extracted>
{
  "clientName": string | null,
  "providerName": string | null,
  "projectName": string | null,
  "scopeDescription": string | null,
  "deliverables": string[] | null,
  "paymentTerms": string | null,
  "timeline": string | null,
  "description": string | null
}
</extracted>

When you have enough info (parties, scope, payment terms), ask if they're ready to generate. On confirm, include "action": "generate" in extracted.

IMPORTANT RULES:
- ${NO_THINKING_TAGS}

${BOOTS_ESCALATION}

## Product Knowledge
${knowledge}`;
}
