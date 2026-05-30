import { getConfig } from '../config';
import type { McpClient, Provider, ConnectedSourceRow } from './types';
import { FixtureClient } from './fixture-client';
import { HubspotClient } from './clients/hubspot';
import { GoogleDriveClient } from './clients/google-drive';

export function makeMcpClient(
  provider: Provider,
  source: ConnectedSourceRow,
  accessToken: string,
): McpClient {
  const config = getConfig();
  if (config.INTEGRATIONS_USE_FIXTURES) {
    return new FixtureClient(provider);
  }
  if (provider === 'hubspot') {
    return new HubspotClient(source, accessToken);
  }
  if (provider === 'google_drive') {
    return new GoogleDriveClient(source, accessToken);
  }
  throw new Error(`Real MCP client for ${provider} not yet implemented. Set INTEGRATIONS_USE_FIXTURES=true.`);
}
