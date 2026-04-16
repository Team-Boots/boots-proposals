export type Provider = 'hubspot' | 'google_drive' | 'quickbooks' | 'gmail';

export interface RawItem {
  externalId: string;
  documentType: string;
  payload: Record<string, unknown>;
  normalizedText: string;
  sourceCreatedAt?: Date;
  sourceUpdatedAt?: Date;
}

export interface McpClient {
  readonly provider: Provider;
  list(method: string, params?: Record<string, unknown>): AsyncGenerator<RawItem>;
}

export interface ClientIntelligenceRollup {
  externalId: string;
  clientName: string;
  industry?: string;
  summary?: string;
  keyFacts: Record<string, unknown>;
  normalizedText: string;
}

export interface ConnectedSourceRow {
  id: string;
  org_id: string;
  provider: Provider;
  display_name: string;
  mcp_server_url: string | null;
  access_token_vault_id: string | null;
  refresh_token_vault_id: string | null;
  token_expires_at: string | null;
  scopes: string[] | null;
  provider_metadata: Record<string, unknown>;
  status: string;
  status_message: string | null;
  last_synced_at: string | null;
}

export interface IngestionMessage {
  source_id: string;
  org_id: string;
  job_id: string;
  job_type: 'full_sync' | 'incremental_sync' | 'manual_refresh' | 'webhook_delta';
  provider: Provider;
}

export interface PgmqMessage {
  msg_id: number;
  read_ct: number;
  enqueued_at: string;
  vt: string;
  message: IngestionMessage;
}

export interface EmbedResponse {
  embeddings: number[][];
  model: string;
  dim: number;
}
