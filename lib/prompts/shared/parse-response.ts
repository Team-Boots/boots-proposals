/**
 * Shared parser for Boots chat responses.
 *
 * Boots surfaces emit task-specific data inside XML-style tags so the chat
 * panel can render cards, summary recaps, and slot extractions without
 * polluting the user-visible message bubble.
 *
 * Tags currently supported:
 *   <extracted> ... </extracted>   JSON object of slot values
 *   <cards>     ... </cards>       JSON array of selection cards
 *   <summary>   ... </summary>     JSON object for recap card
 *
 * This module is the single source of truth for parsing — it is imported
 * by both app/api/chat/route.ts and app/api/public/chat/route.ts to
 * eliminate the copy-paste drift that previously existed between them.
 *
 * Originally lived inline in app/api/chat/route.ts (lines 38-76).
 * Moved here as part of the per-surface prompt split.
 *
 * NOTE for Step 4: a strip for <thinking> tags will be added here as part
 * of Fix 4 once the template-builder migration is in place. Do not add it
 * here in Step 1 — keep this move byte-identical so any regression in
 * Step 1 is provably a copy-paste error and not a logic change.
 */

export interface ChatCard {
  icon: string;
  label: string;
  value: string;
  color?: string;
}

export interface ParsedResponse {
  cleanMessage: string;
  extracted: Record<string, unknown> | null;
  action: string | null;
  cards: ChatCard[] | null;
  summary: Record<string, unknown> | null;
}

export function parseBootsResponse(text: string): ParsedResponse {
  const extractedMatch = text.match(/<extracted>\s*([\s\S]*?)\s*<\/extracted>/);
  const cardsMatch = text.match(/<cards>\s*([\s\S]*?)\s*<\/cards>/);
  const summaryMatch = text.match(/<summary>\s*([\s\S]*?)\s*<\/summary>/);

  const cleanMessage = text
    .replace(/<extracted>[\s\S]*?<\/extracted>/g, '')
    .replace(/<cards>[\s\S]*?<\/cards>/g, '')
    .replace(/<summary>[\s\S]*?<\/summary>/g, '')
    .replace(/<thinking>[\s\S]*?<\/thinking>/g, '') // Bug 4 fix: model occasionally leaks chain-of-thought tags
    .trim();

  let extracted: Record<string, unknown> | null = null;
  let action: string | null = null;
  let cards: ChatCard[] | null = null;
  let summary: Record<string, unknown> | null = null;

  if (extractedMatch) {
    try {
      const parsed = JSON.parse(extractedMatch[1]) as Record<string, unknown>;
      action = (parsed.action as string | undefined) ?? null;
      delete parsed.action;
      extracted = parsed;
    } catch {
      /* ignore parse errors — model occasionally emits malformed JSON */
    }
  }

  if (cardsMatch) {
    try {
      cards = JSON.parse(cardsMatch[1]) as ChatCard[];
    } catch {
      /* ignore parse errors */
    }
  }

  if (summaryMatch) {
    try {
      summary = JSON.parse(summaryMatch[1]) as Record<string, unknown>;
    } catch {
      /* ignore parse errors */
    }
  }

  return { cleanMessage, extracted, action, cards, summary };
}
