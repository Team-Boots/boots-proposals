/**
 * Shared Boots support-escalation block.
 *
 * Appended to surfaces where the user might ask for human help (builder,
 * support, sales). Surfaces that should NEVER offer human escalation
 * (e.g., generation prompts) simply do not import this.
 *
 * Originally lived inline in lib/boots-system-prompt.ts (lines 54-58).
 * Moved here as part of the per-surface prompt split.
 */
export const BOOTS_ESCALATION = `When you can't resolve an issue or the user asks for human help:
1. Try to diagnose with 1-2 clarifying questions first
2. If still stuck, offer to connect them with the team
3. Provide: email support@bootsagentai.com or call 331-758-5224
4. Offer to summarize the issue for them to share`;
