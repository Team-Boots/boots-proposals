import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { writeAuditLog } from '@/lib/audit-log';
import { safeError } from '@/lib/api-error';

interface BusinessProfile {
  companyName: string;
  industry: string;
  location?: string;
  services: string[];
  tone: string;
  differentiator: string;
  idealClient?: string;
  clientPainPoint?: string;
  pricing: string;
  additionalContext?: string;
}

interface EnrichedService {
  name: string;
  description: string;
  target_audience: string;
}

interface EnrichmentResult {
  services: EnrichedService[];
  company_profile: string;
  voice_guidance: string;
  chatbot_instructions: string;
  pricing_context: string;
}

/** Truncate additional context to prevent token overflow (max ~2000 chars). */
function truncateContext(text: string, maxLen = 2000): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen) + '... [truncated]';
}

function buildEnrichmentPrompt(profile: BusinessProfile): string {
  const additionalSection = profile.additionalContext?.trim()
    ? `

ADDITIONAL CONTEXT (from the user's website, LinkedIn, or their own description — use this as primary source material, quote specific details):
${truncateContext(profile.additionalContext.trim())}

CRITICAL: The additional context above contains real information the user provided. Use specific details, services, claims, and metrics from it. Do NOT invent or generalize beyond what is stated.`
    : '';

  const locationLine = profile.location?.trim()
    ? `- Location: ${profile.location}`
    : '- Location: (not provided — do not invent one)';

  const idealClientLine = profile.idealClient?.trim()
    ? `- Ideal Client: ${profile.idealClient}`
    : '';
  const painPointLine = profile.clientPainPoint?.trim()
    ? `- Client Pain Point: ${profile.clientPainPoint}`
    : '';

  return `You are an expert business analyst. A new user just completed onboarding for an AI proposal system. They provided basic business info. Your job is to generate rich, professional descriptions that will power their AI-generated proposals, contracts, and concierge chatbot.

BUSINESS PROFILE:
- Company Name: ${profile.companyName}
- Industry: ${profile.industry}
${locationLine}
- Services: ${profile.services.join(', ')}
- Communication Tone: ${profile.tone}
- Differentiator: ${profile.differentiator || '(not provided)'}
${idealClientLine}
${painPointLine}
- Pricing: ${profile.pricing || '(not provided)'}
${additionalSection}

Generate a JSON object with these fields:

1. "services": Array with one object per service listed above. Each object has:
   - "name": The service name exactly as given
   - "description": 2-3 professional sentences describing what this service typically includes, typical deliverables, and how it benefits clients. Write from the company's perspective ("We...").
   - "target_audience": One sentence describing who typically needs this service.

2. "company_profile": A 3-4 sentence professional summary of the company suitable for the "About" section of a proposal. Reference their industry, services, and differentiator naturally. Include location only if provided.

3. "voice_guidance": 2-3 sentences describing how proposals should be written for this company. Reference their tone preference (${profile.tone}) and what to emphasize based on their differentiator.

4. "chatbot_instructions": A rich, structured operator's brief (120-180 words) for an AI concierge that will chat with this company's real clients. This is NOT a generic template — it must read as if the founder wrote it to brief their replacement. Requirements:

   - Open with identity grounded in specifics: "You are the AI concierge for ${profile.companyName}, a ${profile.industry} company that ${profile.differentiator ? '[reference the real differentiator]' : '[reference a real capability]'}."
   - Voice: describe how to speak, tied to the ${profile.tone} tone AND the differentiator — not just "use a X tone."
   - Scope: list the actual services the AI can discuss (pull from the services array above).
   - Pricing posture: state how to handle pricing questions, referencing the pricing context when provided. Never quote numbers that weren't given.
   - Discovery move: one concrete opening behavior — e.g., "When a new client opens a conversation, acknowledge a specific detail they mentioned, then ask one targeted qualifying question about their project scope, timeline, or outcome they want."
   - Boundaries: never invent client names, testimonials, case studies, specific delivery dates, or prices not provided.
   - Escalation: route to a human if the client says "urgent", "emergency", "refund", "complaint", mentions attorneys or legal action, or asks about anything outside the listed services.

   Write it as one flowing second-person block ("You are...", "You handle..."). No bullet points, no markdown, no headers. Reference the real company name, industry, services, tone, and differentiator throughout — no placeholders.

5. "pricing_context": 1-2 sentences contextualizing their pricing approach for use in proposals. If pricing was not provided, write a generic note about providing custom quotes.

Return ONLY a valid JSON object. No markdown code fences. No explanation.`;
}

function validateProfile(body: Record<string, unknown>): BusinessProfile | null {
  const { companyName, industry, services, tone, differentiator, pricing, location, idealClient, clientPainPoint } = body;
  if (
    typeof companyName !== 'string' || !companyName.trim() ||
    typeof industry !== 'string' || !industry.trim() ||
    !Array.isArray(services) || services.length === 0 ||
    typeof tone !== 'string' || !tone.trim()
  ) {
    return null;
  }
  const { additionalContext } = body;
  const cleanedServices = services.filter((s): s is string => typeof s === 'string' && s.trim().length > 0);
  if (cleanedServices.length === 0) return null;
  return {
    companyName: companyName.trim(),
    industry: industry.trim(),
    location: typeof location === 'string' && location.trim() ? location.trim() : undefined,
    services: cleanedServices,
    tone: tone.trim(),
    differentiator: typeof differentiator === 'string' ? differentiator.trim() : '',
    idealClient: typeof idealClient === 'string' && idealClient.trim() ? idealClient.trim() : undefined,
    clientPainPoint: typeof clientPainPoint === 'string' && clientPainPoint.trim() ? clientPainPoint.trim() : undefined,
    pricing: typeof pricing === 'string' ? pricing.trim() : '',
    additionalContext: typeof additionalContext === 'string' && additionalContext.trim() ? additionalContext.trim() : undefined,
  };
}

function stripJsonFences(text: string): string {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/, '');
  cleaned = cleaned.replace(/\s*```$/, '');
  return cleaned.trim();
}

/**
 * Template-based fallback when Haiku is unavailable or returns invalid JSON.
 * Still produces business-specific content — not generic placeholders — so
 * every user who finishes onboarding lands with a populated brain and a
 * real chatbot instruction set.
 */
function buildFallbackEnrichment(profile: BusinessProfile): EnrichmentResult {
  const diffLower = profile.differentiator ? profile.differentiator.toLowerCase().replace(/\.$/, '') : '';
  const toneLower = profile.tone.toLowerCase();
  const locationSuffix = profile.location ? ` based in ${profile.location}` : '';

  const services: EnrichedService[] = profile.services.map((name) => ({
    name,
    description: `${name} is a core offering of ${profile.companyName}.${diffLower ? ` We deliver this with a focus on ${diffLower}.` : ''} Deliverables are tailored to each client engagement, with clear milestones and communication throughout.`,
    target_audience: `Clients in ${profile.industry} who need ${name.toLowerCase()}.`,
  }));

  const idealClientSuffix = profile.idealClient ? ` serving ${profile.idealClient.replace(/_/g, ' ')} clients` : '';
  const painPointSuffix = profile.clientPainPoint ? ` helping them solve: ${profile.clientPainPoint}` : '';
  const companyProfile = `${profile.companyName} is a ${profile.industry} company${locationSuffix}${diffLower ? ` known for ${diffLower}` : ''}${idealClientSuffix}. Core offerings include ${profile.services.join(', ')}.${profile.pricing ? ` Typical engagements fall in the ${profile.pricing} range.` : ''}${painPointSuffix}`;

  const voiceGuidance = `Write in a ${toneLower} voice.${diffLower ? ` Emphasize ${diffLower} when it strengthens the client's case.` : ''} Lead with client outcomes, keep copy tight, and reference the client's industry context where it adds specificity.`;

  const servicesLine = profile.services.length > 2
    ? `${profile.services.slice(0, -1).join(', ')}, and ${profile.services[profile.services.length - 1]}`
    : profile.services.join(' and ');

  const escalationServices = profile.services.slice(0, 3).join(', ');

  const idealClientContext = profile.idealClient ? ` Your typical client is a ${profile.idealClient.replace(/_/g, ' ')}.` : '';
  const painPointContext = profile.clientPainPoint ? ` The core problem you solve: ${profile.clientPainPoint} — reference this when it matches what the client describes.` : '';
  const chatbotInstructions = `You are the AI concierge for ${profile.companyName}, a ${profile.industry} company${locationSuffix}${diffLower ? ` known for ${diffLower}` : ''}.${idealClientContext} Speak in a ${toneLower} voice — warm when the client shares context, direct when they ask for specifics. Reference what makes ${profile.companyName} different whenever it strengthens the client's decision.${painPointContext} You handle conversations about ${servicesLine}. ${profile.pricing ? `On pricing, reference that typical engagements fall in the ${profile.pricing} range and offer a custom quote for anything non-standard.` : 'On pricing, offer to gather project scope and circle back with a custom quote — never quote a number you were not given.'} When a new client opens a conversation, acknowledge one specific detail they mentioned, then ask a single targeted question to qualify their project scope, timeline, or the outcome they want. Never invent client names, testimonials, case studies, delivery dates, or prices that were not provided to you. If the client says "urgent", "emergency", "refund", "complaint", mentions attorneys or legal action, or asks about anything outside ${escalationServices}, route them to a human at ${profile.companyName} directly and confirm you are handing off.`;

  const pricingContext = profile.pricing
    ? `${profile.companyName} typically works within the ${profile.pricing} range; custom quotes are provided for non-standard scopes.`
    : `${profile.companyName} provides custom quotes based on project scope — no standard pricing tiers are published.`;

  return {
    services,
    company_profile: companyProfile,
    voice_guidance: voiceGuidance,
    chatbot_instructions: chatbotInstructions,
    pricing_context: pricingContext,
  };
}

export async function POST(req: NextRequest) {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;

  // Rate limit — one AI call per enrichment
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, 'brain-enrich', RATE_LIMITS.aiGeneration);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const profile = validateProfile(body);
  if (!profile) {
    return NextResponse.json(
      { error: 'Missing required fields: companyName, industry, services, tone' },
      { status: 400 },
    );
  }

  // Try Claude Haiku first; fall back to template-based enrichment if it fails.
  // This guarantees every onboarded user lands with populated brain + instructions
  // even when the AI is rate-limited, slow, or returns malformed JSON.
  let enrichment: EnrichmentResult;
  let usedFallback = false;

  try {
    const client = new Anthropic();
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2048,
      messages: [{ role: 'user', content: buildEnrichmentPrompt(profile) }],
    });

    const raw = stripJsonFences(
      message.content[0].type === 'text' ? message.content[0].text : '',
    );
    const parsed = JSON.parse(raw) as EnrichmentResult;

    // Shape validation — all five fields must be present and non-empty
    if (
      !Array.isArray(parsed.services) || parsed.services.length === 0 ||
      typeof parsed.company_profile !== 'string' || !parsed.company_profile.trim() ||
      typeof parsed.voice_guidance !== 'string' || !parsed.voice_guidance.trim() ||
      typeof parsed.chatbot_instructions !== 'string' || !parsed.chatbot_instructions.trim() ||
      typeof parsed.pricing_context !== 'string' || !parsed.pricing_context.trim()
    ) {
      throw new Error('AI response missing required fields');
    }
    enrichment = parsed;
  } catch (err) {
    console.warn('[brain/enrich] AI enrichment failed — using template fallback:', err);
    enrichment = buildFallbackEnrichment(profile);
    usedFallback = true;
  }

  // Save enriched entries to org_brain, services catalog, and chatbot_instructions
  const supabase = await createSupabaseServer();

  try {
    const brainEntries: { org_id: string; content_type: string; content_text: string }[] = [];

    if (enrichment.voice_guidance) {
      brainEntries.push({
        org_id: ctx.orgId,
        content_type: 'voice',
        content_text: enrichment.voice_guidance,
      });
    }

    for (const service of enrichment.services) {
      brainEntries.push({
        org_id: ctx.orgId,
        content_type: 'service',
        content_text: `${service.name}: ${service.description} Target audience: ${service.target_audience}`,
      });
    }

    if (enrichment.pricing_context) {
      brainEntries.push({
        org_id: ctx.orgId,
        content_type: 'pricing',
        content_text: enrichment.pricing_context,
      });
    }

    if (enrichment.company_profile) {
      brainEntries.push({
        org_id: ctx.orgId,
        content_type: 'company_profile',
        content_text: enrichment.company_profile,
      });
    }

    const { error: brainError } = await supabase
      .from('org_brain')
      .insert(brainEntries);

    if (brainError) {
      console.error('[brain/enrich] Failed to save brain entries:', brainError);
      return NextResponse.json({ error: safeError(brainError) }, { status: 500 });
    }

    // Sync enriched services to the services catalog so /services is pre-filled.
    // Non-fatal — brain entries already saved if this fails.
    if (enrichment.services.length > 0) {
      const SERVICE_COLORS = ['blue', 'green', 'purple', 'orange', 'pink', 'teal', 'red', 'indigo'];
      const serviceRows = enrichment.services.map((s, i) => ({
        org_id: ctx.orgId,
        name: s.name,
        description: s.description,
        color: SERVICE_COLORS[i % SERVICE_COLORS.length],
        sort_order: i + 1,
        active: true,
      }));

      const { error: servicesError } = await supabase
        .from('services')
        .insert(serviceRows);

      if (servicesError) {
        console.error('[brain/enrich] Failed to sync services to catalog:', servicesError);
      }
    }

    // Save chatbot instructions — non-fatal if it fails since brain is already saved.
    if (enrichment.chatbot_instructions) {
      const { error: orgError } = await supabase
        .from('organizations')
        .update({ chatbot_instructions: enrichment.chatbot_instructions })
        .eq('id', ctx.orgId);

      if (orgError) {
        console.error('[brain/enrich] Failed to save chatbot instructions:', orgError);
      }
    }

    await writeAuditLog({
      orgId: ctx.orgId,
      userId: ctx.userId,
      action: 'brain.enriched_from_onboarding',
      actorScope: 'system',
      resourceType: 'org_brain',
      metadata: {
        services_count: enrichment.services.length,
        has_pricing: Boolean(enrichment.pricing_context),
        has_chatbot_instructions: Boolean(enrichment.chatbot_instructions),
        used_fallback: usedFallback,
      },
      request: req,
    });

    return NextResponse.json({
      enriched: !usedFallback,
      used_fallback: usedFallback,
      services_count: enrichment.services.length,
      has_chatbot_instructions: Boolean(enrichment.chatbot_instructions),
    }, { status: 201 });

  } catch (err) {
    console.error('[brain/enrich] Save failed:', err);
    return NextResponse.json({ error: 'Failed to save enriched data' }, { status: 500 });
  }
}
