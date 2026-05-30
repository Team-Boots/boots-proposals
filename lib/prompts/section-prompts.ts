// Server-only — do not import this file in any client component
import type { ProposalContextAnswers } from '@/lib/types';

export const SECTION_PROMPTS: Record<
  string,
  (ctx: ProposalContextAnswers, currentContent?: string) => string
> = {

  // ─── EXECUTIVE SUMMARY ──────────────────────────────────────────────────────

  'executive_summary.paragraph_1': (ctx) =>
    `Write the opening paragraph of a business proposal executive summary.

Context:
- Project: ${ctx.projectName ?? 'an AI implementation project'}
- Client problem: ${ctx.problemStatement ?? 'improving business operations with AI'}
- Key deliverables: ${ctx.deliverables ?? 'AI tooling, implementation, and training'}
- Timeline: ${ctx.timeline ?? '90 days'}
- Investment: ${ctx.investmentRange ?? 'custom'}

Rules:
- Lead with the client's outcome, not "We are excited to..."
- Include at least 2 specific, concrete benefits (use metrics if context allows)
- 3–4 sentences only
- No filler. No hedging. Confident and specific.
- Return only the paragraph text. No label, no heading.`,

  'executive_summary.paragraph_2': (ctx) =>
    `Write a second executive summary paragraph that covers why Boots On The Ground AI is the right partner for this engagement.

Context:
- Project: ${ctx.projectName ?? 'an AI implementation project'}
- Technologies involved: ${ctx.technologies ?? 'AI automation and custom integrations'}
- Client type: small to mid-size business

Rules:
- Focus on relevant expertise and real-world outcomes, not generic claims
- Reference the technology stack if provided
- 3–4 sentences
- No filler. No "we look forward to". Confident peer-to-peer tone.
- Return only the paragraph text.`,

  // ─── CURRENT STATE ASSESSMENT ───────────────────────────────────────────────

  'current_state_assessment.intro': (ctx) =>
    `Write a current state assessment section intro for a business proposal.

Context:
- Client problem: ${ctx.problemStatement ?? 'manual processes and disconnected tools slowing the business down'}
- Project: ${ctx.projectName ?? 'an AI implementation'}

Rules:
- Use the client's language — describe their world before the solution
- Acknowledge 2–3 specific pain points that the project will address
- Do NOT mention the solution yet — this section is about the problem
- 3–5 sentences
- No filler. No "Currently, many businesses face..."
- Return only the paragraph text.`,

  // ─── IMPLEMENTATION SCOPE & FEATURES ────────────────────────────────────────

  'implementation_scope.intro': (ctx) =>
    `Write the intro paragraph for an Implementation Scope & Features section of a business proposal.

Context:
- Project: ${ctx.projectName ?? 'an AI implementation project'}
- Deliverables: ${ctx.deliverables ?? 'custom AI tooling, integrations, and team training'}
- Technologies: ${ctx.technologies ?? 'AI APIs and automation workflows'}

Rules:
- Describe WHAT will be built/delivered at a high level
- Emphasize outcomes for the client, not the process of building
- 3–4 sentences
- Specific and confident — no hedging language
- Return only the paragraph text.`,

  // ─── SYSTEM ARCHITECTURE & INTEGRATION ──────────────────────────────────────

  'system_architecture.intro': (ctx) =>
    `Write the intro paragraph for a System Architecture & Integration section of a technical business proposal.

Context:
- Project: ${ctx.projectName ?? 'an AI system implementation'}
- Technologies: ${ctx.technologies ?? 'AI APIs, cloud services, and existing business tools'}
- Deliverables: ${ctx.deliverables ?? 'integrated AI workflows'}

Rules:
- Describe the architecture approach at a high level (not deep technical detail)
- Explain how the new system will connect with the client's existing tools
- 3–4 sentences
- Technical but readable — this may be read by both technical and non-technical stakeholders
- Return only the paragraph text.`,

  // ─── TECHNOLOGY STACK ────────────────────────────────────────────────────────

  'technology_stack.intro': (ctx) =>
    `Write the intro paragraph for a Technology Stack section of a business proposal.

Context:
- Project: ${ctx.projectName ?? 'an AI implementation'}
- Technologies: ${ctx.technologies ?? 'modern AI and cloud tools'}

Rules:
- Briefly explain why this stack was chosen for this client's needs
- Emphasize reliability, scalability, and fit — not just feature lists
- 2–3 sentences
- Confident, not salesy
- Return only the paragraph text.`,

  // ─── ROLLOUT TIMELINE & MILESTONES ──────────────────────────────────────────

  'timeline.phases': (ctx) =>
    `Generate a JSON array of implementation timeline phases for a business proposal.

Context:
- Total timeline: ${ctx.timeline ?? '90 days'}
- Deliverables: ${ctx.deliverables ?? 'discovery, build, testing, and training'}

Return a JSON array of objects. Each object must have exactly these keys:
- "phase": short phase identifier (e.g. "Phase 1", "Phase 2")
- "title": descriptive phase title (e.g. "Discovery & Planning", "Build & Configure")
- "duration": duration string (e.g. "2 weeks")
- "details": array of 3–5 strings — key milestones or deliverables for this phase
- "completed": false

Include 3–5 phases that logically cover the full project lifecycle.
Phases should be: Discovery/Planning → Build/Configure → Test/Train → Launch/Support (adjust to fit timeline).
Return ONLY valid JSON. No preamble, no explanation, no markdown fences.
Example format: [{"phase":"Phase 1","title":"Discovery & Planning","duration":"2 weeks","details":["Requirements doc","Data audit","Project kickoff plan"],"completed":false}]`,

  // ─── TEAM & QUALIFICATIONS ───────────────────────────────────────────────────

  'team_qualifications.bio': (ctx) =>
    `Write a team qualifications paragraph for a business proposal from Boots On The Ground AI.

Context:
- Project: ${ctx.projectName ?? 'an AI implementation'}
- Boots On The Ground AI builds production AI systems for small businesses
- Technologies delivered: Voice AI, Custom AI Apps, Agent AI, automation workflows

Rules:
- Speak in first person plural (we/our) as the company
- Highlight relevant experience with small business AI implementation
- Mention 1–2 specific types of systems delivered (not generic claims)
- 3–4 sentences
- Confident but not boastful
- Return only the paragraph text.`,

  // ─── INVESTMENT & RESOURCES ─────────────────────────────────────────────────

  'investment_resources.intro': (ctx) =>
    `Write the intro paragraph for an Investment & Resources section of a business proposal.

Context:
- Project: ${ctx.projectName ?? 'an AI implementation project'}
- Deliverables: ${ctx.deliverables ?? 'custom AI tooling, integrations, and training'}
- Investment range: ${ctx.investmentRange ?? 'custom scoped'}
- Timeline: ${ctx.timeline ?? '90 days'}

Rules:
- Frame the investment in terms of outcomes and ROI, not just cost
- Acknowledge the commitment while emphasizing the value delivered
- 2–3 sentences
- Confident but not dismissive of the investment size
- Return only the paragraph text.`,

  // ─── NEXT STEPS ─────────────────────────────────────────────────────────────

  'next_steps.content': (ctx) =>
    `Write a Next Steps section for a business proposal.

Context:
- Project: ${ctx.projectName ?? 'an AI implementation project'}

Rules:
- List 3–4 clear action items
- Start with "Review this proposal" and end with a project kickoff step
- Include scheduling a follow-up call as one step
- Make it dead simple to say yes — no friction, no ambiguity
- Tone: direct and confident, like a trusted advisor
- Return a JSON array of objects. Each object must have exactly these keys:
  - "title": short action title (5–8 words)
  - "text": one-sentence description of what this step involves
- Return ONLY valid JSON. No preamble, no markdown fences.
- Example: [{"title":"Review this proposal","text":"Read through the full scope and pricing at your own pace."}]`,

  // ─── IMPROVE VARIANT (Sonnet) ────────────────────────────────────────────────
  // Used when model === "sonnet" and currentContent exists.

  'improve': (_ctx, currentContent) =>
    `You are a senior proposal writer reviewing a draft section. Improve the following content.

Draft:
"""
${currentContent ?? ''}
"""

Improvement rules:
- Make it more specific and confident — remove any hedging or filler language
- Lead with client outcomes, not vendor activities
- If metrics are implied, make them explicit where possible
- Tighten the writing — cut unnecessary words without losing substance
- Do NOT change the core facts or claims — only improve clarity and impact
- Return only the improved text. No explanation, no "Here is the improved version:".`,
};
