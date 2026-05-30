# Damara's Playbook

Your personal ops manual for working with the Boots Proposal System and the agent team.
This is your source of truth. When in doubt, come back here.

_____________________________________________________________________________
# updated 05-01-26

## Table `agent_runs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `proposal_id` | `uuid` |  Nullable |
| `status` | `text` |  |
| `current_step` | `text` |  Nullable |
| `needs_human_review` | `bool` |  |
| `internal_log` | `jsonb` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `cached_writer_output` | `jsonb` |  Nullable |
| `failed_step` | `text` |  Nullable |
| `resume_from` | `text` |  Nullable |
| `strategy_output` | `jsonb` |  Nullable |
| `approved_strategy` | `jsonb` |  Nullable |

## Table `agents`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `name` | `text` |  |
| `slug` | `text` |  |
| `description` | `text` |  Nullable |
| `type` | `text` |  |
| `status` | `text` |  |
| `icon` | `text` |  Nullable |
| `config` | `jsonb` |  Nullable |
| `infrastructure` | `text` |  Nullable |
| `domain` | `text` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |

## Table `audit_log`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  Nullable |
| `user_id` | `uuid` |  Nullable |
| `action` | `text` |  |
| `resource_type` | `text` |  Nullable |
| `resource_id` | `uuid` |  Nullable |
| `metadata` | `jsonb` |  Nullable |
| `ip_address` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |
| `actor_scope` | `text` |  |
| `user_agent` | `text` |  Nullable |
| `session_id` | `text` |  Nullable |

## Table `cc_assets`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `name` | `text` |  |
| `category` | `text` |  |
| `storage_path` | `text` |  |
| `file_type` | `text` |  |
| `file_size` | `int8` |  |
| `notes` | `text` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `tags` | `text` |  |

## Table `cc_brand_colors`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `name` | `text` |  |
| `hex` | `text` |  |
| `sort_order` | `int4` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |

## Table `cc_campaigns`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `name` | `text` |  |
| `status` | `text` |  |
| `channel` | `text` |  |
| `start_date` | `date` |  Nullable |
| `end_date` | `date` |  Nullable |
| `notes` | `text` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `cc_clients`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `name` | `text` |  |
| `email` | `text` |  |
| `phone` | `text` |  |
| `company` | `text` |  |
| `product_line` | `text` |  |
| `status` | `text` |  |
| `notes` | `text` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `cc_notes`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `title` | `text` |  |
| `body` | `text` |  |
| `color` | `text` |  |
| `pinned` | `bool` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `cc_playbooks`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `title` | `text` |  |
| `description` | `text` |  |
| `icon` | `text` |  |
| `badge` | `text` |  |
| `color` | `text` |  |
| `storage_path` | `text` |  |
| `file_size` | `int8` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `cc_products`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `name` | `text` |  |
| `slug` | `text` |  Unique |
| `status` | `text` |  |
| `url` | `text` |  |
| `description` | `text` |  |
| `notes` | `text` |  |
| `sort_order` | `int4` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `cc_projects`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `name` | `text` |  |
| `status` | `text` |  |
| `description` | `text` |  |
| `notes` | `text` |  |
| `color` | `text` |  |
| `sort_order` | `int4` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `cc_social_links`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `name` | `text` |  |
| `url` | `text` |  |
| `platform` | `text` |  |
| `notes` | `text` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |

## Table `cc_tasks`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `title` | `text` |  |
| `notes` | `text` |  |
| `status` | `text` |  |
| `due_date` | `date` |  Nullable |
| `sort_order` | `int4` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `client_intelligence`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `client_id` | `uuid` |  Nullable |
| `client_name` | `text` |  |
| `psychographics` | `jsonb` |  Nullable |
| `deal_history` | `jsonb` |  Nullable |
| `embedding` | `vector` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `source_id` | `uuid` |  Nullable |
| `external_id` | `text` |  Nullable |
| `source_document_id` | `uuid` |  Nullable |

## Table `client_intel_findings`

Spine-2 — LLM-extracted findings staged for per-finding HITL approval. Approved findings flow to `client_memory`. RLS inherits org via `intel_run_id` join to `client_intel_runs`.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `intel_run_id` | `uuid` | FK → client_intel_runs(id) ON DELETE CASCADE |
| `category` | `text` | CHECK: company_profile, pain_signal, voice, buying_context, opportunity_fit, risk, missing_info |
| `finding` | `text` |  |
| `evidence` | `text` |  Nullable |
| `confidence` | `numeric` | default 0 |
| `is_inferred` | `bool` | default false |
| `approved_at` | `timestamptz` |  Nullable |
| `approved_by` | `uuid` |  Nullable, FK → auth.users(id) ON DELETE SET NULL |
| `rejected_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `client_intel_runs`

Spine-2 — tracks each client-intel pipeline run (collect → extract → apply pack → score → HITL → write memory). Replaces the previous plan to extend `agent_runs` with `client_id`. `agent_runs` is frozen as proposal-only.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` | FK → organizations(id) ON DELETE CASCADE |
| `client_id` | `uuid` |  Nullable, FK → clients(id) ON DELETE CASCADE |
| `proposal_id` | `uuid` |  Nullable, FK → proposals(id) ON DELETE SET NULL |
| `status` | `text` | default 'pending'; CHECK: pending, collecting, extracting, applying_pack, scoring, awaiting_review, writing_memory, complete, failed |
| `source_mode` | `text` |  |
| `confidence` | `numeric` | default 0 |
| `requires_approval` | `bool` | default true |
| `approved_at` | `timestamptz` |  Nullable |
| `approved_by` | `uuid` |  Nullable, FK → auth.users(id) ON DELETE SET NULL |
| `error_text` | `text` |  Nullable; failure reason populated when `status='failed'` (handler throw or user cancel) |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `client_intel_sources`

Spine-2 — raw input sources fed into a `client_intel_run` (meeting notes, uploads, web pages, prospect_intelligence ingests). RLS inherits org via `intel_run_id` join.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `intel_run_id` | `uuid` | FK → client_intel_runs(id) ON DELETE CASCADE |
| `source_type` | `text` | CHECK: meeting_notes, uploaded_doc, website, linkedin, google_business, crm, manual_entry, past_proposal, prospect_research |
| `source_url` | `text` |  Nullable |
| `source_title` | `text` |  Nullable |
| `raw_text` | `text` |  Nullable |
| `trust_level` | `text` | default 'medium'; CHECK: high, medium, low |
| `fetched_at` | `timestamptz` |  |

## Table `client_memory`

Spine-2 — approved truth layer. Only HITL-approved findings land here. `ClientIntelSection` reads from this table. INSERT is service-role only (no INSERT policy); SELECT/UPDATE allowed for org members; DELETE requires `has_role('member')`.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` | FK → organizations(id) ON DELETE CASCADE |
| `client_id` | `uuid` | FK → clients(id) ON DELETE CASCADE |
| `memory_type` | `text` |  |
| `label` | `text` |  |
| `value` | `jsonb` |  |
| `source_intel_finding_id` | `uuid` |  Nullable, FK → client_intel_findings(id) ON DELETE SET NULL |
| `approved_at` | `timestamptz` | default now() |
| `approved_by` | `uuid` | FK → auth.users(id) |
| `created_at` | `timestamptz` |  |

## Table `client_quotes`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `client_id` | `uuid` |  Nullable |
| `status` | `text` |  |
| `quote_type` | `text` |  |
| `service` | `text` |  Nullable |
| `service_description` | `text` |  Nullable |
| `discounted_quote` | `numeric` |  Nullable |
| `deposit_paid` | `bool` |  |
| `photo_path` | `text` |  Nullable |
| `signature_path` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `clients`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `location` | `text` |  Nullable |
| `email` | `text` |  Nullable |
| `phone` | `text` |  Nullable |
| `service_category` | `text` |  Nullable |
| `notes` | `text` |  Nullable |
| `status` | `text` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `org_id` | `uuid` |  |
| `website_url` | `text` |  Nullable |
| `type` | `text` |  |
| `company` | `text` |  Nullable |
| `prospect` | `boolean` | NOT NULL DEFAULT false. TRUE = auto-created by Upload Docs extract_deal_brief before a human confirmed the client. Filtered index `clients_org_prospect_idx (org_id) WHERE prospect = true`. (Migration `20260508000000`.) |

## Table `connected_sources`

Integration connections per organization. One row per connected provider (HubSpot, Drive, QuickBooks, Gmail).

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `connected_by` | `uuid` |  |
| `provider` | `text` |  |
| `display_name` | `text` |  |
| `token_expires_at` | `timestamptz` |  Nullable |
| `scopes` | `_text` |  Nullable |
| `provider_metadata` | `jsonb` |  |
| `status` | `text` |  |
| `status_message` | `text` |  Nullable |
| `last_synced_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `mcp_server_url` | `text` |  Nullable |
| `access_token_vault_id` | `uuid` |  Nullable |
| `refresh_token_vault_id` | `uuid` |  Nullable |
| `oauth_state` | `text` |  Nullable |

## Table `contracts`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `client_id` | `uuid` |  Nullable |
| `proposal_id` | `uuid` |  Nullable |
| `title` | `text` |  |
| `status` | `text` |  |
| `effective_date` | `text` |  Nullable |
| `project_name` | `text` |  |
| `client_name` | `text` |  |
| `provider_name` | `text` |  |
| `scope_description` | `text` |  |
| `payment_deposit` | `text` |  |
| `payment_prototype` | `text` |  |
| `payment_final` | `text` |  |
| `payment_methods` | `text` |  |
| `late_fee_terms` | `text` |  |
| `ip_option` | `text` |  |
| `ip_details` | `text` |  |
| `revision_rounds` | `int4` |  |
| `revision_rate` | `text` |  |
| `timeline_days` | `text` |  |
| `prototype_review_days` | `int4` |  |
| `maintenance_tier` | `text` |  |
| `maintenance_rate` | `text` |  |
| `confidentiality_years` | `int4` |  |
| `termination_notice_days` | `int4` |  |
| `governing_state` | `text` |  |
| `total_value` | `text` |  |
| `notes` | `text` |  |
| `signed_date` | `text` |  Nullable |
| `slug` | `text` |  Nullable Unique |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `scope_deliverables` | `jsonb` |  |
| `org_id` | `uuid` |  |
| `published_branding` | `jsonb` |  Nullable |
| `template_id` | `uuid` |  Nullable |
| `effective_on` | `date` |  Nullable |
| `signed_on` | `date` |  Nullable |
| `total_value_amount` | `numeric` |  Nullable |

## Table `deposits`

Tracks each buyer-side Stripe PaymentIntent attempt for a proposal. Created in migration `20260512000000_add_deposit_capture.sql` (PR D). Written exclusively by service-role code paths: `POST /api/public/proposals/[slug]/pay-deposit` (creates / resumes the PI) and the `payment_intent.{succeeded,processing,payment_failed}` webhook handlers (advance the lifecycle). RLS allows authenticated org members to read their org's deposits; INSERT/UPDATE/DELETE policies are intentionally absent — only service role writes.

The `unique (proposal_id)` constraint enforces one active deposit row per proposal — the retry/resume path UPDATEs that row in place rather than creating a second row, which keeps reconciliation simple. Money lives on the platform Stripe account; `transfer_data.destination = organizations.stripe_account_id` routes it to the seller (destination charge), so `event.account` is undefined on the webhook for these events — routing is via `metadata.proposal_id`.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary, default `gen_random_uuid()` |
| `org_id` | `uuid` | NOT NULL, FK `organizations(id) ON DELETE CASCADE` |
| `proposal_id` | `uuid` | NOT NULL, FK `proposals(id) ON DELETE CASCADE`, UNIQUE (one row per proposal) |
| `stripe_payment_intent_id` | `text` | NOT NULL UNIQUE. Platform-side PI id (destination charge). |
| `amount_cents` | `int4` | NOT NULL, CHECK ≥ 50 (Stripe USD card minimum). |
| `currency` | `text` | NOT NULL DEFAULT `'usd'`. |
| `status` | `text` | NOT NULL DEFAULT `'pending'`. Values mirror Stripe PI lifecycle: `pending`/`processing`/`succeeded`/`failed`/`cancelled`. Unconstrained text so future Stripe-side additions don't break webhook ingestion. |
| `payment_method` | `text` | Nullable. e.g. `card`, `us_bank_account`, `link`. Set by webhook from `pi.payment_method.type`. |
| `application_fee_cents` | `int4` | Nullable. Reserved for a future Boots platform fee. PR D omits `application_fee_amount` from the PaymentIntent (no fee). |
| `buyer_email` | `text` | Nullable. From the public Pay route's request body; Stripe sends the receipt here. |
| `paid_at` | `timestamptz` | Nullable. Set when `payment_intent.succeeded` fires. |
| `failure_code` | `text` | Nullable. From `pi.last_payment_error.code` on `payment_failed`. |
| `failure_message` | `text` | Nullable. From `pi.last_payment_error.message`. |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()`. |
| `updated_at` | `timestamptz` | NOT NULL DEFAULT `now()`, auto-touched by `set_updated_at` trigger. |

## Table `ingestion_jobs`

Sync run history for connected_sources. One row per ingestion attempt.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `source_id` | `uuid` |  |
| `job_type` | `text` |  |
| `status` | `text` |  |
| `items_total` | `int4` |  Nullable |
| `items_processed` | `int4` |  |
| `items_succeeded` | `int4` |  |
| `items_failed` | `int4` |  |
| `error_message` | `text` |  Nullable |
| `error_details` | `jsonb` |  Nullable |
| `started_at` | `timestamptz` |  Nullable |
| `completed_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `invite_codes`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `code` | `text` |  Unique |
| `created_at` | `timestamptz` |  Nullable |
| `used_at` | `timestamptz` |  Nullable |
| `used_by` | `uuid` |  Nullable |
| `expires_at` | `timestamptz` |  Nullable |
| `notes` | `text` |  Nullable |
| `used_by_email` | `text` |  Nullable |

## Table `invoices`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `stripe_invoice_id` | `text` |  Nullable Unique |
| `amount_cents` | `int4` |  |
| `currency` | `text` |  |
| `status` | `text` |  |
| `invoice_url` | `text` |  Nullable |
| `period_start` | `timestamptz` |  Nullable |
| `period_end` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `subscription_id` | `uuid` |  Nullable |
| `contract_id` | `uuid` |  Nullable |
| `proposal_id` | `uuid` |  Nullable |

## Table `jobs`

`job_type` CHECK accepts: `generate_proposal`, `parse_readme`, `extract_text`, `generate_contract`, `collect_sources`, `extract_intel`, `apply_industry_pack`, `score_intel`, `await_human_review`, `write_memory`, `extract_deal_brief`. The `claim_next_job(p_job_types text[])` RPC defaults to claiming `generate_proposal`, `parse_readme`, the 6 client-intel types, and `extract_deal_brief`; `extract_text` and `generate_contract` are not in the default array (preexisting condition — investigate before adding). `extract_deal_brief` (Upload Docs PR 2, migration `20260506000000`) parses uploaded files referenced by `proposal_uploads(org_id, upload_session_id)` and writes the structured Deal Brief to `jobs.result.brief`. PR 3 will copy the approved brief into `proposal_context.answers` when it creates the proposals row.

Worker handlers may emit per-step progress narration to the `job_events` table (see that section). Web subscribes via Supabase Realtime through `lib/jobs/useJobEvents.ts`.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `created_by` | `uuid` |  |
| `job_type` | `text` |  |
| `status` | `text` |  |
| `payload` | `jsonb` |  |
| `result` | `jsonb` |  Nullable |
| `error` | `text` |  Nullable |
| `estimated_tokens` | `int4` |  Nullable |
| `actual_tokens` | `int4` |  Nullable |
| `estimated_cost_cents` | `int4` |  Nullable |
| `actual_cost_cents` | `int4` |  Nullable |
| `claimed_at` | `timestamptz` |  Nullable |
| `completed_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `error_code` | `text` |  Nullable |
| `retry_count` | `int4` |  Nullable |
| `max_retries` | `int4` |  Nullable |

## Table `job_events`

Append-only worker progress events. Web subscribes via Supabase Realtime to render live agent narration in `/proposals/new/upload` Step 2 (`lib/jobs/useJobEvents.ts`); worker-side helper at `worker/src/lib/emit-progress.ts`. `org_id` is denormalized so the SELECT RLS predicate stays a simple equality check (Realtime evaluates RLS as a server-side filter on every broadcast row — a subquery via `jobs` would slow that path). Service-role-only INSERT (no policy); SELECT scoped to org members. Published on `supabase_realtime`; `REPLICA IDENTITY FULL` so future UPDATE/DELETE broadcasts can still evaluate RLS. Added in migration `20260507000000_add_job_events`.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary, default `gen_random_uuid()` |
| `job_id` | `uuid` | NOT NULL, FK → `jobs(id)` ON DELETE CASCADE |
| `org_id` | `uuid` | NOT NULL, FK → `organizations(id)` ON DELETE CASCADE — denormalized for RLS |
| `agent` | `text` | NOT NULL — persona key (e.g. `boots`, `researcher_extract`, `strategist_extract`, `reviewer_extract`) |
| `message` | `text` | NOT NULL — short narration string shown in the agent feed |
| `evidence` | `text` | Nullable — optional supporting detail (skipped filenames, error excerpt) |
| `created_at` | `timestamptz` | NOT NULL, default `now()` |

### Indexes

- `job_events_job_id_created_at_idx` on `(job_id, created_at)` — covers backfill SELECT and Realtime per-row filter
- `job_events_org_id_idx` on `(org_id)` — RLS lookup

### RLS

`job_events_select_org_member`: SELECT where `org_id = active_org_id()`. No INSERT/UPDATE/DELETE policies — service_role bypasses RLS, all other writers are blocked. Mirrors the `client_memory` pattern.

## Table `md_files`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `filename` | `text` |  |
| `display_name` | `text` |  |
| `content` | `text` |  Nullable |
| `file_size` | `int4` |  Nullable |
| `tags` | `_text` |  Nullable |
| `category` | `text` |  Nullable |
| `linked_agent_id` | `uuid` |  Nullable |
| `storage_path` | `text` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |

## Table `org_brain`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `content_type` | `text` |  |
| `content_text` | `text` |  |
| `embedding` | `vector` |  Nullable |
| `metadata` | `jsonb` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `source_id` | `uuid` |  Nullable |
| `external_id` | `text` |  Nullable |
| `updated_at` | `timestamptz` |  |

## Table `org_brain_section_reviews`

Per-org, per-content-type "user has reviewed this brain section" state. Drives Ready vs Needs review pill on /brain.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `org_id` | `uuid` | Primary |
| `content_type` | `text` | Primary |
| `reviewed_at` | `timestamptz` |  |
| `reviewed_by` | `uuid` |  Nullable |

## Table `org_members`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `profile_id` | `uuid` |  |
| `role` | `text` |  |
| `invited_by` | `uuid` |  Nullable |
| `invited_at` | `timestamptz` |  |
| `accepted_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `organizations`

Three concurrent Stripe relationships sit on this table — keep them straight:

- `stripe_customer_id` + `stripe_subscription_id` — the org as a **Boots SaaS subscriber** (paying us $29/$59 via the existing billing flow). Set by `app/api/billing/checkout/route.ts` and the `checkout.session.completed` / `customer.subscription.deleted` webhook handlers.
- `stripe_account_id` + `stripe_account_status` — the org as a **Connect merchant** (collecting buyer deposits in their own connected account). Added in migration `20260511000000_add_org_stripe_connect.sql` (PR B-prime). Set by the OAuth round-trip at `/api/settings/stripe/connect` + `/api/settings/stripe/return` and the `account.updated` webhook handler. Account is created via Accounts v2 (`POST /v2/core/accounts`) with `dashboard='full'` (sellers get their own Stripe dashboard for payouts/disputes/refunds/tax docs — matches Stripe's recommended platform default), `defaults.responsibilities.fees_collector='stripe'` (Stripe debits the connected account for fees), `defaults.responsibilities.losses_collector='stripe'` (Stripe takes fraud risk). `requirements_collector` is auto-derived from those two and is not settable.
- The seven `deposit_*` / `balance_due_trigger` / `accepted_payment_methods` / `pass_surcharge_to_buyer` / `tax_mode` columns were added in migration `20260510000000_add_org_payment_settings.sql` (PR B). They are the org-level configuration layer that PR D (deposit capture, per `docs/architecture/04-deposit-capture-prd.md`) reads from at the buyer Pay step. Per-proposal override is allowed and lives on the proposal editor in a future PR.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `slug` | `text` |  Unique |
| `branding` | `jsonb` |  |
| `custom_domain` | `text` |  Nullable Unique |
| `plan` | `text` |  |
| `max_members` | `int4` |  |
| `max_proposals` | `int4` |  |
| `max_contracts` | `int4` |  |
| `stripe_customer_id` | `text` |  Nullable Unique. Org-as-subscriber (Boots billing). |
| `stripe_subscription_id` | `text` |  Nullable Unique. Org-as-subscriber (Boots billing). |
| `stripe_account_id` | `text` |  Nullable Unique. Org-as-merchant (Connect). v2 account ID (`acct_*`). |
| `stripe_account_status` | `text` |  Nullable. Org-as-merchant lifecycle (`pending`/`restricted`/`enabled`/`disabled`); Stripe-defined values, not constrained. |
| `status` | `text` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `ai_enabled` | `bool` |  |
| `completed_onboarding` | `bool` |  |
| `chatbot_instructions` | `text` |  Nullable |
| `is_test` | `bool` |  |
| `website_url` | `text` |  Nullable |
| `intelligence_source` | `text` |  Nullable |
| `deposit_policy_type` | `text` | NOT NULL DEFAULT `'percentage'`, CHECK IN (`'percentage'`,`'fixed'`,`'milestone'`,`'none'`) |
| `deposit_default_percent` | `int4` | Nullable, CHECK 0–100 |
| `deposit_default_fixed_cents` | `int4` | Nullable, CHECK ≥ 0 |
| `balance_due_trigger` | `text` | NOT NULL DEFAULT `'project_launch'`, CHECK IN (`'project_launch'`,`'on_signature'`,`'milestone'`,`'net_terms'`) |
| `accepted_payment_methods` | `jsonb` | NOT NULL DEFAULT `["card","ach","wallet"]`. Allowed codes: `card`, `ach`, `wallet`, `wire`, `pay_in_4` |
| `pass_surcharge_to_buyer` | `bool` | NOT NULL DEFAULT `false` |
| `tax_mode` | `text` | NOT NULL DEFAULT `'stripe_tax'`, CHECK IN (`'stripe_tax'`,`'manual'`,`'none'`) |

## Table `page_views`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `document_type` | `text` |  |
| `document_id` | `uuid` |  |
| `slug` | `text` |  |
| `viewer_ip` | `text` |  Nullable |
| `user_agent` | `text` |  Nullable |
| `referrer` | `text` |  Nullable |
| `viewed_at` | `timestamptz` |  Nullable |
| `org_id` | `uuid` |  |
| `duration_seconds` | `int4` |  Nullable |
| `sections_viewed` | `jsonb` |  Nullable |
| `device_type` | `text` |  Nullable |
| `country` | `text` |  Nullable |

## Table `pipeline_runs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `title` | `text` |  |
| `description` | `text` |  Nullable |
| `current_stage` | `int4` |  Nullable |
| `status` | `text` |  Nullable |
| `stages` | `jsonb` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |

## Table `profiles`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `full_name` | `text` |  |
| `avatar_url` | `text` |  Nullable |
| `active_org_id` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `completed_welcome_tour` | `bool` |  |

## Table `proposal_context`

Chat context answers collected during Boots AI wizard, used to pre-populate proposal editor sections. `proposal_id` is **NOT NULL** (FK → `proposals(id)`) — every context row must point at an existing proposal. Upload Docs PR 2 stashes the extracted Deal Brief in `jobs.result.brief` rather than here; PR 3 copies it into `proposal_context.answers` at the moment it creates the proposals row.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `proposal_id` | `uuid` |  |
| `org_id` | `uuid` |  |
| `answers` | `jsonb` |  |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |

## Table `proposal_uploads`

File metadata for documents dropped on `/proposals/new/upload`. The actual bytes live in the `client-assets` Supabase Storage bucket at `{org_id}/proposals/{upload_session_id}/{filename}` — `org_id` MUST be the first folder segment to satisfy bucket RLS (set in migration `20260428000001`). `proposal_id` is nullable; PR 3 wires it after the user approves a Deal Brief and a real `proposals` row is created. Added in migration `20260505000000_add_proposal_uploads`.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary, default `gen_random_uuid()` |
| `org_id` | `uuid` | NOT NULL, FK → `organizations(id)` ON DELETE CASCADE |
| `proposal_id` | `uuid` | Nullable, FK → `proposals(id)` ON DELETE SET NULL |
| `upload_session_id` | `uuid` | NOT NULL — client-generated; groups files dropped together |
| `storage_key` | `text` | NOT NULL — bucket-relative path, must begin with `{org_id}/` |
| `filename` | `text` | NOT NULL |
| `mime_type` | `text` | NOT NULL |
| `byte_size` | `bigint` | NOT NULL, CHECK `> 0 AND <= 26214400` (25 MB) |
| `created_by` | `uuid` | NOT NULL, FK → `auth.users(id)` ON DELETE RESTRICT |
| `created_at` | `timestamptz` | NOT NULL, default `now()` |

### Indexes

- `proposal_uploads_org_session_idx` on `(org_id, upload_session_id)`
- `proposal_uploads_org_proposal_idx` on `(org_id, proposal_id)` WHERE `proposal_id IS NOT NULL`

### RLS

Mirrors the `clients` pattern: SELECT is org-only; INSERT/UPDATE/DELETE additionally require `has_role('member')` to block viewer-tier users from uploading.

## Table `proposal_versions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `proposal_id` | `uuid` |  |
| `org_id` | `uuid` |  |
| `version_number` | `int4` |  |
| `data` | `jsonb` |  |
| `saved_by` | `uuid` |  Nullable |
| `save_type` | `text` |  |
| `created_at` | `timestamptz` |  Nullable |

## Table `proposals`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `slug` | `text` |  Nullable Unique |
| `status` | `text` |  |
| `project_name` | `text` |  |
| `client_name` | `text` |  |
| `subtitle` | `text` |  |
| `prepared_for` | `text` |  |
| `cover_footer_text` | `text` |  |
| `date` | `text` |  |
| `version` | `text` |  |
| `executive_summary` | `jsonb` |  |
| `problem_section` | `jsonb` |  |
| `features` | `jsonb` |  |
| `architecture` | `jsonb` |  |
| `tech_stack` | `jsonb` |  |
| `timeline` | `jsonb` |  |
| `pricing` | `jsonb` |  |
| `about_section` | `jsonb` |  |
| `next_steps` | `jsonb` |  |
| `comparison` | `jsonb` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `client_id` | `uuid` |  Nullable |
| `images` | `jsonb` |  Nullable |
| `document_url` | `text` |  Nullable |
| `org_id` | `uuid` |  |
| `auto_saved_at` | `timestamptz` |  Nullable |
| `brain_status` | `text` |  Nullable |
| `requirements_context` | `text` |  Nullable |
| `generated_by_brain` | `bool` |  Nullable |
| `needs_human_review` | `bool` |  Nullable |
| `deal_outcome` | `text` |  Nullable |
| `website_url` | `text` |  Nullable |
| `published_branding` | `jsonb` |  Nullable |
| `template_id` | `uuid` |  Nullable |
| `sections_included` | `jsonb` |  Nullable |
| `template_labels` | `jsonb` |  Nullable |
| `proposal_date` | `date` |  Nullable |
| `is_rfp` | `boolean` | NOT NULL DEFAULT false. TRUE gates the Compliance Matrix sidebar card on `/proposals/[id]` and signals that `rfp_requirements` rows should exist for this proposal. (Migration `20260509000000`.) |
| `signed_at` | `timestamptz` | Nullable. Server timestamp of buyer signature confirmation via `POST /api/public/proposals/[slug]/sign`. Once set, the public sign endpoint refuses overwrite (409) so the canonical signature is never replaced. (Migration `20260509000000`.) |
| `signature_path` | `text` | Nullable. Storage path within the `client-assets` bucket: `{org_id}/proposals/{proposal_id}/signatures/{uuid}.png`. Paired with `signed_at`. (Migration `20260509000000`.) |
| `total_amount_cents` | `int4` | Nullable. The proposal's total in cents, written at publish time by `POST /api/proposals/[id]/publish` (parses the formatted `pricing.total_amount` string defensively, once). PR D's pay route reads this — never re-parses the string at runtime. (Migration `20260512000000`.) |
| `deposit_amount_cents` | `int4` | Nullable. The deposit owed at signature in cents, derived at publish time from `total_amount_cents` × the org's `deposit_policy_type` / `deposit_default_percent` / `deposit_default_fixed_cents`. Frozen at publish so the buyer pays exactly what they saw, even if the seller later changes their default deposit %. (Migration `20260512000000`.) |
| `deposit_paid_at` | `timestamptz` | Nullable. Set by the `payment_intent.succeeded` webhook handler. The `/p/[slug]` Pay route returns 409 when this is set (defense against webhook lag double-charges). (Migration `20260512000000`.) |
| `stripe_payment_intent_id` | `text` | Nullable. Convenience pointer to the latest `deposits.stripe_payment_intent_id` for this proposal — the canonical row lives in `deposits`. Set by the webhook on `payment_intent.succeeded`. (Migration `20260512000000`.) |
| `signed_pdf_storage_key` | `text` | Nullable. Object key in the private `signed-pdfs` Supabase Storage bucket: `{org_id}/{proposal_id}.pdf`. Populated by the worker `render-signed-pdf` job after a successful sign. Buyers download via short-lived signed URLs minted by the server; org members access directly via bucket RLS scoped on the first path segment (matches the `client-assets` and `logos` bucket pattern). Migration `20260514000000` adds the column; migration `20260514000001` creates the bucket + four per-operation policies. |
| `sections` | `jsonb` | Nullable. Ordered array of `{ id: uuid, type: SectionType, label: text, data: <typed-per-type> }` describing the proposal's sections. Phase 3 of the section-registry redesign — dual-written with the 9 legacy section JSONB columns (`executive_summary`, `problem_section`, ..., `comparison`) until Phase 5 drops them. Read path still uses the legacy columns; this column is write-only during Phase 3. Registry lives at `lib/sections/registry.ts`. (Migration `20260515000000`.) |

## Table `prospect_intelligence`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `prospect_name` | `text` |  |
| `website_url` | `text` |  Nullable |
| `profile` | `jsonb` |  |
| `cached_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |

## Table `reports`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `slug` | `text` |  Nullable Unique |
| `status` | `text` |  |
| `title` | `text` |  |
| `subtitle` | `text` |  Nullable |
| `client_name` | `text` |  Nullable |
| `client_id` | `uuid` |  Nullable |
| `author_name` | `text` |  Nullable |
| `date` | `text` |  Nullable |
| `version` | `text` |  Nullable |
| `sections` | `jsonb` |  Nullable |
| `source_documents` | `jsonb` |  Nullable |
| `example_report_text` | `text` |  Nullable |
| `example_report_filename` | `text` |  Nullable |
| `notes` | `text` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `protocol_data` | `jsonb` |  Nullable |
| `data_mappings` | `jsonb` |  Nullable |
| `generation_status` | `jsonb` |  Nullable |
| `org_id` | `uuid` |  |

## Table `rfp_requirements`

Per-line-item requirements extracted from an RFP, backing the Compliance Matrix at `/proposals/[id]/compliance`. One row per requirement; cascades from `proposals` so deleting a proposal cleans up its rows. Created by migration `20260509000000`. Distinct from `rfp_compliance_reviews` — that table (in `database.types.ts`, not yet in this playbook) is proposal-level metadata (one row per proposal, JSONB blobs); `rfp_requirements` is per-line-item granularity for the matrix UI.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary, default `gen_random_uuid()` |
| `proposal_id` | `uuid` | NOT NULL, FK → `proposals(id)` ON DELETE CASCADE |
| `org_id` | `uuid` | NOT NULL, FK → `organizations(id)` ON DELETE CASCADE |
| `code` | `text` | NOT NULL. e.g., `R-01`, `R-02`. |
| `category` | `text` | NOT NULL CHECK IN (`Mandatory`, `Technical`, `Pricing`, `Operational`) |
| `requirement` | `text` | NOT NULL |
| `evidence` | `text` | Nullable. Free-text justification or note. |
| `mapped_section` | `text` | Nullable. Proposal section path that satisfies the requirement (e.g., `Cover · Vendor profile`). |
| `status` | `text` | NOT NULL DEFAULT `pending` CHECK IN (`met`, `gap`, `verify`, `pending`, `na`) |
| `brain_confidence` | `numeric` | Nullable, 0–100. Brain extraction confidence. |
| `created_at` | `timestamptz` | NOT NULL DEFAULT `now()` |
| `updated_at` | `timestamptz` | NOT NULL DEFAULT `now()` |

### Indexes

- `rfp_requirements_proposal_idx` on `(proposal_id)`
- `rfp_requirements_org_proposal_idx` on `(org_id, proposal_id)`

### RLS

- `rfp_req_org_select` — SELECT where `org_id = active_org_id()`.
- `rfp_req_org_modify` — ALL where `org_id = active_org_id() AND has_role('member'::text)`. The single-arg `has_role()` traverses the role hierarchy, so `'member'` admits owner+admin+member; viewers are excluded.

## Table `services`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `description` | `text` |  Nullable |
| `color` | `text` |  Nullable |
| `sort_order` | `int4` |  Nullable |
| `active` | `bool` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `org_id` | `uuid` |  |

## Table `settings`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `category` | `text` |  |
| `key` | `text` |  |
| `value` | `jsonb` |  |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |

## Table `source_attribution`

Links proposals to the org_brain knowledge that informed them. Powers source citation UI and IME audit trail.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `proposal_id` | `uuid` |  |
| `org_brain_id` | `uuid` |  Nullable |
| `agent_role` | `text` |  Nullable |
| `section_name` | `text` |  Nullable |
| `relevance_score` | `numeric` |  Nullable |
| `created_at` | `timestamptz` |  |
| `client_intelligence_id` | `uuid` |  Nullable |

## Table `source_documents`

Raw provider payloads per ingestion. One row per external item (HubSpot contact, Drive doc, etc.). Embedded for semantic search; normalized_text is the embedding source.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `source_id` | `uuid` |  |
| `ingestion_job_id` | `uuid` |  Nullable |
| `external_id` | `text` |  |
| `document_type` | `text` |  |
| `raw_payload` | `jsonb` |  |
| `normalized_text` | `text` |  Nullable |
| `embedding` | `vector` |  Nullable |
| `client_id` | `uuid` |  Nullable |
| `source_created_at` | `timestamptz` |  Nullable |
| `source_updated_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `stripe_webhook_events`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `stripe_event_id` | `text` |  Unique |
| `event_type` | `text` |  |
| `processed_at` | `timestamptz` |  |

## Table `subscriptions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` |  |
| `stripe_subscription_id` | `text` |  Nullable Unique |
| `plan` | `text` |  |
| `status` | `text` |  |
| `current_period_start` | `timestamptz` |  Nullable |
| `current_period_end` | `timestamptz` |  Nullable |
| `cancel_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `system_settings`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `key` | `text` | Primary |
| `value` | `jsonb` |  |
| `updated_at` | `timestamptz` |  |

## Table `templates`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  |
| `description` | `text` |  Nullable |
| `type` | `text` |  |
| `data` | `jsonb` |  |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `org_id` | `uuid` |  Nullable |
| `industry` | `text` |  Nullable |
| `project_type` | `text` |  Nullable |
| `sections_config` | `jsonb` |  Nullable |
| `is_system` | `bool` |  Nullable |
| `badge` | `text` |  Nullable |
| `is_featured` | `bool` |  Nullable |
| `ai_fill_config` | `jsonb` |  Nullable |
| `usage_count` | `int4` |  Nullable |

## Table `user_feedback`

In-app user feedback and bug reports submitted via portal feedback button.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `created_at` | `timestamptz` |  |
| `user_id` | `uuid` |  Nullable |
| `org_id` | `uuid` |  Nullable |
| `feedback_type` | `text` |  |
| `message` | `text` |  |
| `page_url` | `text` |  Nullable |
| `user_agent` | `text` |  Nullable |
| `status` | `text` |  |
| `resolved_at` | `timestamptz` |  Nullable |
| `internal_notes` | `text` |  Nullable |

## Table `user_skills`

Per-org reusable shortcuts for the 4 proposal-creation paths (chat, notes, upload, template). One tap → routes to the target path with seed prompt and context pre-loaded. Org-shared (any member can read/create/edit/delete). Capped per-tier via `max_skills` in `lib/tier-limits.ts`.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `org_id` | `uuid` | NOT NULL → organizations(id) ON DELETE CASCADE |
| `created_by` | `uuid` | Nullable → profiles(id) ON DELETE SET NULL |
| `name` | `text` | NOT NULL |
| `emoji` | `text` | Nullable |
| `target` | `text` | NOT NULL CHECK target IN (chat, notes, upload, template) |
| `seed_prompt` | `text` | Nullable |
| `project_type` | `text` | Nullable |
| `context_hints` | `jsonb` | Nullable — subset of ProposalContextAnswers |
| `industry` | `text` | Nullable |
| `is_pinned` | `bool` | NOT NULL DEFAULT false |
| `usage_count` | `int4` | NOT NULL DEFAULT 0 |
| `last_used_at` | `timestamptz` | Nullable |
| `created_at` | `timestamptz` | NOT NULL DEFAULT now() |
| `updated_at` | `timestamptz` | NOT NULL DEFAULT now() (set_updated_at trigger) |
| `instructions` | `text` | Nullable — markdown body, prepended to AI system prompt when active (~12k chars cap) |
| `template_skeleton` | `text` | Nullable — markdown skeleton with [placeholders]; rendered into for proposal generation (~12k chars cap) |
| `voice_notes` | `text` | Nullable — tone/pricing/inclusion patterns folded into chat + draft-section prompts (~4k chars cap) |
| `scope_industry` | `text` | Nullable — optional industry filter for auto-suggest |
| `scope_service_id` | `uuid` | Nullable → services(id) ON DELETE SET NULL — optional service filter |

### Indexes

- `user_skills_org_pinned_recent_idx` on `(org_id, is_pinned DESC, last_used_at DESC NULLS LAST)` — primary read path for the launcher chip strip.
- `user_skills_org_id_idx` on `(org_id)` — checkLimit count read path.
- `user_skills_org_scope_industry_idx` on `(org_id, scope_industry) WHERE scope_industry IS NOT NULL` — auto-suggest by industry.
- `user_skills_org_scope_service_idx` on `(org_id, scope_service_id) WHERE scope_service_id IS NOT NULL` — auto-suggest by service.

### RLS

- `user_skills_select` — `org_id = active_org_id()`.
- `user_skills_insert` / `update` / `delete` — `org_id = active_org_id() AND has_role('member')`. Mirrors clients/templates exactly; viewers cannot mutate.

## Table `waitlist`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `email` | `text` |  |
| `created_at` | `timestamptz` |  Nullable |
| `source` | `text` |  Nullable |

# Schema extensions

## Table `wrappers_fdw_stats`

Wrappers Foreign Data Wrapper statistics

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `fdw_name` | `text` | Primary |
| `create_times` | `int8` |  Nullable |
| `rows_in` | `int8` |  Nullable |
| `rows_out` | `int8` |  Nullable |
| `bytes_in` | `int8` |  Nullable |
| `bytes_out` | `int8` |  Nullable |
| `metadata` | `jsonb` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

_____________________________________________________________________________

# Schema net

## Table `_http_response`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `int8` |  Nullable |
| `status_code` | `int4` |  Nullable |
| `content_type` | `text` |  Nullable |
| `headers` | `jsonb` |  Nullable |
| `content` | `text` |  Nullable |
| `timed_out` | `bool` |  Nullable |
| `error_msg` | `text` |  Nullable |
| `created` | `timestamptz` |  |

## Table `http_request_queue`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `int8` |  |
| `method` | `text` |  |
| `url` | `text` |  |
| `headers` | `jsonb` |  Nullable |
| `body` | `bytea` |  Nullable |
| `timeout_milliseconds` | `int4` |  |


_____________________________________________________________________________

# Schema Real-time 
## Table `messages`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `topic` | `text` |  |
| `extension` | `text` |  |
| `payload` | `jsonb` |  Nullable |
| `event` | `text` |  Nullable |
| `private` | `bool` |  Nullable |
| `updated_at` | `timestamp` |  |
| `inserted_at` | `timestamp` | Primary |
| `id` | `uuid` | Primary |

## Table `messages_2026_04_22`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `topic` | `text` |  |
| `extension` | `text` |  |
| `payload` | `jsonb` |  Nullable |
| `event` | `text` |  Nullable |
| `private` | `bool` |  Nullable |
| `updated_at` | `timestamp` |  |
| `inserted_at` | `timestamp` | Primary |
| `id` | `uuid` | Primary |

## Table `messages_2026_04_23`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `topic` | `text` |  |
| `extension` | `text` |  |
| `payload` | `jsonb` |  Nullable |
| `event` | `text` |  Nullable |
| `private` | `bool` |  Nullable |
| `updated_at` | `timestamp` |  |
| `inserted_at` | `timestamp` | Primary |
| `id` | `uuid` | Primary |

## Table `messages_2026_04_24`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `topic` | `text` |  |
| `extension` | `text` |  |
| `payload` | `jsonb` |  Nullable |
| `event` | `text` |  Nullable |
| `private` | `bool` |  Nullable |
| `updated_at` | `timestamp` |  |
| `inserted_at` | `timestamp` | Primary |
| `id` | `uuid` | Primary |

## Table `messages_2026_04_25`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `topic` | `text` |  |
| `extension` | `text` |  |
| `payload` | `jsonb` |  Nullable |
| `event` | `text` |  Nullable |
| `private` | `bool` |  Nullable |
| `updated_at` | `timestamp` |  |
| `inserted_at` | `timestamp` | Primary |
| `id` | `uuid` | Primary |

## Table `messages_2026_04_26`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `topic` | `text` |  |
| `extension` | `text` |  |
| `payload` | `jsonb` |  Nullable |
| `event` | `text` |  Nullable |
| `private` | `bool` |  Nullable |
| `updated_at` | `timestamp` |  |
| `inserted_at` | `timestamp` | Primary |
| `id` | `uuid` | Primary |

## Table `messages_2026_04_27`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `topic` | `text` |  |
| `extension` | `text` |  |
| `payload` | `jsonb` |  Nullable |
| `event` | `text` |  Nullable |
| `private` | `bool` |  Nullable |
| `updated_at` | `timestamp` |  |
| `inserted_at` | `timestamp` | Primary |
| `id` | `uuid` | Primary |

## Table `messages_2026_04_28`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `topic` | `text` |  |
| `extension` | `text` |  |
| `payload` | `jsonb` |  Nullable |
| `event` | `text` |  Nullable |
| `private` | `bool` |  Nullable |
| `updated_at` | `timestamp` |  |
| `inserted_at` | `timestamp` | Primary |
| `id` | `uuid` | Primary |

_____________________________________________________________________________

## Table `schema_migrations`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `version` | `int8` | Primary |
| `inserted_at` | `timestamp` |  Nullable |

## Table `subscription`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `int8` | Primary Identity |
| `subscription_id` | `uuid` |  |
| `entity` | `regclass` |  |
| `filters` | `_user_defined_filter` |  |
| `claims` | `jsonb` |  |
| `claims_role` | `regrole` |  |
| `created_at` | `timestamp` |  |
| `action_filter` | `text` |  Nullable |


_____________________________________________________________________________

## Table `audit_log_entries`

Auth: Audit trail for user actions.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `instance_id` | `uuid` |  Nullable |
| `id` | `uuid` | Primary |
| `payload` | `json` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `ip_address` | `varchar` |  |

## Table `custom_oauth_providers`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `provider_type` | `text` |  |
| `identifier` | `text` |  Unique |
| `name` | `text` |  |
| `client_id` | `text` |  |
| `client_secret` | `text` |  |
| `acceptable_client_ids` | `_text` |  |
| `scopes` | `_text` |  |
| `pkce_enabled` | `bool` |  |
| `attribute_mapping` | `jsonb` |  |
| `authorization_params` | `jsonb` |  |
| `enabled` | `bool` |  |
| `email_optional` | `bool` |  |
| `issuer` | `text` |  Nullable |
| `discovery_url` | `text` |  Nullable |
| `skip_nonce_check` | `bool` |  |
| `cached_discovery` | `jsonb` |  Nullable |
| `discovery_cached_at` | `timestamptz` |  Nullable |
| `authorization_url` | `text` |  Nullable |
| `token_url` | `text` |  Nullable |
| `userinfo_url` | `text` |  Nullable |
| `jwks_uri` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `flow_state`

Stores metadata for all OAuth/SSO login flows

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  Nullable |
| `auth_code` | `text` |  Nullable |
| `code_challenge_method` | `code_challenge_method` |  Nullable |
| `code_challenge` | `text` |  Nullable |
| `provider_type` | `text` |  |
| `provider_access_token` | `text` |  Nullable |
| `provider_refresh_token` | `text` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `authentication_method` | `text` |  |
| `auth_code_issued_at` | `timestamptz` |  Nullable |
| `invite_token` | `text` |  Nullable |
| `referrer` | `text` |  Nullable |
| `oauth_client_state_id` | `uuid` |  Nullable |
| `linking_target_id` | `uuid` |  Nullable |
| `email_optional` | `bool` |  |

## Table `identities`

Auth: Stores identities associated to a user.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `provider_id` | `text` |  |
| `user_id` | `uuid` |  |
| `identity_data` | `jsonb` |  |
| `provider` | `text` |  |
| `last_sign_in_at` | `timestamptz` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `email` | `text` |  Nullable |
| `id` | `uuid` | Primary |

## Table `instances`

Auth: Manages users across multiple sites.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `uuid` | `uuid` |  Nullable |
| `raw_base_config` | `text` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |

## Table `mfa_amr_claims`

auth: stores authenticator method reference claims for multi factor authentication

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `session_id` | `uuid` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `authentication_method` | `text` |  |
| `id` | `uuid` | Primary |

## Table `mfa_challenges`

auth: stores metadata about challenge requests made

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `factor_id` | `uuid` |  |
| `created_at` | `timestamptz` |  |
| `verified_at` | `timestamptz` |  Nullable |
| `ip_address` | `inet` |  |
| `otp_code` | `text` |  Nullable |
| `web_authn_session_data` | `jsonb` |  Nullable |

## Table `mfa_factors`

auth: stores metadata about factors

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `friendly_name` | `text` |  Nullable |
| `factor_type` | `factor_type` |  |
| `status` | `factor_status` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `secret` | `text` |  Nullable |
| `phone` | `text` |  Nullable |
| `last_challenged_at` | `timestamptz` |  Nullable Unique |
| `web_authn_credential` | `jsonb` |  Nullable |
| `web_authn_aaguid` | `uuid` |  Nullable |
| `last_webauthn_challenge_data` | `jsonb` |  Nullable |

## Table `oauth_authorizations`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `authorization_id` | `text` |  Unique |
| `client_id` | `uuid` |  |
| `user_id` | `uuid` |  Nullable |
| `redirect_uri` | `text` |  |
| `scope` | `text` |  |
| `state` | `text` |  Nullable |
| `resource` | `text` |  Nullable |
| `code_challenge` | `text` |  Nullable |
| `code_challenge_method` | `code_challenge_method` |  Nullable |
| `response_type` | `oauth_response_type` |  |
| `status` | `oauth_authorization_status` |  |
| `authorization_code` | `text` |  Nullable Unique |
| `created_at` | `timestamptz` |  |
| `expires_at` | `timestamptz` |  |
| `approved_at` | `timestamptz` |  Nullable |
| `nonce` | `text` |  Nullable |

## Table `oauth_client_states`

Stores OAuth states for third-party provider authentication flows where Supabase acts as the OAuth client.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `provider_type` | `text` |  |
| `code_verifier` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `oauth_clients`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `client_secret_hash` | `text` |  Nullable |
| `registration_type` | `oauth_registration_type` |  |
| `redirect_uris` | `text` |  |
| `grant_types` | `text` |  |
| `client_name` | `text` |  Nullable |
| `client_uri` | `text` |  Nullable |
| `logo_uri` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `client_type` | `oauth_client_type` |  |
| `token_endpoint_auth_method` | `text` |  |

## Table `oauth_consents`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `client_id` | `uuid` |  |
| `scopes` | `text` |  |
| `granted_at` | `timestamptz` |  |
| `revoked_at` | `timestamptz` |  Nullable |

## Table `one_time_tokens`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `token_type` | `one_time_token_type` |  |
| `token_hash` | `text` |  |
| `relates_to` | `text` |  |
| `created_at` | `timestamp` |  |
| `updated_at` | `timestamp` |  |

## Table `refresh_tokens`

Auth: Store of tokens used to refresh JWT tokens once they expire.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `instance_id` | `uuid` |  Nullable |
| `id` | `int8` | Primary |
| `token` | `varchar` |  Nullable Unique |
| `user_id` | `varchar` |  Nullable |
| `revoked` | `bool` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `parent` | `varchar` |  Nullable |
| `session_id` | `uuid` |  Nullable |

## Table `saml_providers`

Auth: Manages SAML Identity Provider connections.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `sso_provider_id` | `uuid` |  |
| `entity_id` | `text` |  Unique |
| `metadata_xml` | `text` |  |
| `metadata_url` | `text` |  Nullable |
| `attribute_mapping` | `jsonb` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `name_id_format` | `text` |  Nullable |

## Table `saml_relay_states`

Auth: Contains SAML Relay State information for each Service Provider initiated login.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `sso_provider_id` | `uuid` |  |
| `request_id` | `text` |  |
| `for_email` | `text` |  Nullable |
| `redirect_to` | `text` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `flow_state_id` | `uuid` |  Nullable |

## Table `schema_migrations`

Auth: Manages updates to the auth system.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `version` | `varchar` | Primary |

## Table `sessions`

Auth: Stores session data associated to a user.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `factor_id` | `uuid` |  Nullable |
| `aal` | `aal_level` |  Nullable |
| `not_after` | `timestamptz` |  Nullable |
| `refreshed_at` | `timestamp` |  Nullable |
| `user_agent` | `text` |  Nullable |
| `ip` | `inet` |  Nullable |
| `tag` | `text` |  Nullable |
| `oauth_client_id` | `uuid` |  Nullable |
| `refresh_token_hmac_key` | `text` |  Nullable |
| `refresh_token_counter` | `int8` |  Nullable |
| `scopes` | `text` |  Nullable |

## Table `sso_domains`

Auth: Manages SSO email address domain mapping to an SSO Identity Provider.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `sso_provider_id` | `uuid` |  |
| `domain` | `text` |  |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |

## Table `sso_providers`

Auth: Manages SSO identity provider information; see saml_providers for SAML.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `resource_id` | `text` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `disabled` | `bool` |  Nullable |

## Table `users`

Auth: Stores user login data within a secure schema.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `instance_id` | `uuid` |  Nullable |
| `id` | `uuid` | Primary |
| `aud` | `varchar` |  Nullable |
| `role` | `varchar` |  Nullable |
| `email` | `varchar` |  Nullable |
| `encrypted_password` | `varchar` |  Nullable |
| `email_confirmed_at` | `timestamptz` |  Nullable |
| `invited_at` | `timestamptz` |  Nullable |
| `confirmation_token` | `varchar` |  Nullable |
| `confirmation_sent_at` | `timestamptz` |  Nullable |
| `recovery_token` | `varchar` |  Nullable |
| `recovery_sent_at` | `timestamptz` |  Nullable |
| `email_change_token_new` | `varchar` |  Nullable |
| `email_change` | `varchar` |  Nullable |
| `email_change_sent_at` | `timestamptz` |  Nullable |
| `last_sign_in_at` | `timestamptz` |  Nullable |
| `raw_app_meta_data` | `jsonb` |  Nullable |
| `raw_user_meta_data` | `jsonb` |  Nullable |
| `is_super_admin` | `bool` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `phone` | `text` |  Nullable Unique |
| `phone_confirmed_at` | `timestamptz` |  Nullable |
| `phone_change` | `text` |  Nullable |
| `phone_change_token` | `varchar` |  Nullable |
| `phone_change_sent_at` | `timestamptz` |  Nullable |
| `confirmed_at` | `timestamptz` |  Nullable |
| `email_change_token_current` | `varchar` |  Nullable |
| `email_change_confirm_status` | `int2` |  Nullable |
| `banned_until` | `timestamptz` |  Nullable |
| `reauthentication_token` | `varchar` |  Nullable |
| `reauthentication_sent_at` | `timestamptz` |  Nullable |
| `is_sso_user` | `bool` |  |
| `deleted_at` | `timestamptz` |  Nullable |
| `is_anonymous` | `bool` |  |

## Table `webauthn_challenges`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  Nullable |
| `challenge_type` | `text` |  |
| `session_data` | `jsonb` |  |
| `created_at` | `timestamptz` |  |
| `expires_at` | `timestamptz` |  |

## Table `webauthn_credentials`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `user_id` | `uuid` |  |
| `credential_id` | `bytea` |  |
| `public_key` | `bytea` |  |
| `attestation_type` | `text` |  |
| `aaguid` | `uuid` |  Nullable |
| `sign_count` | `int8` |  |
| `transports` | `jsonb` |  |
| `backup_eligible` | `bool` |  |
| `backed_up` | `bool` |  |
| `friendly_name` | `text` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `last_used_at` | `timestamptz` |  Nullable |

____________________________________________________________________________________

## Table `job`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `jobid` | `int8` | Primary |
| `schedule` | `text` |  |
| `command` | `text` |  |
| `nodename` | `text` |  |
| `nodeport` | `int4` |  |
| `database` | `text` |  |
| `username` | `text` |  |
| `active` | `bool` |  |
| `jobname` | `text` |  Nullable |

## Table `job_run_details`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `jobid` | `int8` |  Nullable |
| `runid` | `int8` | Primary |
| `job_pid` | `int4` |  Nullable |
| `database` | `text` |  Nullable |
| `username` | `text` |  Nullable |
| `command` | `text` |  Nullable |
| `status` | `text` |  Nullable |
| `return_message` | `text` |  Nullable |
| `start_time` | `timestamptz` |  Nullable |
| `end_time` | `timestamptz` |  Nullable |

_____________________________________________________________________________________

# Schema pgmq

## Table `a_ingestion_queue`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `msg_id` | `int8` | Primary |
| `read_ct` | `int4` |  |
| `enqueued_at` | `timestamptz` |  |
| `archived_at` | `timestamptz` |  |
| `vt` | `timestamptz` |  |
| `message` | `jsonb` |  Nullable |
| `headers` | `jsonb` |  Nullable |

## Table `meta`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `queue_name` | `varchar` |  Unique |
| `is_partitioned` | `bool` |  |
| `is_unlogged` | `bool` |  |
| `created_at` | `timestamptz` |  |

## Table `q_ingestion_queue`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `msg_id` | `int8` | Primary Identity |
| `read_ct` | `int4` |  |
| `enqueued_at` | `timestamptz` |  |
| `vt` | `timestamptz` |  |
| `message` | `jsonb` |  Nullable |
| `headers` | `jsonb` |  Nullable |

_____________________________________________________________________________________

# Schema storage

## Table `buckets`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `text` | Primary |
| `name` | `text` |  |
| `owner` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `public` | `bool` |  Nullable |
| `avif_autodetection` | `bool` |  Nullable |
| `file_size_limit` | `int8` |  Nullable |
| `allowed_mime_types` | `_text` |  Nullable |
| `owner_id` | `text` |  Nullable |
| `type` | `buckettype` |  |

## Table `buckets_analytics`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `name` | `text` |  |
| `type` | `buckettype` |  |
| `format` | `text` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |
| `id` | `uuid` | Primary |
| `deleted_at` | `timestamptz` |  Nullable |

## Table `buckets_vectors`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `text` | Primary |
| `type` | `buckettype` |  |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

## Table `migrations`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `int4` | Primary |
| `name` | `varchar` |  Unique |
| `hash` | `varchar` |  |
| `executed_at` | `timestamp` |  Nullable |

## Table `objects`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `bucket_id` | `text` |  Nullable |
| `name` | `text` |  Nullable |
| `owner` | `uuid` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |
| `updated_at` | `timestamptz` |  Nullable |
| `last_accessed_at` | `timestamptz` |  Nullable |
| `metadata` | `jsonb` |  Nullable |
| `path_tokens` | `_text` |  Nullable |
| `version` | `text` |  Nullable |
| `owner_id` | `text` |  Nullable |
| `user_metadata` | `jsonb` |  Nullable |

## Table `s3_multipart_uploads`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `text` | Primary |
| `in_progress_size` | `int8` |  |
| `upload_signature` | `text` |  |
| `bucket_id` | `text` |  |
| `key` | `text` |  |
| `version` | `text` |  |
| `owner_id` | `text` |  Nullable |
| `created_at` | `timestamptz` |  |
| `user_metadata` | `jsonb` |  Nullable |
| `metadata` | `jsonb` |  Nullable |

## Table `s3_multipart_uploads_parts`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `upload_id` | `text` |  |
| `size` | `int8` |  |
| `part_number` | `int4` |  |
| `bucket_id` | `text` |  |
| `key` | `text` |  |
| `etag` | `text` |  |
| `owner_id` | `text` |  Nullable |
| `version` | `text` |  |
| `created_at` | `timestamptz` |  |

## Table `vector_indexes`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `text` | Primary |
| `name` | `text` |  |
| `bucket_id` | `text` |  |
| `data_type` | `text` |  |
| `dimension` | `int4` |  |
| `distance_metric` | `text` |  |
| `metadata_configuration` | `jsonb` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |

_____________________________________________________________________________________


## Table of Contents

1. [How PRs Work](#1-how-prs-work)
2. [Talking to the Agent Team](#2-talking-to-the-agent-team)
3. [Dev vs Prod Safety](#3-dev-vs-prod-safety)
4. [The DOs and DON'Ts](#4-the-dos-and-donts)
5. [Vercel + Cloudflare + GitHub](#5-vercel--cloudflare--github)
6. [Emergency Procedures](#6-emergency-procedures)
7. [Glossary](#7-glossary)

_____________________________________________________________________________________

# Schema supabase_function

## Table `hooks`

Supabase Functions Hooks: Audit trail for triggered hooks.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `int8` | Primary |
| `hook_table_id` | `int4` |  |
| `hook_name` | `text` |  |
| `created_at` | `timestamptz` |  |
| `request_id` | `int8` |  Nullable |

## Table `migrations`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `version` | `text` | Primary |
| `inserted_at` | `timestamptz` |  |


_____________________________________________________________________________________

# Schema supabase_migrations

## Table `schema_migrations`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `version` | `text` | Primary |
| `statements` | `_text` |  Nullable |
| `name` | `text` |  Nullable |
| `created_by` | `text` |  Nullable |
| `idempotency_key` | `text` |  Nullable Unique |
| `rollback` | `_text` |  Nullable |


_____________________________________________________________________________________

# Schema vault

## Table `secrets`

Table with encrypted `secret` column for storing sensitive information on disk.

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `name` | `text` |  Nullable |
| `description` | `text` |  |
| `secret` | `text` |  |
| `key_id` | `uuid` |  Nullable |
| `nonce` | `bytea` |  Nullable |
| `created_at` | `timestamptz` |  |
| `updated_at` | `timestamptz` |  |


## Realtime publications

Tables broadcast on the `supabase_realtime` publication. Web subscribers use Supabase Realtime channels (`createBrowserClient().channel(...).on('postgres_changes', ...)`) to react to row changes in real time. RLS still applies — Realtime evaluates the row's RLS predicate before broadcasting to a subscriber, so per-row `org_id` (or equivalent) is required.

| Table | Configured by | Used at |
|---|---|---|
| `job_events` | migration `20260507000000_add_job_events` | `lib/jobs/useJobEvents.ts` (Upload Docs Step 2 narration) |
| `agent_runs` | _not set in migration history_ — enabled via Supabase dashboard / project init | `app/generate/run/page.tsx` (proposal generation), `components/MagicOnboarding.tsx` |
| `org_brain` | _not set in migration history_ — enabled via Supabase dashboard / project init | `components/MagicOnboarding.tsx` |

`job_events` is the first table whose publication entry is managed in migration source. Subsequent additions should follow the same pattern: `ALTER TABLE ... REPLICA IDENTITY FULL` + `ALTER PUBLICATION supabase_realtime ADD TABLE ...`, wrapped in a `DO $$ ... IF EXISTS pg_publication ...` block so environments without the publication don't error.

When deploying to a new environment, verify Realtime is enabled and the publication exists:

```sql
SELECT pubname, tablename FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
```


_____________________________________________________________________________________



## 1. How PRs Work

A PR (Pull Request) is how every change gets from "idea" to "live on the website." Nothing goes
straight to production. Everything goes through this pipeline.

### The Lifecycle

```
You have an idea
    |
    v
Ace creates a branch (a copy of the code to work on safely)
    |
    v
Ace writes the code on that branch
    |
    v
Ace runs all 4 checks: lint, typecheck, tests, build
    |
    v
Ace pushes the branch to GitHub
    |
    v
Ace creates a PR (a request to merge that branch into main)
    |
    v
GitHub Actions runs the checks again automatically (CI pipeline)
    |
    v
You see a green checkmark or red X on the PR page
    |
    v
You review the PR on GitHub (look at the "Files changed" tab)
    |
    v
You click "Merge pull request" (or ask Ace to fix something first)
    |
    v
Vercel auto-deploys to production
```

### What You Do at Each Step

| Step | What to do | Where |
|------|-----------|-------|
| **Review the diff** | Click "Files changed" tab on the PR page | GitHub |
| **Check CI status** | Look for the green checkmark at the bottom of the PR | GitHub |
| **Check the preview** | Click the Vercel preview link in the PR comments | Browser |
| **Merge** | Click the green "Merge pull request" button | GitHub |
| **Verify** | Visit boots-proposals.vercel.app and check the change is live | Browser |

### How to Read a Diff

On the "Files changed" tab you'll see:
- **Green lines** = code that was added
- **Red lines** = code that was removed
- **File renames** show as `old/path → new/path` (like you saw on PR #16)
- **No-change renames** mean the file just moved — no code was actually modified

You don't need to understand every line. Focus on:
- Does the summary in the PR description match what you asked for?
- Are there any files being changed that shouldn't be? (check against the protected files list in CLAUDE.md)
- Is CI green?

### Your Current PR: #16

This is the file rearrangement revert. Here's exactly what to do:

1. Go to: https://github.com/BootsAgentAI/boots-proposals/pull/16
2. Check that the CI pipeline shows green (bottom of the PR page)
3. Click "Files changed" — you'll see mostly file moves (renames), very few code changes
4. When CI is green and you're satisfied, click "Merge pull request"
5. After merge, Vercel will auto-deploy. Wait 2-3 minutes.
6. Visit boots-proposals.vercel.app/docs — it should show your docs section
7. Visit boots-proposals.vercel.app/blog — should show blog posts

---

## 2. Talking to the Agent Team

You have four agents. Think of them like a small dev team where each person has a specific job.

### Quick Reference

| When you need... | Call... | Example phrase |
|-----------------|---------|---------------|
| Code written, bugs fixed, features built | **Ace** | "Ace, fix the login redirect bug" |
| Tests written for new/changed code | **Jerry** | "Jerry, write tests for the new pricing page" |
| Everything checked before we ship | **Tom** | "Tom, are we good to push?" |
| Security review before merging auth/API changes | **Security Reviewer** | "Review this PR for security issues" |

### How to Call Them

In Claude Code, type: `@agent-name` and describe what you need. For example:

- `@ace-lead-engineer fix the spinner that never stops after proposal generation fails`
- `@jerry-test-writer write tests for the proposals API routes`
- `@tom-the-tester run QA on the current changes`
- `@security-reviewer review this PR for OWASP issues`

### Ace (Lead Engineer)

Ace is your go-to for everything code-related. He's the one who:
- Writes features, fixes bugs, refactors code
- Makes architecture decisions (which layer to change, how to structure data)
- Coordinates Jerry and Tom automatically after making changes
- Creates branches, commits, pushes, opens PRs (with your approval)

**What Ace does before writing any code:** States what he's going to do, why, what could break, and what the smoke test is. If he doesn't do this, ask him to.

**When NOT to call Ace:** When you only need tests (call Jerry) or only need a QA check (call Tom).

### Jerry (Test Writer)

Jerry writes test cases. He doesn't run them — that's Tom's job. Jerry:
- Writes Vitest unit tests and Playwright e2e tests
- Writes regression tests when bugs are fixed (so they don't come back)
- Identifies gaps in test coverage

**Typical flow:** Ace writes code → Jerry writes tests → Tom runs everything.

### Tom (QA Runner)

Tom is your quality gate. Before anything ships, Tom:
- Runs all tests, linting, type checking, and the build
- Generates a QA report (pass/fail for each check)
- Tells you which deployment targets a change requires (Vercel, Fly.io, Supabase)
- Creates a smoke test checklist based on what changed

**When to call Tom:** Before any merge. Before any deployment decision. When you want to know "are we good?"

### Security Reviewer

The security reviewer audits code for vulnerabilities. Call them when:
- A PR touches authentication, authorization, or session handling
- A PR touches billing, payments, or Stripe integration
- A PR adds or modifies API routes
- A PR changes middleware or database policies (RLS)
- Before any production deployment of security-sensitive changes

### The Typical Workflow

For a feature or bug fix:
```
1. You describe what you need to Ace
2. Ace investigates, states the plan, writes the code
3. Ace calls Jerry to write tests
4. Ace calls Tom to run QA
5. Ace pushes the branch and creates a PR
6. (If auth/API/billing changed) Security reviewer audits the PR
7. You review and merge
```

For a quick check:
```
1. "Tom, are we good to push?" — Tom runs all checks and reports back
```

---

## 3. Dev vs Prod Safety

The dev environment exists so you never accidentally break production. Here's how the separation works.

### The Three Environments

| Environment | When it runs | Database | Stripe | URL |
|-------------|-------------|----------|--------|-----|
| **Development** | `npm run dev` on your laptop | Supabase dev branch | Test mode (fake money) | localhost:3000 |
| **Preview** | Every PR automatically | Supabase dev branch | Test mode (fake money) | random-name.vercel.app |
| **Production** | After merging to main | Supabase production | Live mode (real money) | portal.bootsagentai.com |

### What This Means for You

- **Preview deployments are your best friend.** Every PR gets its own preview URL. You can click around, test things, and nothing touches production.
- **Stripe test mode** means you can test billing flows without charging real credit cards. Test card number: `4242 4242 4242 4242`, any future date, any CVC.
- **Supabase dev branch** is a separate database. Test users, test data, test proposals — all isolated from real customer data.

### Vercel Environment Variables

Vercel scopes secrets to environments. This is why dev and prod use different databases automatically:

| Variable | Production | Preview/Dev |
|----------|-----------|-------------|
| SUPABASE_URL | Live project URL | Dev branch URL |
| SUPABASE_ANON_KEY | Live anon key | Dev branch anon key |
| STRIPE_SECRET_KEY | `sk_live_*` | `sk_test_*` |
| STRIPE_PRICE_IDS | Live price IDs | Test price IDs |

You don't need to do anything — Vercel handles the switching. Just make sure changes go through PRs and the right env vars are used automatically.

### The Safety Net

```
Your code changes → Branch → PR → Preview deployment (safe to test)
                                        |
                              Looks good? → Merge → Production (real users see it)
                              Looks bad?  → Fix on the branch, push again, new preview
```

---

## 4. The DOs and DON'Ts

Hard-won lessons. Every DON'T on this list comes from something that actually happened.

### DO

| Do | Why |
|----|-----|
| **Always work on a branch** | Branches are safe sandboxes. Main is production. |
| **Always check CI is green before merging** | The green checkmark means lint, typecheck, tests, and build all passed. |
| **Always use the preview URL to test** | Preview deployments let you see exactly what production will look like. |
| **Always tell Ace what you want before he codes** | "Say it before we build it" prevents wasted work. |
| **Always ask Tom to check before shipping** | Tom catches what you miss. That's his job. |
| **Keep sessions focused on one task** | Multiple sessions working on overlapping code = merge conflicts and confusion. |
| **Ask Ace to explain if you don't understand** | There are no dumb questions. Understanding prevents bad approvals. |

### DON'T

| Don't | Why | What happened |
|-------|-----|---------------|
| **Don't rearrange the `app/` folder structure** | Next.js routes are determined by file paths. Moving files = changing URLs. | The "rearranged files" commit broke every route and took 5 sessions to diagnose. |
| **Don't let multiple sessions edit the same files** | Two sessions making changes to the same code = conflicts and overwritten work. | Multiple sessions tried to fix /docs by editing middleware.ts without coordinating. |
| **Don't merge without checking CI** | A red X means something is broken. Merging it makes production broken. | — |
| **Don't edit files directly on GitHub** | Small typo fixes are fine, but code changes bypass linting, typechecking, and tests. | — |
| **Don't approve changes you don't understand** | If Ace says "I need to modify middleware.ts" and you don't know what that means, ask him to explain. | — |
| **Don't skip the preview deployment** | "It works locally" doesn't mean it works on Vercel. Always check the preview. | — |
| **Don't share env files or secrets in chat** | API keys in chat history = security risk. Use env vars exclusively. | — |
| **Don't force-push or reset branches** | These destroy git history. If something went wrong, create a new branch instead. | — |

### The Golden Rule

**If you're about to do something and you're not sure if it's safe: ask Ace first.**
That's literally what he's there for.

---

## 5. Vercel + Cloudflare + GitHub

These three services work together to get your code from GitHub to your users' browsers.

### How Deployment Works

```
GitHub (your code lives here)
    |
    | Vercel watches GitHub for changes
    v
Vercel (builds and hosts your website)
    |
    | Cloudflare sits in front as a shield
    v
Cloudflare (security + CDN)
    |
    v
portal.bootsagentai.com (what your users see)
```

### GitHub

**What it does:** Stores your code, tracks changes, runs CI checks on PRs.

**What you do there:**
- Review PRs (Files changed tab)
- Merge PRs (green "Merge pull request" button)
- Check CI status (green checkmark or red X)

**Key URLs:**
- Repository: https://github.com/BootsAgentAI/boots-proposals
- Pull requests: https://github.com/BootsAgentAI/boots-proposals/pulls

### Vercel

**What it does:** Builds your Next.js app and serves it to the internet. Handles SSL, CDN, and serverless functions.

**Automatic behavior:**
- Every push to a branch = preview deployment (safe, temporary)
- Every merge to main = production deployment (live, real users)
- Preview URLs look like: `boots-proposals-abc123.vercel.app`
- Production URL: `boots-proposals.vercel.app`

**What you do there:**
- Check deployment status in the Vercel dashboard
- View deployment logs if something fails
- Manage environment variables (Settings > Environment Variables)

### Cloudflare

**What it does:** Sits between Vercel and your custom domain (portal.bootsagentai.com). Provides:
- DDoS protection (blocks attacks)
- CDN (serves your site faster from locations worldwide)
- SSL certificate management
- Bot protection

**Important:** Cloudflare can sometimes block legitimate traffic, including automated testing tools. If something works on `boots-proposals.vercel.app` but not on `portal.bootsagentai.com`, Cloudflare is likely the cause.

**Bypass for testing:** Use `boots-proposals.vercel.app` instead of the custom domain when you need to test without Cloudflare interference.

### The CI Pipeline

When you open a PR, GitHub Actions automatically runs these four checks:

| Check | What it does | Command |
|-------|-------------|---------|
| **Lint** | Checks code style and catches common mistakes | `npm run lint` |
| **Typecheck** | Verifies TypeScript types are correct | `npm run typecheck` |
| **Test** | Runs all Vitest unit tests | `npm test` |
| **Build** | Compiles the entire app to make sure it can deploy | `npm run build` |

All four must pass (green checkmark) before you merge. If any fails (red X), click on it to see what went wrong and ask Ace to fix it.

---

## 6. Emergency Procedures

Something broke in production. Don't panic. Follow these steps.

### Step 1: Confirm It's Actually Broken

- Visit `boots-proposals.vercel.app` (bypasses Cloudflare)
- Try the specific page or feature that's reported broken
- Check if it's a Cloudflare issue (works on vercel.app but not on portal.bootsagentai.com?)

### Step 2: Check What Changed Recently

Ask Ace: "What was the last thing deployed to production?"

Or check yourself:
- Go to https://github.com/BootsAgentAI/boots-proposals
- Click "commits" on the main branch
- The most recent commit is what's currently deployed

### Step 3: Decide on Action

| Situation | Action |
|-----------|--------|
| **Last merge broke something** | Ask Ace to create a revert PR (undoes the last change) |
| **It's a Cloudflare issue** | Check Cloudflare dashboard, may need to adjust page rules |
| **It's a Supabase issue** | Check Supabase dashboard for database status |
| **It's a Stripe issue** | Check Stripe dashboard for webhook failures |
| **Not sure what's wrong** | Ask Ace to investigate with systematic debugging |

### Step 4: Fix It

```
1. Ace creates a hotfix branch from main
2. Ace fixes the issue
3. Tom runs QA
4. You review and merge the PR
5. Vercel auto-deploys the fix
```

### Step 5: Post-Mortem

After the fire is out, ask Ace: "What caused this and how do we prevent it next time?"
Add any new lessons to the DON'Ts list in this playbook.

### Key Dashboard URLs

| Service | URL |
|---------|-----|
| Vercel | https://vercel.com/team/teamboots (check deployments) |
| Supabase | https://supabase.com/dashboard (check database) |
| Stripe | https://dashboard.stripe.com (check payments) |
| GitHub Actions | https://github.com/BootsAgentAI/boots-proposals/actions (check CI) |
| Sentry | https://boots-on-the-ground-ai.sentry.io (check errors) |

---

## 7. Glossary

Every tool, term, and technology in this project — one line each.

### Languages and Type Systems

| Term | What it is |
|------|-----------|
| **TypeScript (TS)** | JavaScript with type safety — catches bugs before code runs by enforcing data types |
| **JavaScript (JS)** | The programming language that runs in browsers and on servers via Node.js |
| **Python (py)** | Programming language used for the AI brain service (boots-brain on Fly.io) |
| **JSX / TSX** | TypeScript files that contain HTML-like syntax for building React UI components |
| **JSON** | A data format (like a structured text file) used for configs, APIs, and data exchange |
| **Markdown (MD/MDX)** | Simple text formatting used for docs, blog posts, and this playbook |

### Frameworks and Libraries

| Term | What it is |
|------|-----------|
| **Next.js** | The web framework that runs your app — handles routing, server rendering, and API endpoints |
| **React** | The UI library inside Next.js — builds interactive components (buttons, forms, pages) |
| **App Router** | Next.js's file-based routing — every folder in `app/` becomes a URL path |
| **FastAPI** | Python web framework running the AI brain service — handles proposal generation requests |
| **Tailwind CSS** | Utility-first CSS framework — styles are written as class names directly in HTML |
| **Turbopack** | Next.js's fast development bundler — makes `npm run dev` start quickly |

### Testing Tools

| Term | What it is |
|------|-----------|
| **Vitest** | The test runner for unit tests (NOT Jest — they look similar but Vitest is what we use) |
| **React Testing Library** | Helpers for testing React components by simulating user interactions |
| **Playwright** | End-to-end testing tool — opens a real browser and clicks through the app |
| **Test coverage** | Percentage of code that has tests — higher is better, 100% is unrealistic |

### Code Quality Tools

| Term | What it is |
|------|-----------|
| **ESLint** | Linter — scans code for style issues and common mistakes without running it |
| **TypeScript compiler (tsc)** | Checks all types are correct — `npm run typecheck` runs this |
| **Husky** | Git hooks — runs checks automatically before you commit (prevents bad code from being committed) |
| **lint-staged** | Runs ESLint only on files you're about to commit (faster than linting everything) |
| **Prettier** | Code formatter — makes code look consistent (not currently installed, ESLint handles formatting rules) |

### Infrastructure and Hosting

| Term | What it is |
|------|-----------|
| **Vercel** | Hosts the Next.js app — auto-deploys from GitHub, handles serverless functions |
| **Fly.io** | Hosts the worker and AI brain services — Docker containers in the `ord` (Chicago) region |
| **Cloudflare** | DNS + CDN + security — sits between Vercel and your custom domain |
| **Docker** | Packages the worker and brain services into containers that run identically everywhere |
| **Serverless functions** | Code that runs on-demand (Vercel API routes) — no server to manage |
| **CDN** | Content Delivery Network — serves your site from locations close to users for speed |

### Database and Auth

| Term | What it is |
|------|-----------|
| **Supabase** | Your database, auth, and storage platform — PostgreSQL under the hood |
| **PostgreSQL** | The actual database engine — stores all your data (proposals, users, orgs) |
| **RLS (Row Level Security)** | Database rules that restrict which rows each user can see — prevents data leaks |
| **Migration** | A SQL file that changes the database structure (add tables, modify columns) |
| **Supabase branch** | A copy of your database for development — isolated from production data |
| **Anon key** | A public API key for Supabase — safe to expose, RLS controls what it can access |
| **Service role key** | A private admin key for Supabase — bypasses RLS, NEVER use in client-facing code |

### Billing

| Term | What it is |
|------|-----------|
| **Stripe** | Payment processing — handles subscriptions, invoices, and credit card charges |
| **Webhook** | An automated message Stripe sends to your app when something happens (payment succeeds, subscription cancels) |
| **Test mode** | Stripe's sandbox — use card `4242 4242 4242 4242` to test without real charges |
| **Price ID** | Stripe's identifier for a subscription plan (Starter, Professional) |

### Git and Version Control

| Term | What it is |
|------|-----------|
| **Git** | Version control system — tracks every change to every file, lets you undo mistakes |
| **Branch** | A parallel copy of the code — work on features without affecting the main code |
| **Main** | The primary branch — what's deployed to production. Never push directly to main. |
| **Commit** | A saved snapshot of changes with a description of what changed and why |
| **Merge** | Combining a branch's changes into main — done via PR after review |
| **Pull Request (PR)** | A request to merge a branch — shows the diff, runs CI, allows review |
| **Diff** | The set of changes between two versions — green lines added, red lines removed |
| **CI (Continuous Integration)** | Automated checks that run on every PR (lint, typecheck, test, build) |
| **CD (Continuous Deployment)** | Automatic deployment after merging to main — Vercel handles this |

### Error Types You Might See

| Term | What it means |
|------|--------------|
| **TypeError** | Code tried to use a value in the wrong way (e.g., calling `.map()` on something that's `undefined`) |
| **SyntaxError** | Code has a typo or structural mistake — a missing bracket, extra comma, etc. |
| **ReferenceError** | Code references a variable or function that doesn't exist |
| **Build error** | The app couldn't compile — usually a TypeScript error or missing import |
| **404** | Page not found — the URL doesn't match any route in the app |
| **401** | Unauthorized — the user isn't logged in or their session expired |
| **403** | Forbidden — the user is logged in but doesn't have permission (could also be Cloudflare blocking) |
| **500** | Internal server error — something crashed on the server side. Check Sentry. |
| **CORS error** | Browser blocked a request to a different domain — usually a config issue |

### Project-Specific Terms

| Term | What it is |
|------|-----------|
| **Middleware** | Code that runs before every page request — checks auth, redirects, whitelists public routes |
| **`requireSession()`** | Our auth check function — every API route calls this to verify the user is logged in |
| **Protected file** | A file that agents cannot modify without your explicit approval (listed in CLAUDE.md) |
| **Worker** | Background job processor on Fly.io — handles long-running tasks like proposal generation |
| **Brain** | The AI service on Fly.io — takes proposal inputs and generates content using Claude |
| **Jobs table** | Database table that queues work for the worker — API creates a job, worker picks it up |
| **`claim_next_job()`** | Database function the worker calls to grab the next available job from the queue |
| **Onboarding** | First-time user setup flow — org name, branding, first proposal |
| **Route group** | Folders in parentheses like `(public)` — organize routes without affecting URLs |
| **Layout** | A wrapper component that persists across page navigations (nav bar, sidebar) |

### Acronyms

| Acronym | Meaning |
|---------|---------|
| **API** | Application Programming Interface — how the frontend talks to the backend |
| **URL** | The web address in your browser's address bar |
| **SSL/TLS** | Encryption — the padlock icon in your browser. Cloudflare and Vercel handle this. |
| **DNS** | Domain Name System — translates portal.bootsagentai.com to an IP address |
| **DDoS** | Distributed Denial of Service — an attack that floods your site with traffic. Cloudflare blocks these. |
| **OWASP** | Open Web Application Security Project — the standard checklist for web security |
| **RPC** | Remote Procedure Call — calling a database function from your app code |
| **SSR** | Server-Side Rendering — the server builds the HTML before sending it to the browser |
| **CSP** | Content Security Policy — browser security header that controls what resources a page can load |
| **SaaS** | Software as a Service — what Boots Proposals is: a web app customers pay monthly to use |

---

*Last updated: 2026-03-05. Update this playbook whenever a new lesson is learned.*
