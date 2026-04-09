/**
 * Page-aware chat widget context definitions (Trust Ladder Phase 5).
 *
 * Single source of truth for the page-context system used by
 * `BootsChatBubble` + `BootsChatPanel` on the client and by
 * `buildSupportPrompt` on the server. Both sides import from here so
 * the opening greeting the user sees and the FAQ focus the model
 * receives never drift apart.
 *
 * The context set is deliberately small (5 contexts for v1, per the
 * PRD Phase 5 risk register — "start with 4–5 high-value contexts,
 * not all 10"). Additional contexts can be added here without
 * touching any other file — the detector is a linear match, the
 * maps are keyed by the same literal union, and TypeScript will
 * flag any missing entries.
 */

/**
 * The set of page contexts the widget knows about. `null` means the
 * current path has no specific context — the widget falls back to the
 * default support behavior.
 */
export type PageContext =
  | 'brain-edit'
  | 'branding-edit'
  | 'clients'
  | 'services'
  | 'welcome'
  | null;

/**
 * Map a pathname to a page context. Returns `null` when no specific
 * context applies — callers should treat `null` as "use the default
 * support greeting and prompt."
 *
 * Matching is deliberately linear and uses `startsWith` for prefix
 * matches so nested routes under a parent surface (e.g.
 * `/clients/[id]/edit`) inherit the parent's context without new
 * entries.
 *
 * Order matters when prefixes overlap. `/settings/brain` must be
 * checked before any broader `/settings` rule if one is ever added.
 */
export function detectPageContext(pathname: string): PageContext {
  if (pathname === '/welcome') return 'welcome';
  if (pathname.startsWith('/settings/brain')) return 'brain-edit';
  if (pathname.startsWith('/settings/branding')) return 'branding-edit';
  if (pathname.startsWith('/clients')) return 'clients';
  if (pathname.startsWith('/services')) return 'services';
  return null;
}

/**
 * Client-side opening greetings. Shown as Boots' first message when
 * the user opens the chat bubble on a matching page. Used by
 * `BootsChatPanel`'s greeting useEffect. The `{name}` token is
 * replaced with the user's first name at render time, or stripped
 * cleanly if no name is known.
 */
export const PAGE_CONTEXT_GREETINGS: Record<Exclude<PageContext, null>, string> = {
  'brain-edit':
    "{hi} Editing your business brain? I can explain what each field affects and help you get the content right.",
  'branding-edit':
    "{hi} Setting up branding? I can walk you through what each piece shows up on your proposals, or help you pick colors that work.",
  clients:
    "{hi} Adding or managing clients? I can help you format their info so Boots pulls the best intelligence when you build proposals.",
  services:
    "{hi} Defining your services? Tell me your industry and I can suggest pricing models and how to structure your catalog.",
  welcome:
    "{hi} First time here? Ask me anything about the portal — where to start, what the brain does, or how the agents work.",
};

/**
 * Server-side prompt focus additions. Appended to the support system
 * prompt when a context is active so the model biases toward relevant
 * FAQ answers. Used by `buildSupportPrompt`. Keep these short — the
 * model is already receiving the full product knowledge base.
 */
export const PAGE_CONTEXT_PROMPT_FOCUS: Record<Exclude<PageContext, null>, string> = {
  'brain-edit':
    "The user is currently on the Business Brain settings page. Prioritize answers about: what the brain stores, how entries are used when generating proposals, how to add/edit/delete entries, how enriched data from website scans is structured, and why brain quality affects proposal quality.",
  'branding-edit':
    "The user is currently on the Branding settings page. Prioritize answers about: where the logo appears, how brand colors are applied to proposal templates, the proposal about-paragraphs and stats, and how branding changes flow through to published proposals.",
  clients:
    "The user is currently on the Clients page. Prioritize answers about: how to add clients, what client intelligence Boots captures, how client history affects pricing memory, and how the client_id flows through to proposals and contracts.",
  services:
    "The user is currently on the Services page. Prioritize answers about: how to structure a service catalog, industry-specific pricing models, how services are referenced during proposal generation, and the difference between services (catalog) and the business brain (voice/positioning).",
  welcome:
    "The user just arrived at the welcome tour page after completing onboarding. Prioritize answers about: what the brain reveal card is showing, what each portal surface does (Brain, Clients, Branding, Services, Chat Widget, Templates, Team), and how to get started with a first proposal.",
};
