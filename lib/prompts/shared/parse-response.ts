/**
 * Shared parser for Boots chat responses.
 *
 * Boots surfaces emit task-specific data inside XML-style tags so the chat
 * panel can render cards, summary recaps, and slot extractions without
 * polluting the user-visible message bubble.
 *
 * Tags currently supported:
 *   <extracted>      ... </extracted>      JSON object of slot values
 *   <cards>          ... </cards>          JSON array of selection cards
 *   <summary>        ... </summary>        JSON object for recap card
 *   <thinking>       ... </thinking>       chain-of-thought leak (stripped only)
 *   <demo>           ... </demo>           sales-only demo trigger string
 *   <lead_captured>  ... </lead_captured>  sales-only lead capture JSON
 *
 * This module is the single source of truth for parsing — it is imported
 * by both app/api/chat/route.ts (auth chat) and app/api/public/chat/route.ts
 * (sales chat) to eliminate the copy-paste drift that previously existed
 * between them.
 */

export interface ChatCard {
  icon: string;
  label: string;
  value: string;
  color?: string;
  /** Sales-mode cards may include a short description shown under the label. */
  description?: string;
}

export interface LeadCaptured {
  name: string;
  email: string;
}

/** Proposal-builder pre-generation recap card payload. The model emits this
 * inside a <generation_preview> block when it has gathered enough info to
 * generate the proposal but BEFORE the user has confirmed. The presence of
 * this field is the gate that blocks the auto-onGenerate path so the user
 * sees a recap card with Generate / Let me edit buttons before the 60-second
 * brain pipeline kicks off. This is the McDonald's discipline gate at the
 * pre-generation boundary. */
export interface GenerationPreview {
  client: string;
  industry: string;
  projectType: string;
  budget: string;
  timeline: string;
  services?: string;
  description?: string;
}

export interface ParsedResponse {
  cleanMessage: string;
  extracted: Record<string, unknown> | null;
  action: string | null;
  cards: ChatCard[] | null;
  summary: Record<string, unknown> | null;
  /** Template-builder: an array of section labels the model is suggesting at
   * the sections-discussion step. Renders as a small pill card so the model
   * never has to dump the section list as prose. */
  sectionsPreview: string[] | null;
  /** Proposal-builder: pre-generation recap payload. When present, the
   * BootsChatPanel renders a confirmation card with Generate / Let me edit
   * buttons and BLOCKS the auto-onGenerate fire path so the user must
   * explicitly confirm before the 60-second brain pipeline starts.
   * This is the McDonald's discipline gate. */
  generationPreview: GenerationPreview | null;
  /** Sales-only: identifier of a demo to render (e.g. "onboarding", "proposal"). */
  demoTrigger: string | null;
  /** Sales-only: lead capture payload when both name and email are present. */
  leadCaptured: LeadCaptured | null;
}

export function parseBootsResponse(text: string): ParsedResponse {
  const extractedMatch = text.match(/<extracted>\s*([\s\S]*?)\s*<\/extracted>/);
  const cardsMatch = text.match(/<cards>\s*([\s\S]*?)\s*<\/cards>/);
  const summaryMatch = text.match(/<summary>\s*([\s\S]*?)\s*<\/summary>/);
  const sectionsPreviewMatch = text.match(/<sections_preview>\s*([\s\S]*?)\s*<\/sections_preview>/);
  const generationPreviewMatch = text.match(/<generation_preview>\s*([\s\S]*?)\s*<\/generation_preview>/);
  const demoMatch = text.match(/<demo>\s*([\s\S]*?)\s*<\/demo>/);
  const leadMatch = text.match(/<lead_captured>\s*([\s\S]*?)\s*<\/lead_captured>/);

  const cleanMessage = text
    .replace(/<extracted>[\s\S]*?<\/extracted>/g, '')
    .replace(/<cards>[\s\S]*?<\/cards>/g, '')
    .replace(/<summary>[\s\S]*?<\/summary>/g, '')
    .replace(/<sections_preview>[\s\S]*?<\/sections_preview>/g, '')
    .replace(/<generation_preview>[\s\S]*?<\/generation_preview>/g, '')
    .replace(/<thinking>[\s\S]*?<\/thinking>/g, '') // Bug 4 fix: model occasionally leaks chain-of-thought tags
    .replace(/<demo>[\s\S]*?<\/demo>/g, '')
    .replace(/<lead_captured>[\s\S]*?<\/lead_captured>/g, '')
    .trim();

  let extracted: Record<string, unknown> | null = null;
  let action: string | null = null;
  let cards: ChatCard[] | null = null;
  let summary: Record<string, unknown> | null = null;
  let sectionsPreview: string[] | null = null;
  let generationPreview: GenerationPreview | null = null;
  let demoTrigger: string | null = null;
  let leadCaptured: LeadCaptured | null = null;

  if (extractedMatch) {
    try {
      const parsed = JSON.parse(extractedMatch[1]) as Record<string, unknown>;
      action = (parsed.action as string | undefined) ?? null;
      delete parsed.action;
      // Return null for empty extracted objects (e.g., when the model only
      // emits an action with no slot values). Both auth-chat and public-chat
      // callers handle null and {} the same way via truthy checks, but null
      // is a clearer "nothing useful here" signal.
      extracted = Object.keys(parsed).length > 0 ? parsed : null;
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

  if (sectionsPreviewMatch) {
    try {
      const parsed = JSON.parse(sectionsPreviewMatch[1]) as unknown;
      if (Array.isArray(parsed) && parsed.every((s) => typeof s === 'string')) {
        sectionsPreview = parsed as string[];
      }
    } catch {
      /* ignore parse errors */
    }
  }

  if (generationPreviewMatch) {
    try {
      const parsed = JSON.parse(generationPreviewMatch[1]) as Partial<GenerationPreview>;
      // Type guard: require the 5 mandatory fields. Optional fields (services,
      // description) flow through whatever the model emitted.
      if (
        typeof parsed.client === 'string' &&
        typeof parsed.industry === 'string' &&
        typeof parsed.projectType === 'string' &&
        typeof parsed.budget === 'string' &&
        typeof parsed.timeline === 'string'
      ) {
        generationPreview = {
          client: parsed.client,
          industry: parsed.industry,
          projectType: parsed.projectType,
          budget: parsed.budget,
          timeline: parsed.timeline,
          services: typeof parsed.services === 'string' ? parsed.services : undefined,
          description: typeof parsed.description === 'string' ? parsed.description : undefined,
        };
      }
    } catch {
      /* ignore parse errors */
    }
  }

  if (demoMatch) {
    demoTrigger = demoMatch[1].trim() || null;
  }

  if (leadMatch) {
    try {
      const parsed = JSON.parse(leadMatch[1]) as Partial<LeadCaptured>;
      if (parsed.name && parsed.email) {
        leadCaptured = { name: parsed.name, email: parsed.email };
      }
    } catch {
      /* ignore parse errors */
    }
  }

  return { cleanMessage, extracted, action, cards, summary, sectionsPreview, generationPreview, demoTrigger, leadCaptured };
}
