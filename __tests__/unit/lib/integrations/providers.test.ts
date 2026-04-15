import { describe, test, expect } from 'vitest';
import {
  PROVIDERS,
  PROVIDER_KEYS,
  isProviderKey,
  getProviderConfig,
  type ProviderKey,
} from '@/lib/integrations/providers';

describe('lib/integrations/providers', () => {
  test('PROVIDER_KEYS lists exactly the 4 supported providers', () => {
    expect([...PROVIDER_KEYS]).toEqual(['hubspot', 'google_drive', 'quickbooks', 'gmail']);
  });

  test.each(['hubspot', 'google_drive', 'quickbooks', 'gmail'] as const)(
    '%s config has required shape',
    (key: ProviderKey) => {
      const cfg = PROVIDERS[key];
      expect(cfg.key).toBe(key);
      expect(cfg.displayName).toBeTruthy();
      expect(cfg.authUrl).toMatch(/^https:\/\//);
      expect(cfg.tokenUrl).toMatch(/^https:\/\//);
      expect(cfg.mcpServerUrl).toMatch(/^https:\/\//);
      expect(cfg.scopes.length).toBeGreaterThan(0);
      expect(cfg.clientIdEnv).toMatch(/_CLIENT_ID$/);
      expect(cfg.clientSecretEnv).toMatch(/_CLIENT_SECRET$/);
    },
  );

  test('isProviderKey narrows known keys', () => {
    expect(isProviderKey('hubspot')).toBe(true);
    expect(isProviderKey('google_drive')).toBe(true);
    expect(isProviderKey('quickbooks')).toBe(true);
    expect(isProviderKey('gmail')).toBe(true);
  });

  test('isProviderKey rejects unknown keys', () => {
    expect(isProviderKey('slack')).toBe(false);
    expect(isProviderKey('')).toBe(false);
    expect(isProviderKey('HUBSPOT')).toBe(false); // case-sensitive
  });

  test('getProviderConfig returns config for known keys', () => {
    expect(getProviderConfig('hubspot').key).toBe('hubspot');
    expect(getProviderConfig('gmail').displayName).toBe('Gmail');
  });

  test('getProviderConfig throws on unknown keys', () => {
    expect(() => getProviderConfig('slack')).toThrow(/Unknown provider/);
    expect(() => getProviderConfig('')).toThrow(/Unknown provider/);
  });
});
