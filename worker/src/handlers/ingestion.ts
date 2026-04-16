import { createHash } from 'node:crypto';
import { getSupabase } from '../db';
import { getConfig } from '../config';
import { logger } from '../logger';
import { makeMcpClient } from '../integrations/factory';
import { embedSingle } from '../integrations/embeddings';
import {
  refreshIfStale,
  TokenRefreshPermanentError,
} from '../integrations/token-refresh';
import {
  normalizeContact,
  normalizeCompany,
  normalizeDeal,
  buildHubSpotRollups,
  HUBSPOT_METHODS,
} from '../integrations/hubspot';
import {
  normalizeCustomer,
  normalizeInvoice,
  buildQuickBooksRollups,
  QUICKBOOKS_METHODS,
} from '../integrations/quickbooks';
import { normalizeDriveFile, DRIVE_METHODS } from '../integrations/google-drive';
import { normalizeGmailThread, GMAIL_METHODS } from '../integrations/gmail';
import type {
  PgmqMessage,
  ConnectedSourceRow,
  RawItem,
  IngestionMessage,
  ClientIntelligenceRollup,
} from '../integrations/types';

const QUEUE_NAME = 'ingestion_queue';
const MAX_READ_CT = 5;

export async function pollIngestionQueue(): Promise<boolean> {
  const db = getSupabase();

  const { data: messages, error: readError } = await db.rpc('ingestion_read', {
    queue_name: QUEUE_NAME,
    vt: 300,
    qty: 1,
  });

  if (readError) {
    logger.error('Failed to read ingestion queue', { error: readError.message });
    return false;
  }

  if (!messages || messages.length === 0) return false;

  const msg = messages[0] as PgmqMessage;
  const payload = msg.message;

  logger.info('Ingestion message claimed', {
    msg_id: msg.msg_id,
    read_ct: msg.read_ct,
    source_id: payload.source_id,
    provider: payload.provider,
    job_type: payload.job_type,
  });

  if (msg.read_ct >= MAX_READ_CT) {
    logger.error('Max retries exceeded, archiving', {
      msg_id: msg.msg_id,
      read_ct: msg.read_ct,
    });
    await db.rpc('ingestion_archive', {
      queue_name: QUEUE_NAME,
      msg_id: msg.msg_id,
    });
    await db
      .from('ingestion_jobs')
      .update({
        status: 'failed',
        error_message: 'max_retries_exceeded',
        completed_at: new Date().toISOString(),
      })
      .eq('id', payload.job_id);
    return true;
  }

  try {
    await processIngestionMessage(msg, payload);
    await db.rpc('ingestion_delete', {
      queue_name: QUEUE_NAME,
      msg_id: msg.msg_id,
    });
    logger.info('Ingestion message processed and deleted', {
      msg_id: msg.msg_id,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error('Ingestion processing failed', {
      msg_id: msg.msg_id,
      error: message,
    });

    if (err instanceof TokenRefreshPermanentError) {
      await db.rpc('ingestion_archive', {
        queue_name: QUEUE_NAME,
        msg_id: msg.msg_id,
      });
      await db
        .from('ingestion_jobs')
        .update({
          status: 'failed',
          error_message: message,
          completed_at: new Date().toISOString(),
        })
        .eq('id', payload.job_id);
    } else {
      await db
        .from('ingestion_jobs')
        .update({ items_failed: msg.read_ct })
        .eq('id', payload.job_id);
    }
  }

  return true;
}

async function processIngestionMessage(
  _msg: PgmqMessage,
  payload: IngestionMessage,
): Promise<void> {
  const db = getSupabase();
  const config = getConfig();

  await db
    .from('ingestion_jobs')
    .update({ status: 'running', started_at: new Date().toISOString() })
    .eq('id', payload.job_id);

  const { data: source } = await db
    .from('connected_sources')
    .select('*')
    .eq('id', payload.source_id)
    .single();

  if (!source) throw new Error(`Connected source ${payload.source_id} not found`);
  const sourceRow = source as ConnectedSourceRow;

  let accessToken = '';
  if (!config.INTEGRATIONS_USE_FIXTURES) {
    const refreshResult = await refreshIfStale(sourceRow);
    accessToken = refreshResult.accessToken;
  }

  const client = makeMcpClient(payload.provider, sourceRow, accessToken);
  const methods = getMethodsForProvider(payload.provider);
  const allItems: RawItem[] = [];
  const syncCap = getSyncCap(payload.provider, config);

  for (const method of methods) {
    let count = 0;
    for await (const item of client.list(method)) {
      item.normalizedText = normalizeItem(item);
      allItems.push(item);
      count++;
      if (syncCap && count >= syncCap) break;
    }
  }

  await db
    .from('ingestion_jobs')
    .update({ items_total: allItems.length })
    .eq('id', payload.job_id);

  let succeeded = 0;
  let failed = 0;

  for (const item of allItems) {
    try {
      await upsertSourceDocument(db, payload, sourceRow, item);
      succeeded++;
    } catch (err) {
      logger.error('Failed to process item', {
        external_id: item.externalId,
        error: err instanceof Error ? err.message : String(err),
      });
      failed++;
    }
  }

  const rollups = buildRollups(payload.provider, allItems);
  for (const rollup of rollups) {
    try {
      await upsertClientIntelligenceFromRollup(db, payload, sourceRow, rollup);
    } catch (err) {
      logger.error('Failed to upsert client intelligence rollup', {
        client_name: rollup.clientName,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  await db
    .from('ingestion_jobs')
    .update({
      status: 'completed',
      items_processed: succeeded + failed,
      items_succeeded: succeeded,
      items_failed: failed,
      completed_at: new Date().toISOString(),
    })
    .eq('id', payload.job_id);

  await db
    .from('connected_sources')
    .update({ last_synced_at: new Date().toISOString() })
    .eq('id', payload.source_id);
}

type SupabaseClient = ReturnType<typeof getSupabase>;

async function upsertSourceDocument(
  db: SupabaseClient,
  payload: IngestionMessage,
  source: ConnectedSourceRow,
  item: RawItem,
): Promise<void> {
  const textSha = sha256(item.normalizedText);

  const { data: existing } = await db
    .from('source_documents')
    .select('id, embedding_text_sha256, embedding_model')
    .eq('source_id', source.id)
    .eq('external_id', item.externalId)
    .maybeSingle();

  let embedding: number[] | null = null;
  let embeddingModel: string | null = null;

  const existingSha = existing?.embedding_text_sha256
    ? Buffer.from(existing.embedding_text_sha256 as string, 'base64')
    : null;

  if (
    existing &&
    existingSha &&
    Buffer.compare(textSha, existingSha) === 0 &&
    existing.embedding_model
  ) {
    embeddingModel = existing.embedding_model as string;
  } else {
    const result = await embedSingle(item.normalizedText);
    embedding = result.embedding;
    embeddingModel = result.model;
  }

  const row: Record<string, unknown> = {
    org_id: payload.org_id,
    source_id: source.id,
    ingestion_job_id: payload.job_id,
    external_id: item.externalId,
    document_type: item.documentType,
    raw_payload: item.payload,
    normalized_text: item.normalizedText,
    embedding_model: embeddingModel,
    embedding_text_sha256: textSha.toString('base64'),
    source_created_at: item.sourceCreatedAt?.toISOString() ?? null,
    source_updated_at: item.sourceUpdatedAt?.toISOString() ?? null,
    updated_at: new Date().toISOString(),
  };

  if (embedding) {
    row.embedding = JSON.stringify(embedding);
  }

  await db.from('source_documents').upsert(row, { onConflict: 'source_id,external_id' });
}

async function upsertClientIntelligenceFromRollup(
  db: SupabaseClient,
  payload: IngestionMessage,
  source: ConnectedSourceRow,
  rollup: ClientIntelligenceRollup,
): Promise<void> {
  const textSha = sha256(rollup.normalizedText);

  const { data: existing } = await db
    .from('client_intelligence')
    .select('id, embedding_text_sha256, embedding_model')
    .eq('source_id', source.id)
    .eq('external_id', rollup.externalId)
    .maybeSingle();

  let embedding: number[] | null = null;
  let embeddingModel: string | null = null;

  const existingSha = existing?.embedding_text_sha256
    ? Buffer.from(existing.embedding_text_sha256 as string, 'base64')
    : null;

  if (
    existing &&
    existingSha &&
    Buffer.compare(textSha, existingSha) === 0 &&
    existing.embedding_model
  ) {
    embeddingModel = existing.embedding_model as string;
  } else {
    const result = await embedSingle(rollup.normalizedText);
    embedding = result.embedding;
    embeddingModel = result.model;
  }

  const row: Record<string, unknown> = {
    org_id: payload.org_id,
    source_id: source.id,
    external_id: rollup.externalId,
    client_name: rollup.clientName,
    industry: rollup.industry ?? null,
    summary: rollup.summary ?? null,
    key_facts: rollup.keyFacts,
    embedding_model: embeddingModel,
    embedding_text_sha256: textSha.toString('base64'),
    updated_at: new Date().toISOString(),
  };

  if (embedding) {
    row.embedding = JSON.stringify(embedding);
  }

  await db
    .from('client_intelligence')
    .upsert(row, { onConflict: 'source_id,external_id' });
}

function sha256(text: string): Buffer {
  return createHash('sha256').update(text, 'utf-8').digest();
}

function getMethodsForProvider(
  provider: IngestionMessage['provider'],
): readonly string[] {
  switch (provider) {
    case 'hubspot':
      return HUBSPOT_METHODS;
    case 'quickbooks':
      return QUICKBOOKS_METHODS;
    case 'google_drive':
      return DRIVE_METHODS;
    case 'gmail':
      return GMAIL_METHODS;
  }
}

function getSyncCap(
  provider: IngestionMessage['provider'],
  config: ReturnType<typeof getConfig>,
): number | null {
  switch (provider) {
    case 'gmail':
      return config.GMAIL_INITIAL_SYNC_MAX_THREADS;
    case 'google_drive':
      return config.DRIVE_INITIAL_SYNC_MAX_FILES;
    default:
      return null;
  }
}

function normalizeItem(item: RawItem): string {
  switch (item.documentType) {
    case 'hubspot.contact':
      return normalizeContact(item);
    case 'hubspot.company':
      return normalizeCompany(item);
    case 'hubspot.deal':
      return normalizeDeal(item);
    case 'quickbooks.customer':
      return normalizeCustomer(item);
    case 'quickbooks.invoice':
      return normalizeInvoice(item);
    case 'google_drive.doc':
    case 'google_drive.sheet':
      return normalizeDriveFile(item);
    case 'gmail.thread':
      return normalizeGmailThread(item);
    default:
      return JSON.stringify(item.payload);
  }
}

function buildRollups(
  provider: IngestionMessage['provider'],
  items: RawItem[],
): ClientIntelligenceRollup[] {
  switch (provider) {
    case 'hubspot':
      return buildHubSpotRollups(items);
    case 'quickbooks':
      return buildQuickBooksRollups(items);
    case 'google_drive':
      return [];
    case 'gmail':
      return [];
  }
}
