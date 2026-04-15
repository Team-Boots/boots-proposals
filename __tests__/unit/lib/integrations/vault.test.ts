import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';

type RpcResult = { data: unknown; error: { message: string } | null };

const rpcMock = vi.fn<(fn: string, args: Record<string, unknown>) => Promise<RpcResult>>();

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    rpc: rpcMock,
    from: vi.fn(),
  })),
}));

vi.mock('@supabase/ssr', () => ({
  createBrowserClient: vi.fn(() => ({ from: vi.fn() })),
  createServerClient: vi.fn(() => ({ from: vi.fn() })),
}));

describe('lib/integrations/vault', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.resetModules();
  });

  describe('storeTokenInVault', () => {
    test('calls vault_store_secret RPC with the token and returns the uuid', async () => {
      const fakeId = '11111111-2222-3333-4444-555555555555';
      rpcMock.mockResolvedValueOnce({ data: fakeId, error: null });

      const { storeTokenInVault } = await import('@/lib/integrations/vault');
      const id = await storeTokenInVault('my-oauth-access-token');

      expect(id).toBe(fakeId);
      expect(rpcMock).toHaveBeenCalledTimes(1);
      expect(rpcMock).toHaveBeenCalledWith('vault_store_secret', {
        secret_value: 'my-oauth-access-token',
        secret_name: null,
      });
    });

    test('passes optional secret name through to the RPC', async () => {
      rpcMock.mockResolvedValueOnce({ data: 'uuid-2', error: null });

      const { storeTokenInVault } = await import('@/lib/integrations/vault');
      await storeTokenInVault('tok', 'hubspot-access:org-abc');

      expect(rpcMock).toHaveBeenCalledWith('vault_store_secret', {
        secret_value: 'tok',
        secret_name: 'hubspot-access:org-abc',
      });
    });

    test('throws when token is empty', async () => {
      const { storeTokenInVault } = await import('@/lib/integrations/vault');
      await expect(storeTokenInVault('')).rejects.toThrow(/non-empty/i);
      expect(rpcMock).not.toHaveBeenCalled();
    });

    test('throws when RPC returns an error', async () => {
      rpcMock.mockResolvedValueOnce({ data: null, error: { message: 'vault offline' } });

      const { storeTokenInVault } = await import('@/lib/integrations/vault');
      await expect(storeTokenInVault('tok')).rejects.toThrow(/vault offline/);
    });

    test('throws when RPC returns no id', async () => {
      rpcMock.mockResolvedValueOnce({ data: null, error: null });

      const { storeTokenInVault } = await import('@/lib/integrations/vault');
      await expect(storeTokenInVault('tok')).rejects.toThrow(/no id/i);
    });

    test('propagates the service-role-key guard from supabaseAdmin', async () => {
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;

      const { storeTokenInVault } = await import('@/lib/integrations/vault');
      await expect(storeTokenInVault('tok')).rejects.toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
    });
  });

  describe('readTokenFromVault', () => {
    test('calls vault_read_secret RPC with the id and returns the plaintext', async () => {
      rpcMock.mockResolvedValueOnce({ data: 'decrypted-plaintext-token', error: null });

      const { readTokenFromVault } = await import('@/lib/integrations/vault');
      const plaintext = await readTokenFromVault('11111111-2222-3333-4444-555555555555');

      expect(plaintext).toBe('decrypted-plaintext-token');
      expect(rpcMock).toHaveBeenCalledWith('vault_read_secret', {
        secret_id: '11111111-2222-3333-4444-555555555555',
      });
    });

    test('throws when vaultId is empty', async () => {
      const { readTokenFromVault } = await import('@/lib/integrations/vault');
      await expect(readTokenFromVault('')).rejects.toThrow(/vaultId/);
      expect(rpcMock).not.toHaveBeenCalled();
    });

    test('throws when RPC returns an error', async () => {
      rpcMock.mockResolvedValueOnce({
        data: null,
        error: { message: 'no secret found for id abc' },
      });

      const { readTokenFromVault } = await import('@/lib/integrations/vault');
      await expect(
        readTokenFromVault('11111111-2222-3333-4444-555555555555'),
      ).rejects.toThrow(/no secret found/);
    });

    test('throws when RPC returns no data', async () => {
      rpcMock.mockResolvedValueOnce({ data: null, error: null });

      const { readTokenFromVault } = await import('@/lib/integrations/vault');
      await expect(
        readTokenFromVault('11111111-2222-3333-4444-555555555555'),
      ).rejects.toThrow(/no plaintext/i);
    });
  });
});
