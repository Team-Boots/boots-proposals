import Anthropic from '@anthropic-ai/sdk';
import { getConfig } from '../config';
import { getSupabase } from '../db';
import { logger } from '../logger';
import type { Job } from '../jobs';
import type { HandlerResult } from '../types';
import { parseDocument } from '../lib/parse-document';
import {
  DEAL_BRIEF_SYSTEM_PROMPT,
  SUBMIT_DEAL_BRIEF_TOOL,
  buildUserMessage,
} from '../lib/deal-brief-prompt';
import { coerceModelOutput, dealBriefSchema, type DealBrief } from '../lib/deal-brief-schema';
import { dispatchUploadIntelRun } from '../lib/dispatch-intel-run';
import { emitProgress } from '../lib/emit-progress';
import { matchOrCreateClient } from '../lib/match-client';

// Sonnet 4.5 has a 200k context window. Cap the corpus at ~50k tokens to leave
// room for system prompt, tool schema, and output. PR2 truncates rather than
// chunks; chunking is plan §7 follow-up if real transcripts exceed this.
const MAX_CORPUS_CHARS = 200_000;

const STORAGE_BUCKET = 'client-assets';

interface UploadRow {
  id: string;
  storage_key: string;
  filename: string;
  mime_type: string;
  byte_size: number;
}

export async function handleExtractDealBrief(job: Job): Promise<HandlerResult> {
  const log = logger.forJob(job.id);
  const uploadSessionId = job.payload.uploadSessionId as string | undefined;
  if (!uploadSessionId) {
    throw new Error('Missing uploadSessionId in job payload');
  }

  const supabase = getSupabase();
  const { data: uploads, error: uploadsErr } = await supabase
    .from('proposal_uploads')
    .select('id, storage_key, filename, mime_type, byte_size')
    .eq('org_id', job.org_id)
    .eq('upload_session_id', uploadSessionId)
    .order('created_at', { ascending: true });

  if (uploadsErr) {
    throw new Error(`Failed to load uploads for session ${uploadSessionId}: ${uploadsErr.message}`);
  }
  const rows: UploadRow[] = (uploads ?? []) as UploadRow[];
  if (rows.length === 0) {
    throw new Error(`No uploads found for session ${uploadSessionId}`);
  }

  log.info('Extracting deal brief', {
    upload_session_id: uploadSessionId,
    file_count: rows.length,
  });

  try {
    await emitProgress(
      job.id,
      job.org_id,
      'boots',
      `Got it — ${rows.length} file${rows.length === 1 ? '' : 's'} received. Spinning up the extractor.`,
    );

    await emitProgress(
      job.id,
      job.org_id,
      'researcher_extract',
      'Parsing transcripts and PDFs. Pulling out names, dates, dollar amounts, and anything that looks like scope.',
    );

    const parsed: { filename: string; text: string }[] = [];
    const parseErrors: { filename: string; error: string }[] = [];

    for (const row of rows) {
      try {
        const { data: blob, error: dlErr } = await supabase.storage
          .from(STORAGE_BUCKET)
          .download(row.storage_key);
        if (dlErr || !blob) {
          throw new Error(`download failed: ${dlErr?.message ?? 'no data'}`);
        }
        const bytes = await blob.arrayBuffer();
        const result = await parseDocument({ filename: row.filename, bytes });
        parsed.push(result);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const stack = err instanceof Error ? err.stack : undefined;
        log.error('Document parse failed', {
          filename: row.filename,
          mime_type: row.mime_type,
          byte_size: row.byte_size,
          error: message,
          stack,
        });
        parseErrors.push({ filename: row.filename, error: message });
      }
    }

    if (parsed.length === 0) {
      throw new Error(
        `Could not parse any uploaded files (${parseErrors.length} failed). First error: ${parseErrors[0]?.error}`,
      );
    }

    await emitProgress(
      job.id,
      job.org_id,
      'researcher_extract',
      `Parsed ${parsed.length} of ${rows.length} file${rows.length === 1 ? '' : 's'}.`,
      parseErrors.length > 0
        ? `Skipped: ${parseErrors.map((e) => e.filename).join(', ')}`
        : null,
    );

    const corpus = buildCorpus(parsed);
    const truncated = corpus.length > MAX_CORPUS_CHARS;
    const safeCorpus = truncated ? `${corpus.slice(0, MAX_CORPUS_CHARS)}\n[TRUNCATED]` : corpus;

    await emitProgress(
      job.id,
      job.org_id,
      'strategist_extract',
      'Mapping pain points to your service catalog.',
    );

    // Reviewer narration fires BEFORE the Anthropic call so it's visible for
    // the full duration of the LLM work (~30s on typical transcripts) instead
    // of flashing by post-Anthropic next to the boots-done row. The LLM IS
    // what populates per-field `status: 'missing'`, so announcing it pre-call
    // is also semantically accurate.
    await emitProgress(
      job.id,
      job.org_id,
      'reviewer_extract',
      "Looking for missing info before draft. I'll flag anything that isn't in your files.",
    );

    const config = getConfig();
    const anthropic = new Anthropic({ apiKey: config.ANTHROPIC_API_KEY, timeout: 120_000 });

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-5',
      max_tokens: 4096,
      system: [
        {
          type: 'text',
          text: DEAL_BRIEF_SYSTEM_PROMPT,
          cache_control: { type: 'ephemeral' },
        },
      ],
      tools: [SUBMIT_DEAL_BRIEF_TOOL],
      tool_choice: { type: 'tool', name: SUBMIT_DEAL_BRIEF_TOOL.name },
      messages: [{ role: 'user', content: buildUserMessage(safeCorpus) }],
    });

    const toolUse = message.content.find((c) => c.type === 'tool_use');
    if (!toolUse || toolUse.type !== 'tool_use' || toolUse.name !== SUBMIT_DEAL_BRIEF_TOOL.name) {
      throw new Error('Anthropic did not return submit_deal_brief tool call');
    }

    const coerced = coerceModelOutput(toolUse.input);
    const validation = dealBriefSchema.safeParse(coerced);
    if (!validation.success) {
      log.error('Deal brief failed schema validation', {
        issues: validation.error.issues.slice(0, 5),
        raw_input_keys:
          toolUse.input && typeof toolUse.input === 'object'
            ? Object.keys(toolUse.input as Record<string, unknown>)
            : null,
      });
      throw new Error('Extracted deal brief did not match expected schema');
    }

    const brief: DealBrief = validation.data;

    log.info('Deal brief extracted', {
      upload_session_id: uploadSessionId,
      files_parsed: parsed.length,
      files_failed: parseErrors.length,
      truncated,
      input_tokens: message.usage.input_tokens,
      output_tokens: message.usage.output_tokens,
    });

    // Side-effect: when extraction names a client that doesn't exist in the
    // org's clients table, auto-create a prospect=true row and dispatch a
    // client_intel_run on it. Wrapped in a try/catch so a dispatch failure
    // can't sink an otherwise-successful extraction — the brief itself is
    // the user's primary value here.
    let prospectDispatch: { clientId: string; runId: string } | null = null;
    if (brief.clientName.status !== 'missing' && brief.clientName.value.trim().length > 0) {
      try {
        const match = await matchOrCreateClient({
          orgId: job.org_id,
          name: brief.clientName.value,
        });
        if (match?.created) {
          await emitProgress(
            job.id,
            job.org_id,
            'boots',
            `New prospect — adding ${brief.clientName.value.trim()} to your clients now.`,
          );
          const run = await dispatchUploadIntelRun({
            orgId: job.org_id,
            createdBy: job.created_by,
            clientId: match.clientId,
            uploadSessionId,
            rawText: safeCorpus,
          });
          prospectDispatch = { clientId: match.clientId, runId: run.runId };
        }
      } catch (err) {
        log.warn('Prospect dispatch failed; continuing with brief', {
          upload_session_id: uploadSessionId,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    await emitProgress(
      job.id,
      job.org_id,
      'boots',
      'Deal Brief is ready. Take a look before I draft.',
    );

    return {
      data: {
        brief,
        uploadSessionId,
        filesParsed: parsed.length,
        filesFailed: parseErrors.length,
        parseErrors,
        corpusTruncated: truncated,
        prospectDispatch,
      },
      tokens: {
        input: message.usage.input_tokens,
        output: message.usage.output_tokens,
      },
    };
  } catch (err) {
    const errMessage = err instanceof Error ? err.message : String(err);
    await emitProgress(
      job.id,
      job.org_id,
      'boots',
      "Hit a snag reading those files. I'll bail out so you can try again.",
      errMessage.slice(0, 500),
    );
    throw err;
  }
}

function buildCorpus(parsed: { filename: string; text: string }[]): string {
  return parsed.map((p) => `=== FILE: ${p.filename} ===\n${p.text}`).join('\n\n');
}
