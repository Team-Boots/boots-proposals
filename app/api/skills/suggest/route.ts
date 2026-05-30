import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import type { SkillTarget } from '@/lib/skills/types';

interface SkillSuggestion {
  name: string;
  emoji: string;
  target: SkillTarget;
  seed_prompt: string | null;
  industry: string | null;
}

// Default suggestions when the org has no brain content yet —
// covers the 3 most-used path entry points so a brand-new user
// always sees a useful starter set.
const DEFAULT_SUGGESTIONS: SkillSuggestion[] = [
  {
    name: 'Proposal from meeting notes',
    emoji: '📋',
    target: 'notes',
    seed_prompt: null,
    industry: null,
  },
  {
    name: 'Proposal from a call transcript',
    emoji: '📞',
    target: 'upload',
    seed_prompt: null,
    industry: null,
  },
  {
    name: 'Proposal from scratch',
    emoji: '💬',
    target: 'chat',
    seed_prompt: null,
    industry: null,
  },
];

interface OrgBrainRow {
  content_type: string;
  content_text: string | null;
}

// Returns up to 3 starter-skill suggestions. Uses org_brain
// (company_profile + service rows) to tailor naming when available;
// otherwise returns generic starters.
export async function GET() {
  const ctx = await requireSession();
  if (ctx instanceof Response) return ctx;
  const supabase = await createSupabaseServer();

  const { data: brainRows } = await supabase
    .from('org_brain')
    .select('content_type, content_text')
    .eq('org_id', ctx.orgId)
    .in('content_type', ['company_profile', 'service'])
    .limit(20);

  const rows: OrgBrainRow[] = (brainRows as OrgBrainRow[] | null) ?? [];
  if (rows.length === 0) {
    return NextResponse.json(DEFAULT_SUGGESTIONS);
  }

  const services = rows
    .filter((r) => r.content_type === 'service')
    .map((r) => firstSentence(r.content_text))
    .filter((s): s is string => Boolean(s));

  const profile = rows.find((r) => r.content_type === 'company_profile');
  const industry = profile ? extractIndustry(profile.content_text) : null;

  const suggestions: SkillSuggestion[] = [];

  // Prefer a service-specific notes skill — most common workflow.
  if (services[0]) {
    suggestions.push({
      name: `${services[0]} proposal from notes`,
      emoji: '📋',
      target: 'notes',
      seed_prompt: null,
      industry,
    });
  } else {
    suggestions.push(DEFAULT_SUGGESTIONS[0]);
  }

  // Upload path tailored to industry phrasing when available.
  suggestions.push({
    name: industry ? `${industry} RFP from upload` : 'RFP or transcript from upload',
    emoji: '📄',
    target: 'upload',
    seed_prompt: null,
    industry,
  });

  // Second service variant or generic chat starter.
  if (services[1]) {
    suggestions.push({
      name: `Quick draft for ${services[1].toLowerCase()}`,
      emoji: '💬',
      target: 'chat',
      seed_prompt: `Draft a proposal for a new ${services[1].toLowerCase()} engagement.`,
      industry,
    });
  } else {
    suggestions.push(DEFAULT_SUGGESTIONS[2]);
  }

  return NextResponse.json(suggestions.slice(0, 3));
}

function firstSentence(text: string | null): string | null {
  if (!text) return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  // Take the lead phrase up to the first newline, period, or 60 chars.
  const lead = trimmed.split(/[.\n]/)[0]?.trim() ?? '';
  if (!lead) return null;
  return lead.length > 60 ? lead.slice(0, 57) + '…' : lead;
}

function extractIndustry(text: string | null): string | null {
  if (!text) return null;
  const m = text.match(/industry[:\s-]+([A-Za-z][A-Za-z\s&/]{2,40})/i);
  if (!m) return null;
  return m[1].trim();
}
