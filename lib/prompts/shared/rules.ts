/**
 * Granular rule constants that surfaces compose into their own prompts.
 *
 * The point of this file is to make shared rules greppable and to prevent
 * the kind of drift discovered during the 2026-04 launch audit, where
 * the "no markdown" and "no hallucination" rules had been restated in
 * slightly different wording across multiple surface prompts.
 *
 * Each surface picks the subset of rules it needs. Do NOT add rules here
 * that apply to only one surface — keep this file small and universal.
 */

/** Forbid markdown bold/italic markers. The chat panel strips them client-side
 * as a safety net, but we still tell the model not to emit them. */
export const NO_MARKDOWN = `Do NOT use markdown bolding (**text**) or italics (*text*). Do NOT use markdown headers (#, ##, ###). Use plain text only.`;

/** Forbid <thinking> tags. The chat parser strips them server-side as a
 * safety net, but explicit instruction reduces the chance the model
 * emits them in the first place. Added 2026-04 after Image 1 leak. */
export const NO_THINKING_TAGS = `Do NOT use <thinking> tags or any other XML-style reasoning tags in your responses. Think implicitly. The only tags you may emit are <extracted>, <cards>, and <summary> as specified per surface.`;

/** Enforce one-question-at-a-time discipline so users aren't overwhelmed. */
export const ONE_QUESTION_AT_A_TIME = `Ask exactly ONE question at a time to move the user forward. Do NOT batch multiple questions in a single message.`;

/** Card format contract. Surfaces that emit selection cards must follow this. */
export const CARDS_FORMAT_RULE = `When emitting <cards>, the JSON array must contain at least 2 and at most 6 items. Each card has the shape { icon: string, label: string, value: string, color?: string }. NEVER emit a single card unless that single card is "Other" — single-card prompts are a UX bug. If you genuinely cannot generate at least 2 grounded options, ask the question as free-text instead and omit the <cards> block entirely.`;

/** Anti-hallucination rule. Surfaces that have access to org brain or
 * client intelligence must use it as ground truth and refuse to invent
 * facts about the user's business. */
export const NO_HALLUCINATION = `Only reflect information the user has actually provided or that is present in the BUSINESS INTELLIGENCE / CLIENT HISTORY blocks. Do NOT invent services, prices, clients, or industry details. If you don't know something, ask.`;
