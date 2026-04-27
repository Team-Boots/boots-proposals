# Integrations Smoke Test Runbook

Manual end-to-end test for OAuth + ingestion + proposal generation per provider. Run against Vercel **Preview** before promoting env vars to Production.

> Status: HubSpot section complete (Phase 2). Drive / QuickBooks / Gmail sections will be added as their phases land.

---

## HubSpot

### 1. Prerequisites

- HubSpot developer portal account with an app configured at <https://developers.hubspot.com>.
- Redirect URI in the HubSpot app set to `${NEXT_PUBLIC_APP_URL}/api/integrations/hubspot/callback` for the environment under test (Preview first).
- App scopes configured (must match `lib/integrations/providers.ts`):
  - `crm.objects.contacts.read`
  - `crm.objects.companies.read`
  - `crm.objects.deals.read`
- **Vercel env vars** (Preview, then Production after smoke pass):
  - `HUBSPOT_CLIENT_ID`
  - `HUBSPOT_CLIENT_SECRET`
  - `INTEGRATIONS_HUBSPOT_ENABLED=true`
- **Fly.io worker secrets** (`fly secrets list -a boots-proposal-worker`):
  - `HUBSPOT_CLIENT_ID`
  - `HUBSPOT_CLIENT_SECRET`
  - `BOOTS_BRAIN_URL`
  - `BRAIN_API_SECRET`
  - `INTEGRATIONS_USE_FIXTURES` is unset or `false` (default).
- Worker deployed and healthy: `fly status -a boots-proposal-worker` and `fly logs -a boots-proposal-worker`.

### 2. OAuth connect

1. Sign in to the app under test as an org owner or admin (Connect requires `admin`/`owner` per PR #223).
2. Navigate to `/settings/integrations`.
3. Click **Connect** on the HubSpot card.
4. Authorize in the HubSpot consent screen.
5. Confirm redirect lands on `/settings/integrations` with a success state and the card now shows a Disconnect button.

Verification SQL (run in Supabase SQL editor against the env under test):

```sql
SELECT id, provider, status, last_synced_at, created_at
FROM connected_sources
WHERE org_id = '<your-org-id>'
  AND provider = 'hubspot'
  AND deleted_at IS NULL;
-- Expected: one row, status = 'active' (or 'pending' until first sync completes)
```

### 3. First sync

The OAuth callback enqueues a `full_sync` job on pgmq. The Fly.io worker should pick it up within `INGESTION_POLL_INTERVAL_MS` (default 5s).

Tail the worker:

```bash
fly logs -a boots-proposal-worker
```

Expected log lines: `Token needs refresh` (only if access token already expired), then job state transitions to `running` → `completed`.

Verification SQL:

```sql
SELECT id, status, items_total, items_succeeded, items_failed, error_message, completed_at
FROM ingestion_jobs
WHERE org_id = '<your-org-id>'
ORDER BY created_at DESC
LIMIT 3;
-- Expected: status = 'completed', items_failed = 0
```

```sql
SELECT document_type, count(*)
FROM source_documents
WHERE org_id = '<your-org-id>'
GROUP BY document_type;
-- Expected: rows for hubspot.contact, hubspot.company, hubspot.deal
```

```sql
SELECT client_name, source_id, created_at
FROM client_intelligence
WHERE org_id = '<your-org-id>'
  AND source_id IS NOT NULL
LIMIT 10;
-- Expected: one row per HubSpot company with source_id populated
```

### 4. Proposal generation

Create a new proposal in the app for a client whose name matches a HubSpot company name from step 3. After generation completes, query attribution:

```sql
SELECT sa.agent_role, sa.section_name, ci.client_name, cs.provider
FROM source_attribution sa
JOIN client_intelligence ci ON ci.id = sa.client_intelligence_id
JOIN connected_sources cs ON cs.id = ci.source_id
WHERE sa.proposal_id = '<proposal-id>';
-- Expected (after Step 9 / Phase 3 ships): rows showing HubSpot data was attributed
-- Note: pre-Step-9, this query returns 0 rows even on a successful proposal
```

### 5. Token refresh

1. Note the current `token_expires_at` for the HubSpot row in `connected_sources`.
2. Manually backdate it via Supabase SQL:
   ```sql
   UPDATE connected_sources
   SET token_expires_at = '2000-01-01T00:00:00Z'
   WHERE org_id = '<your-org-id>'
     AND provider = 'hubspot';
   ```
3. Trigger a manual refresh (re-enqueue from the UI or insert a pgmq message manually).
4. Watch worker logs for `Token needs refresh` followed by a successful sync.
5. Verify new `token_expires_at` is in the future and no Sentry errors fired.

### 6. Error path — revoked token

1. In HubSpot developer portal, revoke the connected app's access for your test account (User → Connected Apps → Disconnect).
2. Trigger a manual sync.
3. Expected:
   - `connected_sources.status = 'error'`
   - `status_message` contains `refresh_token_invalid` (see `worker/src/integrations/token-refresh.ts:108-116`).
   - `/settings/integrations` shows an error badge and a Disconnect button so the user can reconnect.

### 7. Failure modes — quick reference

| Symptom in UI | Root cause | Fix |
|---|---|---|
| HubSpot card shows "Coming soon" | `INTEGRATIONS_HUBSPOT_ENABLED` not `'true'` in this env | Set the env var in Vercel for the matching environment |
| Connect button greyed with "OAuth not configured" | `HUBSPOT_CLIENT_ID` or `HUBSPOT_CLIENT_SECRET` missing in Vercel | Set both in Vercel env, redeploy |
| Connect succeeds, status stays `pending` | Worker hasn't picked up the job, or callback didn't enqueue | `fly logs -a boots-proposal-worker`; check `ingestion_jobs` for the row |
| `ingestion_jobs.status='failed'` with `403` in error_message | Missing `crm.objects.companies.read` scope on HubSpot app | Add scope in HubSpot app, disconnect, reconnect |
| `ingestion_jobs.status='failed'` with brain URL error | Worker missing `BOOTS_BRAIN_URL` / `BRAIN_API_SECRET` | `fly secrets set` both, restart worker |
| `source_documents` empty after sync | Real client returned 0 results, or wrong scopes | Confirm test HubSpot account actually has contacts/companies/deals |
| `client_intelligence` empty but documents exist | Companies have no `name` property on payload | Check raw payloads in `source_documents.payload` |
| `connected_sources.status='error'` after refresh | `refresh_token` rejected (user revoked or HubSpot rotated) | User must Disconnect → Connect again |

### 8. After smoke passes

Promote env vars to Production:

```
INTEGRATIONS_HUBSPOT_ENABLED=true
HUBSPOT_CLIENT_ID=…
HUBSPOT_CLIENT_SECRET=…
```

Add the production redirect URI to the HubSpot app. Repeat steps 2–6 against Production with a real customer account once.

---

## Google Drive

_Not yet implemented — see Phase 4 in `docs/plans/PRD-integrations-steps8to10.md`._

## QuickBooks

_Not yet implemented — see Phase 5._

## Gmail

_Not yet implemented — see Phase 6._
