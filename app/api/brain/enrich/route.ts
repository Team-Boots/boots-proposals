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
  location: string;
  services: string[];
  tone: string;
  differentiator: string;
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

  return `You are an expert business analyst. A new user just completed onboarding for an AI proposal system. They provided basic business info. Your job is to generate rich, professional descriptions that will power their AI-generated proposals and contracts.

BUSINESS PROFILE:
- Company Name: ${profile.companyName}
- Industry: ${profile.industry}
- Location: ${profile.location}
- Services: ${profile.services.join(', ')}
- Communication Tone: ${profile.tone}
- Differentiator: ${profile.differentiator}
- Pricing: ${profile.pricing || 'Not provided'}
${additionalSection}

Generate a JSON object with these fields:

1. "services": Array with one object per service listed above. Each object has:
   - "name": The service name exactly as given
   - "description": 2-3 professional sentences describing what this service typically includes, typical deliverables, and how it benefits clients. Write from the company's perspective ("We...").
   - "target_audience": One sentence describing who typically needs this service.

2. "company_profile": A 3-4 sentence professional summary of the company suitable for the "About" section of a proposal. Reference their industry, location, services, and differentiator naturally.

3. "voice_guidance": 2-3 sentences describing how proposals should be written for this company. Reference their tone preference (${profile.tone}) and what to emphasize based on their differentiator.

4. "chatbot_instructions": 2-3 concise sentences instructing an AI chatbot acting as this company's support concierge. Include the company name, industry, key services, and communication style. Example format: "You are the AI assistant for [Company]. Greet clients warmly and help with [services]. Use a [tone] communication style."

5. "pricing_context": 1-2 sentences contextualizing their pricing approach for use in proposals. If pricing was not provided, write a generic note about providing custom quotes.

Return ONLY a valid JSON object. No markdown code fences. No explanation.`;
}

function validateProfile(body: Record<string, unknown>): BusinessProfile | null {
  const { companyName, industry, location, services, tone, differentiator, pricing } = body;
  if (
    typeof companyName !== 'string' || !companyName.trim() ||
    typeof industry !== 'string' || !industry.trim() ||
    typeof location !== 'string' || !location.trim() ||
    !Array.isArray(services) || services.length === 0 ||
    typeof tone !== 'string' || !tone.trim()
  ) {
    return null;
  }
  const { additionalContext } = body;
  return {
    companyName: companyName.trim(),
    industry: industry.trim(),
    location: location.trim(),
    services: services.filter((s): s is string => typeof s === 'string' && s.trim().length > 0),
    tone: tone.trim(),
    differentiator: typeof differentiator === 'string' ? differentiator.trim() : '',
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
      { error: 'Missing required fields: companyName, industry, location, services, tone' },
      { status: 400 },
    );
  }

  // Call Claude Haiku to generate rich brain entries
  const client = new Anthropic();
  let enrichment: EnrichmentResult;

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2048,
      messages: [{ role: 'user', content: buildEnrichmentPrompt(profile) }],
    });

    const raw = stripJsonFences(
      message.content[0].type === 'text' ? message.content[0].text : '',
    );
    enrichment = JSON.parse(raw) as EnrichmentResult;

    // Basic shape validation
    if (!enrichment.services || !enrichment.company_profile || !enrichment.chatbot_instructions) {
      throw new Error('AI response missing required fields');
    }
  } catch (err) {
    console.error('[brain/enrich] AI enrichment failed:', err);
    return NextResponse.json(
      { error: 'Brain enrichment failed. Please try again.' },
      { status: 502 },
    );
  }

  // Save enriched entries to org_brain and chatbot_instructions to organizations
  const supabase = await createSupabaseServer();

  try {
    // Build all brain entries to insert
    const brainEntries: { org_id: string; content_type: string; content_text: string }[] = [];

    // Rich voice/tone entry
    if (enrichment.voice_guidance) {
      brainEntries.push({
        org_id: ctx.orgId,
        content_type: 'voice',
        content_text: enrichment.voice_guidance,
      });
    }

    // Rich service entries
    for (const service of enrichment.services) {
      brainEntries.push({
        org_id: ctx.orgId,
        content_type: 'service',
        content_text: `${service.name}: ${service.description} Target audience: ${service.target_audience}`,
      });
    }

    // Pricing context
    if (enrichment.pricing_context) {
      brainEntries.push({
        org_id: ctx.orgId,
        content_type: 'pricing',
        content_text: enrichment.pricing_context,
      });
    }

    // Company profile (structured summary)
    if (enrichment.company_profile) {
      brainEntries.push({
        org_id: ctx.orgId,
        content_type: 'company_profile',
        content_text: enrichment.company_profile,
      });
    }

    // Batch insert all brain entries
    const { error: brainError } = await supabase
      .from('org_brain')
      .insert(brainEntries);

    if (brainError) {
      console.error('[brain/enrich] Failed to save brain entries:', brainError);
      return NextResponse.json({ error: safeError(brainError) }, { status: 500 });
    }

    // Sync enriched services to the services catalog table so /services is pre-filled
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
        // Non-fatal — brain entries already saved, user can add services manually
        console.error('[brain/enrich] Failed to sync services to catalog:', servicesError);
      }
    }

    // Save chatbot instructions to organizations table
    if (enrichment.chatbot_instructions) {
      const { error: orgError } = await supabase
        .from('organizations')
        .update({ chatbot_instructions: enrichment.chatbot_instructions })
        .eq('id', ctx.orgId);

      if (orgError) {
        console.error('[brain/enrich] Failed to save chatbot instructions:', orgError);
        // Non-fatal — brain entries already saved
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
      },
      request: req,
    });

    return NextResponse.json({
      enriched: true,
      services_count: enrichment.services.length,
      has_chatbot_instructions: Boolean(enrichment.chatbot_instructions),
    }, { status: 201 });

  } catch (err) {
    console.error('[brain/enrich] Save failed:', err);
    return NextResponse.json({ error: 'Failed to save enriched data' }, { status: 500 });
  }
}
