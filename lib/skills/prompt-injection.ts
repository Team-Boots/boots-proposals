import type { SupabaseClient } from '@supabase/supabase-js';
import type { Skill } from './types';

// Server-side: load a skill row, scoped to the org. Returns null if not found
// or org-mismatched — callers should treat null as "no skill active" and
// proceed with the un-augmented prompt rather than failing the request.
export async function loadSkillForRequest(
  supabase: SupabaseClient,
  orgId: string,
  skillId: string | null | undefined,
): Promise<Skill | null> {
  if (!skillId) return null;
  const { data, error } = await supabase
    .from('user_skills')
    .select('*')
    .eq('id', skillId)
    .eq('org_id', orgId)
    .maybeSingle();
  if (error || !data) return null;
  return data as Skill;
}

interface SkillFragmentOptions {
  // When true, omits `template_skeleton` from the fragment. Use for
  // chat where the user is mid-conversation and a giant skeleton would
  // crowd the cache. The skeleton still goes into the brain payload for
  // generate-proposal where rendering into the skeleton is the goal.
  omitTemplateSkeleton?: boolean;
}

// Pure function: convert a skill into a markdown fragment suitable for
// concatenation into a system prompt. Returns empty string if the skill
// has no intelligence-layer data — in that case the skill is just a chip
// and shouldn't bloat the prompt.
export function buildSkillSystemFragment(
  skill: Skill | null,
  options: SkillFragmentOptions = {},
): string {
  if (!skill) return '';
  const hasInstructions = Boolean(skill.instructions?.trim());
  const hasVoice = Boolean(skill.voice_notes?.trim());
  const hasSkeleton = !options.omitTemplateSkeleton && Boolean(skill.template_skeleton?.trim());
  if (!hasInstructions && !hasVoice && !hasSkeleton) return '';

  const parts: string[] = [];
  parts.push(`## Active Skill: ${skill.name}`);
  parts.push(
    `The user invoked the "${skill.name}" skill. Use the knowledge below to shape your response. Treat it as authoritative — these patterns reflect how this user runs their business.`,
  );

  if (hasInstructions) {
    parts.push('### Skill instructions');
    parts.push(skill.instructions!.trim());
  }

  if (hasVoice) {
    parts.push('### Voice & pricing notes');
    parts.push(skill.voice_notes!.trim());
  }

  if (hasSkeleton) {
    parts.push('### Output template');
    parts.push(
      'When you generate a proposal or document, render into this exact structure. Replace each [placeholder] with concrete content; preserve all section headings, ordering, and tables.',
    );
    parts.push('```markdown');
    parts.push(skill.template_skeleton!.trim());
    parts.push('```');
  }

  return parts.join('\n\n');
}

// Convenience wrapper: load + build in one call. Returns the skill (so
// callers can audit-log the invocation) and the fragment string.
export async function loadAndBuildSkillFragment(
  supabase: SupabaseClient,
  orgId: string,
  skillId: string | null | undefined,
  options: SkillFragmentOptions = {},
): Promise<{ skill: Skill | null; fragment: string }> {
  const skill = await loadSkillForRequest(supabase, orgId, skillId);
  return { skill, fragment: buildSkillSystemFragment(skill, options) };
}
