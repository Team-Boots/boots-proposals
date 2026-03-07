import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';

export interface TenantInfo {
  userId: string;
  email: string;
  orgId: string;
  orgName: string;
  storageStatePath: string;
}

export interface TenantPair {
  tenantA: TenantInfo;
  tenantB: TenantInfo;
}

const AUTH_DIR = path.resolve(__dirname, '../.auth');

/**
 * Uses the Supabase service role key to find two users in different orgs
 * and generate auth sessions for each. Saves storage state files that
 * Playwright BrowserContext can load.
 */
export async function setupTenantSessions(): Promise<TenantPair> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. ' +
      'These are required for tenant isolation tests.'
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Find two users in different orgs
  const { data: members, error: membersError } = await supabase
    .from('org_members')
    .select('profile_id, org_id, organizations(name)')
    .limit(50);

  if (membersError || !members || members.length < 2) {
    throw new Error(
      `Cannot find enough org members for isolation test: ${membersError?.message || 'fewer than 2 members found'}`
    );
  }

  // Group by org_id, pick one user from each of two different orgs
  const orgMap = new Map<string, typeof members[0]>();
  for (const m of members) {
    if (!orgMap.has(m.org_id)) {
      orgMap.set(m.org_id, m);
    }
    if (orgMap.size >= 2) break;
  }

  if (orgMap.size < 2) {
    throw new Error('Need at least 2 different organizations for tenant isolation tests');
  }

  const [memberA, memberB] = Array.from(orgMap.values());

  // Get emails for both users
  const { data: userA } = await supabase.auth.admin.getUserById(memberA.profile_id);
  const { data: userB } = await supabase.auth.admin.getUserById(memberB.profile_id);

  if (!userA?.user?.email || !userB?.user?.email) {
    throw new Error('Could not retrieve email for one or both tenant test users');
  }

  // Generate magic link tokens for both users (creates a valid session)
  const [sessionA, sessionB] = await Promise.all([
    generateSessionForUser(supabase, userA.user.email, supabaseUrl),
    generateSessionForUser(supabase, userB.user.email, supabaseUrl),
  ]);

  // Ensure auth directory exists
  fs.mkdirSync(AUTH_DIR, { recursive: true });

  const tenantAPath = path.join(AUTH_DIR, 'tenant-a.json');
  const tenantBPath = path.join(AUTH_DIR, 'tenant-b.json');

  // Build Playwright-compatible storage state with Supabase auth cookies
  const baseURL = process.env.SMOKE_TEST_URL || 'https://boots-proposals.vercel.app';
  const domain = new URL(baseURL).hostname;

  writeStorageState(tenantAPath, sessionA, supabaseUrl, domain);
  writeStorageState(tenantBPath, sessionB, supabaseUrl, domain);

  const orgsA = memberA.organizations as unknown as { name: string } | { name: string }[] | null;
  const orgsB = memberB.organizations as unknown as { name: string } | { name: string }[] | null;
  const orgNameA = (Array.isArray(orgsA) ? orgsA[0]?.name : orgsA?.name) || 'Org A';
  const orgNameB = (Array.isArray(orgsB) ? orgsB[0]?.name : orgsB?.name) || 'Org B';

  return {
    tenantA: {
      userId: memberA.profile_id,
      email: userA.user.email,
      orgId: memberA.org_id,
      orgName: orgNameA,
      storageStatePath: tenantAPath,
    },
    tenantB: {
      userId: memberB.profile_id,
      email: userB.user.email,
      orgId: memberB.org_id,
      orgName: orgNameB,
      storageStatePath: tenantBPath,
    },
  };
}

async function generateSessionForUser(
  supabase: SupabaseClient,
  email: string,
  supabaseUrl: string,
) {
  // Generate a magic link — this gives us a token we can exchange for a session
  const { data, error } = await supabase.auth.admin.generateLink({
    type: 'magiclink',
    email,
  });

  if (error || !data?.properties?.hashed_token) {
    throw new Error(`Failed to generate session for ${email}: ${error?.message}`);
  }

  // Exchange the token for a session by verifying the OTP
  const verifyClient = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: session, error: verifyError } = await verifyClient.auth.verifyOtp({
    token_hash: data.properties.hashed_token,
    type: 'magiclink',
  });

  if (verifyError || !session.session) {
    throw new Error(`Failed to verify OTP for ${email}: ${verifyError?.message}`);
  }

  return session.session;
}

function writeStorageState(
  filePath: string,
  session: { access_token: string; refresh_token: string },
  supabaseUrl: string,
  domain: string,
) {
  // Supabase SSR stores auth in cookies with a specific naming convention
  // The cookie name is based on the Supabase project ref
  const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
  const cookieBase = `sb-${projectRef}-auth-token`;

  // Supabase SSR splits the token across chunked cookies
  const tokenValue = JSON.stringify({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    token_type: 'bearer',
  });

  // Split into chunks of ~3500 chars (cookie size limit)
  const chunks = chunkString(tokenValue, 3500);

  const cookies = chunks.map((chunk, i) => ({
    name: chunks.length === 1 ? cookieBase : `${cookieBase}.${i}`,
    value: chunk,
    domain,
    path: '/',
    httpOnly: false,
    secure: domain !== 'localhost',
    sameSite: 'Lax' as const,
    expires: Math.floor(Date.now() / 1000) + 3600, // 1 hour
  }));

  const storageState = {
    cookies,
    origins: [{
      origin: domain === 'localhost'
        ? `http://${domain}`
        : `https://${domain}`,
      localStorage: [],
    }],
  };

  fs.writeFileSync(filePath, JSON.stringify(storageState, null, 2));
}

function chunkString(str: string, size: number): string[] {
  const chunks: string[] = [];
  for (let i = 0; i < str.length; i += size) {
    chunks.push(str.slice(i, i + size));
  }
  return chunks;
}
