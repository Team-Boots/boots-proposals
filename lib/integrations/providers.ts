export type ProviderKey = 'hubspot' | 'google_drive' | 'quickbooks' | 'gmail';

export const PROVIDER_KEYS = [
  'hubspot',
  'google_drive',
  'quickbooks',
  'gmail',
] as const satisfies readonly ProviderKey[];

export interface ProviderConfig {
  key: ProviderKey;
  displayName: string;
  authUrl: string;
  tokenUrl: string;
  mcpServerUrl: string;
  scopes: readonly string[];
  clientIdEnv: string;
  clientSecretEnv: string;
  extraAuthParams?: Record<string, string>;
}

export const PROVIDERS: Record<ProviderKey, ProviderConfig> = {
  hubspot: {
    key: 'hubspot',
    displayName: 'HubSpot',
    authUrl: 'https://app.hubspot.com/oauth/authorize',
    tokenUrl: 'https://api.hubapi.com/oauth/v1/token',
    mcpServerUrl: 'https://mcp.hubspot.com/mcp',
    scopes: ['crm.objects.contacts.read', 'crm.objects.deals.read'],
    clientIdEnv: 'HUBSPOT_CLIENT_ID',
    clientSecretEnv: 'HUBSPOT_CLIENT_SECRET',
  },
  google_drive: {
    key: 'google_drive',
    displayName: 'Google Drive',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    mcpServerUrl: 'https://mcp.google.com/drive',
    scopes: ['https://www.googleapis.com/auth/drive.readonly'],
    clientIdEnv: 'GOOGLE_CLIENT_ID',
    clientSecretEnv: 'GOOGLE_CLIENT_SECRET',
    extraAuthParams: { access_type: 'offline', prompt: 'consent' },
  },
  quickbooks: {
    key: 'quickbooks',
    displayName: 'QuickBooks',
    authUrl: 'https://appcenter.intuit.com/connect/oauth2',
    tokenUrl: 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer',
    mcpServerUrl: 'https://mcp.intuit.com/quickbooks',
    scopes: ['com.intuit.quickbooks.accounting'],
    clientIdEnv: 'QUICKBOOKS_CLIENT_ID',
    clientSecretEnv: 'QUICKBOOKS_CLIENT_SECRET',
  },
  gmail: {
    key: 'gmail',
    displayName: 'Gmail',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    mcpServerUrl: 'https://mcp.google.com/gmail',
    scopes: ['https://www.googleapis.com/auth/gmail.readonly'],
    clientIdEnv: 'GMAIL_CLIENT_ID',
    clientSecretEnv: 'GMAIL_CLIENT_SECRET',
    extraAuthParams: { access_type: 'offline', prompt: 'consent' },
  },
};

export function isProviderKey(value: string): value is ProviderKey {
  return (PROVIDER_KEYS as readonly string[]).includes(value);
}

export function getProviderConfig(value: string): ProviderConfig {
  if (!isProviderKey(value)) {
    throw new Error(`[providers] Unknown provider: ${value}`);
  }
  return PROVIDERS[value];
}
