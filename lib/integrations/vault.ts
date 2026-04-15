import { supabaseAdmin } from '@/lib/supabase';

export async function storeTokenInVault(
  token: string,
  name?: string,
): Promise<string> {
  if (!token || token.length === 0) {
    throw new Error('[vault] storeTokenInVault: token must be non-empty');
  }

  const { data, error } = await supabaseAdmin().rpc('vault_store_secret', {
    secret_value: token,
    secret_name: name ?? null,
  });

  if (error) {
    throw new Error(`[vault] storeTokenInVault failed: ${error.message}`);
  }
  if (!data) {
    throw new Error('[vault] storeTokenInVault returned no id');
  }

  return data as string;
}

export async function readTokenFromVault(vaultId: string): Promise<string> {
  if (!vaultId) {
    throw new Error('[vault] readTokenFromVault: vaultId must be provided');
  }

  const { data, error } = await supabaseAdmin().rpc('vault_read_secret', {
    secret_id: vaultId,
  });

  if (error) {
    throw new Error(`[vault] readTokenFromVault failed: ${error.message}`);
  }
  if (!data) {
    throw new Error('[vault] readTokenFromVault returned no plaintext');
  }

  return data as string;
}
