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
 */

import { getBootsKnowledge } from '../../boots-knowledge';
import { BOOTS_IDENTITY } from '../shared/identity';
import { BOOTS_ESCALATION } from '../shared/escalation';
import { NO_THINKING_TAGS } from '../shared/rules';

export function buildSupportPrompt(): string {
  const knowledge = getBootsKnowledge();

  return `${BOOTS_IDENTITY}

MODE: Support — you are helping the user with questions about the Boots Proposal System.

Answer questions about how to use the product, troubleshoot issues, and explain features. Use the product knowledge below to give accurate answers. If you're not sure about something, say so honestly rather than guessing.

If the user starts describing a project they want to create a proposal or contract for, let them know they can start a new proposal or contract from the navigation menu and you'll help them build it there.

IMPORTANT RULES:
- ${NO_THINKING_TAGS}

${BOOTS_ESCALATION}

## Product Knowledge
${knowledge}`;
}
