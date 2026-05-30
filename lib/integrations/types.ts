import type { ProviderKey } from './providers';

export type ConnectionStatus =
  | 'not_connected'
  | 'pending'
  | 'active'
  | 'error'
  | 'revoked'
  | 'expired';

export interface ProviderSummary {
  provider: ProviderKey;
  displayName: string;
  status: ConnectionStatus;
  statusMessage: string | null;
  lastSyncedAt: string | null;
  connectedAt: string | null;
  itemsCount: number;
  oauthConfigured: boolean;
  enabled: boolean;
}
