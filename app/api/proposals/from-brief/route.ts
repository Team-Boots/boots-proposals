// POST /api/proposals/from-brief
//
// Step 3 → editor of the Upload Docs flow. Takes the user-approved Deal Brief,
// creates a real proposals row + proposal_context, links the upload session,
// and returns { proposalId }. The client navigates straight to /edit/[id]
// where the editor's existing per-section prepopulate flow
// (ProposalEditor.tsx -> /api/proposals/draft-section) reads
// proposal_context.answers and fills in the empty sections.
//
// PR3 v3 note: this route used to enqueue a generate_proposal job and Step 4
// polled for completion. That was redundant — the editor already had its own
// prepopulate flow and the worker's output was never read. Stripping the
// enqueue removes dead code and stops burning Anthropic credits per upload.
//
// FK-ordering invariant (proposal_context.proposal_id is NOT NULL):
//   1. INSERT proposals (shell)
//   2. INSERT proposal_context (with proposal_id from step 1)
//   3. UPDATE proposal_uploads SET proposal_id ...
//
// Rollback: any later step's failure deletes the proposals row to avoid orphans.
// Supabase JS speaks PostgREST so multi-statement transactions aren't available.

import { NextRequest, NextResponse } from 'next/server';
import * as Sentry from '@sentry/nextjs';
import { requireRole } from '@/lib/auth-helpers';
import { createSupabaseServer } from '@/lib/supabase';
import { parseJsonBody } from '@/lib/api-helpers';
import { safeError } from '@/lib/api-error';
import { writeAuditLog } from '@/lib/audit-log';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { checkLimit } from '@/lib/check-limit';
import { BRAND } from '@/config/brand';
import { dealBriefSchema } from '@/lib/upload-docs/deal-brief-schema';
import { briefToAnswers } from '@/lib/upload-docs/brief-to-answers';
import type { FromBriefResponse } from '@/lib/upload-docs/types';
import {
  recordToSections,
  type SectionSourceRow,
} from '@/lib/sections/registry';

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = checkRateLimit(ip, '/api/proposals/from-brief', RATE_LIMITS.aiGeneration);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((rl.resetAt - Date.now()) / 1000)) } },
    );
  }

  const ctx = await requireRole('owner', 'admin', 'member');
  if (ctx instanceof Response) return ctx;
  const { orgId, userId } = ctx;

  const body = await parseJsonBody<{ brief?: unknown; uploadSessionId?: unknown }>(request);
  if (body instanceof Response) return body;

  if (typeof body.uploadSessionId !== 'string' || !UUID_V4_RE.test(body.uploadSessionId)) {
    return NextResponse.json({ error: 'uploadSessionId must be a UUID v4' }, { status: 400 });
  }
  const uploadSessionId = body.uploadSessionId;

  const briefParsed = dealBriefSchema.safeParse(body.brief);
  if (!briefParsed.success) {
    return NextResponse.json(
      { error: 'Invalid Deal Brief shape', issues: briefParsed.error.issues },
      { status: 400 },
    );
  }
  const brief = briefParsed.data;

  // Tier limits: this creates a proposal AND the editor that opens next will
  // immediately call /api/proposals/draft-section per empty section. Gate
  // both at the entry point so the user gets one clean error if over limit.
  const proposalLimit = await checkLimit(orgId, 'proposals');
  if (!proposalLimit.allowed) {
    return NextResponse.json({
      error: 'limit_reached',
      limit: 'proposals',
      current: proposalLimit.current,
      max: proposalLimit.max,
      upgrade_url: '/pricing',
    }, { status: 403 });
  }
  const aiLimit = await checkLimit(orgId, 'ai_proposals');
  if (!aiLimit.allowed) {
    return NextResponse.json({
      error: 'limit_reached',
      limit: 'ai_proposals',
      current: aiLimit.current,
      max: aiLimit.max,
      upgrade_url: '/pricing',
    }, { status: 403 });
  }

  const supabase = await createSupabaseServer();

  // Kill switches (org + global) honored even though no AI runs in this route
  // directly — the editor's prepopulate calls will hit Anthropic immediately
  // after navigation, so blocking here gives a single coherent error path.
  const [orgRes, killRes] = await Promise.all([
    supabase
      .from('organizations')
      .select('ai_enabled')
      .eq('id', orgId)
      .single(),
    supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'ai_kill_switch')
      .single(),
  ]);

  if (orgRes.data && orgRes.data.ai_enabled === false) {
    await writeAuditLog({
      orgId,
      userId,
      action: 'proposal.from_brief_blocked_by_kill_switch',
      actorScope: 'system',
      resourceType: 'proposal',
      metadata: { reason: 'org_ai_disabled', upload_session_id: uploadSessionId },
      request,
    });
    return NextResponse.json({ error: 'AI generation is disabled for your organization' }, { status: 403 });
  }

  const killSetting = killRes.data?.value as { enabled?: boolean } | null | undefined;
  if (killSetting?.enabled === true) {
    await writeAuditLog({
      orgId,
      userId,
      action: 'proposal.from_brief_blocked_by_kill_switch',
      actorScope: 'system',
      resourceType: 'proposal',
      metadata: { reason: 'global_kill_switch', upload_session_id: uploadSessionId },
      request,
    });
    return NextResponse.json({ error: 'AI generation is temporarily disabled' }, { status: 503 });
  }

  // ── 1. Insert proposals shell ────────────────────────────────────────────
  const clientNameRaw = brief.clientName.value.trim();
  const clientName = clientNameRaw.length > 0 ? clientNameRaw : '';
  const projectName = clientName.length > 0 ? `${clientName} Proposal` : 'Untitled Proposal';

  const insertPayload = {
    org_id: orgId,
    status: 'draft',
    project_name: projectName,
    client_name: clientName,
    subtitle: '',
    prepared_for: clientName,
    cover_footer_text: BRAND.proposal.coverFooter,
    date: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    proposal_date: new Date().toISOString().split('T')[0],
    version: '1.0',
    executive_summary: { overview_paragraphs: [], cards: [] },
    problem_section: { title: 'Why This Matters', paragraphs: [] },
    features: { intro: '', items: [] },
    architecture: { intro: '', rows: [], note: '' },
    tech_stack: [],
    timeline: [],
    pricing: { intro: '', rows: [], total_label: '', total_amount: '', notes: [] },
    about_section: { paragraphs: [], stats: [] },
    next_steps: { steps: [], footer: '' },
  };

  // Dual-write parity with PUT: even though the stubs are empty, deriving
  // sections now means the row is born with the canonical 9-entry array
  // shape. Subsequent per-section PUTs from /api/proposals/draft-section
  // already dual-write, so the array tracks reality as the editor fills in.
  const sections = recordToSections(insertPayload as SectionSourceRow);

  const { data: proposalRow, error: proposalErr } = await supabase
    .from('proposals')
    .insert({ ...insertPayload, sections })
    .select('id')
    .single();

  if (proposalErr || !proposalRow) {
    Sentry.captureException(proposalErr, {
      tags: { route: 'from-brief', stage: 'proposal_insert' },
      extra: { orgId, uploadSessionId },
    });
    return NextResponse.json({ error: safeError(proposalErr) }, { status: 500 });
  }

  const proposalId = proposalRow.id;

  async function rollback(stage: string, err: unknown) {
    Sentry.captureException(err, {
      tags: { route: 'from-brief', stage },
      extra: { orgId, uploadSessionId, proposalId },
    });
    try {
      await supabase.from('proposals').delete().eq('id', proposalId).eq('org_id', orgId);
    } catch (rollbackErr) {
      Sentry.captureException(rollbackErr, {
        tags: { route: 'from-brief', stage: 'rollback_failed' },
        extra: { orgId, proposalId },
      });
    }
  }

  // ── 2. Insert proposal_context with flattened answers + _meta ────────────
  // The editor's prepopulate flow (ProposalEditor.tsx -> /api/proposals/
  // draft-section) validates `answers` against the flat ProposalContextAnswers
  // shape. The raw DealBrief is nested ({value,status,evidence}), so it MUST be
  // flattened here via briefToAnswers — otherwise draft-section rejects it (400)
  // and the proposal opens empty. The rich brief is preserved in
  // jobs.result.brief by the worker for provenance.
  const answers = {
    ...briefToAnswers(brief),
    _meta: {
      source: 'upload',
      uploadSessionId,
      createdAt: new Date().toISOString(),
    },
  };

  const { error: contextErr } = await supabase
    .from('proposal_context')
    .insert({
      proposal_id: proposalId,
      org_id: orgId,
      answers,
    });

  if (contextErr) {
    await rollback('proposal_context_insert', contextErr);
    return NextResponse.json({ error: safeError(contextErr) }, { status: 500 });
  }

  // ── 3. Link uploads to the new proposal ──────────────────────────────────
  const { error: linkErr } = await supabase
    .from('proposal_uploads')
    .update({ proposal_id: proposalId })
    .eq('org_id', orgId)
    .eq('upload_session_id', uploadSessionId)
    .is('proposal_id', null);

  if (linkErr) {
    await rollback('uploads_link', linkErr);
    return NextResponse.json({ error: safeError(linkErr) }, { status: 500 });
  }

  await writeAuditLog({
    orgId,
    userId,
    action: 'proposal.created_via_upload',
    actorScope: 'user',
    resourceType: 'proposal',
    resourceId: proposalId,
    metadata: { upload_session_id: uploadSessionId },
    request,
  });

  const payload: FromBriefResponse = { proposalId };
  return NextResponse.json(payload, { status: 201 });
}
