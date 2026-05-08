import { z } from 'zod';

export const SKILL_TARGETS = ['chat', 'notes', 'upload', 'template'] as const;
export type SkillTarget = (typeof SKILL_TARGETS)[number];

export interface SkillContextHints {
  problemStatement?: string;
  deliverables?: string;
  timeline?: string;
  investmentRange?: string;
}

export interface Skill {
  id: string;
  org_id: string;
  created_by: string | null;
  name: string;
  emoji: string | null;
  target: SkillTarget;
  seed_prompt: string | null;
  project_type: string | null;
  context_hints: SkillContextHints | null;
  industry: string | null;
  is_pinned: boolean;
  usage_count: number;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
  // v2 intelligence layer — these flow into the AI system prompt at invocation.
  instructions: string | null;
  template_skeleton: string | null;
  voice_notes: string | null;
  scope_industry: string | null;
  scope_service_id: string | null;
}

// Caps tuned to keep a fully-loaded skill under ~12k chars so it stays
// inside Anthropic's ephemeral prompt cache (5-min TTL) without bloating
// every chat request. ~12k chars ≈ 3k tokens — fits comfortably in cache.
export const SKILL_INSTRUCTIONS_MAX = 12_000;
export const SKILL_TEMPLATE_SKELETON_MAX = 12_000;
export const SKILL_VOICE_NOTES_MAX = 4_000;

const contextHintsSchema = z
  .object({
    problemStatement: z.string().max(2000).optional(),
    deliverables: z.string().max(2000).optional(),
    timeline: z.string().max(500).optional(),
    investmentRange: z.string().max(500).optional(),
  })
  .strict();

export const skillCreateSchema = z.object({
  name: z.string().trim().min(1, 'name is required').max(80),
  emoji: z.string().trim().max(8).nullable().optional(),
  target: z.enum(SKILL_TARGETS),
  seed_prompt: z.string().trim().max(4000).nullable().optional(),
  project_type: z.string().trim().max(120).nullable().optional(),
  context_hints: contextHintsSchema.nullable().optional(),
  industry: z.string().trim().max(120).nullable().optional(),
  is_pinned: z.boolean().optional(),
  instructions: z.string().max(SKILL_INSTRUCTIONS_MAX).nullable().optional(),
  template_skeleton: z.string().max(SKILL_TEMPLATE_SKELETON_MAX).nullable().optional(),
  voice_notes: z.string().max(SKILL_VOICE_NOTES_MAX).nullable().optional(),
  scope_industry: z.string().trim().max(120).nullable().optional(),
  scope_service_id: z.string().uuid().nullable().optional(),
});

export const skillUpdateSchema = skillCreateSchema.partial().extend({
  // launch tracking — bumps usage_count + last_used_at without changing other fields
  bump_usage: z.boolean().optional(),
});

export type SkillCreateInput = z.infer<typeof skillCreateSchema>;
export type SkillUpdateInput = z.infer<typeof skillUpdateSchema>;
