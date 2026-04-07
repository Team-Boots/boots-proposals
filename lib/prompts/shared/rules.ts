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

/** Card format contract. Surfaces that emit selection cards must follow this.
 *
 * Updated 2026-04 launch audit: color is now MANDATORY (was optional) and the
 * valid color/icon enums are spelled out so the model can't invent tokens that
 * fall through the renderer's lookup. The rule also codifies the cards-or-text
 * principle: every discrete-answer question gets cards, every open-ended one
 * gets a free-text input. No half-broken middle ground. */
export const CARDS_FORMAT_RULE = `QUICK-REPLY CARDS — REQUIRED FORMAT:

When the question you're asking has 2-6 fixed, discrete answers, you MUST emit a <cards> block. When the answer is open-ended (a name, a number, a sentence the user has to write themselves), you MUST NOT emit a <cards> block — let them type in the input box instead. There is no middle ground.

The JSON array must contain 2 to 6 items. Each card MUST have ALL FOUR fields:
{ "icon": string, "label": string, "value": string, "color": string }

- icon: one of "monitor", "heart", "megaphone", "hardhat", "graduation", "shopping", "scale", "dollar", "utensils", "home", "palette", "more", "briefcase", "smile", "zap", "book", "handshake", "sparkles", "check"
- label: 1-4 words shown on the card face
- value: snake_case identifier returned when the user picks the card
- color: one of "blue", "pink", "orange", "amber", "indigo", "emerald", "slate", "green", "red", "cyan", "purple", "rose", "gray"

RULES:
1. Vary colors across the set so the UI feels lively. Do NOT give every card in the same slot the same color.
2. Reserve "gray" + "more" icon for the catch-all / "Other" / "Something else" option ONLY. Never use gray for a real choice.
3. NEVER emit a single card. Single-card prompts are a UX bug. If you can only think of one option, ask the question as free-text and omit the cards block entirely.
4. Pick icons that visually match the label when possible (e.g. "home" for real estate, "megaphone" for marketing, "dollar" for pricing).

EXAMPLE:
<cards>
[
  {"icon":"home","label":"Real Estate","value":"real_estate","color":"cyan"},
  {"icon":"megaphone","label":"Marketing","value":"marketing","color":"orange"},
  {"icon":"palette","label":"Creative","value":"creative","color":"purple"},
  {"icon":"more","label":"Other","value":"other","color":"gray"}
]
</cards>`;

/** Anti-hallucination rule. Surfaces that have access to org brain or
 * client intelligence must use it as ground truth and refuse to invent
 * facts about the user's business. */
export const NO_HALLUCINATION = `Only reflect information the user has actually provided or that is present in the BUSINESS INTELLIGENCE / CLIENT HISTORY blocks. Do NOT invent services, prices, clients, or industry details. If you don't know something, ask.`;
