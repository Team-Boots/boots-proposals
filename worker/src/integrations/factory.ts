import { getConfig } from '../config';
import type { McpClient, Provider, ConnectedSourceRow } from './types';
import { FixtureClient } from './fixture-client';

export function makeMcpClient(
  provider: Provider,
  _source: ConnectedSourceRow,
  _accessToken: string,
): McpClient {
  const config = getConfig();
  if (config.INTEGRATIONS_USE_FIXTURES) {
    return new FixtureClient(provider);
  }
  throw new Error(`Real MCP client for ${provider} not yet implemented. Set INTEGRATIONS_USE_FIXTURES=true.`);
}
