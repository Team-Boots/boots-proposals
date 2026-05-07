# PRD: Proposal-to-Signature Revenue Workflow

**Product:** Boots Proposals  
**Feature:** Proposal generated → reviewed → sent → viewed → signed → invoice/deposit → onboarding  
**Status:** Draft PRD for implementation planning  
**Owner:** Boots On The Ground AI  
**Recommended location in repo:** `docs/prd/proposal-to-signature-revenue-workflow.md`  
**Last updated:** 2026-05-06  

---

## 1. Executive Summary

Boots Proposals should evolve from an AI-assisted proposal generator into a controlled, audit-ready revenue workflow.

The target workflow is:

```text
proposal generated → reviewed → sent → viewed → signed → invoice/deposit → onboarding
```

This feature creates a seamless buyer journey while preserving the production-grade controls required for legally sensitive business documents:

- Human review before external delivery.
- Immutable document versioning before sending/signing.
- Secure shared links with expiration/revocation.
- Proposal-view analytics.
- Electronic signing with consent, attribution, audit trail, and document hash.
- Invoice/deposit trigger after signing.
- Onboarding trigger after payment or signature completion.
- RFP-specific human approval and compliance safeguards.

The goal is not to compete as a generic e-signature vendor. The goal is to own the operational workflow from proposal creation to signed deal to payment/onboarding.

---

## 2. Problem Statement

Current proposal systems often stop at document generation or template editing. That creates operational gaps:

1. Users generate a proposal but manually send PDFs or links.
2. Buyers view proposals without trackable engagement.
3. Signing is disconnected from the proposal system.
4. Payment/deposit collection is manual or delayed.
5. Onboarding is not automatically triggered.
6. RFP responses can be AI-generated without adequate review, creating legal/reputational risk.
7. The system lacks a single audit trail from AI generation through client acceptance.

For Boots Proposals, this is a critical opportunity. The product can become the trusted system of record for proposal lifecycle events, not just a document generator.

---

## 3. Product Goals

### 3.1 Primary Goals

- Allow users to send secure proposal/contract links to clients.
- Allow clients to review, accept, and electronically sign the correct locked document version.
- Automatically create invoice/deposit next steps after signing.
- Trigger onboarding workflows after signed acceptance and/or payment.
- Provide an audit-ready event trail for every major lifecycle step.
- Preserve strong human-in-the-loop controls for RFP and contract-sensitive workflows.

### 3.2 Secondary Goals

- Improve seller visibility into buyer engagement.
- Reduce manual follow-up work.
- Create a premium, trustworthy buyer-facing experience.
- Enable future integrations with DocuSign, Dropbox Sign, Adobe Sign, Stripe, QuickBooks, HubSpot, Slack, and Google Drive.
- Create a credible enterprise upgrade path around governance, audit, and compliance controls.

---

## 4. Non-Goals

This release does **not** aim to:

- Replace a law firm or provide legal advice.
- Support all specialized legal document types.
- Support notarized documents.
- Support wills, divorce, adoption, family law, court documents, real estate transfer instruments, or regulated records requiring specialized statutory handling.
- Build a full CLM system in the first release.
- Build a procurement portal for enterprise bid submission in the first release.
- Guarantee enforceability in every jurisdiction or use case.
- Support multi-party negotiation/redlining in Phase 1.

---

## 5. Core Workflow

### 5.1 Lifecycle

```text
1. Proposal generated
2. Internal review
3. Approved to send
4. Document version locked
5. Secure share link created
6. Client views proposal
7. Client asks questions / requests changes / accepts
8. Client consents to electronic signing
9. Client signs
10. Signed PDF + certificate generated
11. Invoice/deposit created
12. Payment completed or deposit pending
13. Onboarding workflow triggered
```

### 5.2 Status Model

Recommended proposal statuses:

```text
draft
generated
internal_review
approved_to_send
sent
viewed
changes_requested
accepted
signed
deposit_pending
deposit_paid
onboarding_started
completed
voided
expired
```

Recommended contract statuses:

```text
draft
approved_to_send
sent
viewed
signed
countersigned
completed
voided
expired
```

Recommended RFP statuses:

```text
rfp_imported
rfp_analyzed
compliance_review
proposal_generated
human_approval_required
approved_to_send
sent
submitted
awarded
lost
withdrawn
```

---

## 6. User Personas

### 6.1 Seller / Proposal Owner

A business owner, consultant, agency operator, or sales team member creating proposals quickly from notes, uploaded documents, client intelligence, and past work.

Needs:

- Generate proposal quickly.
- Review before sending.
- Send a polished link.
- Know when client views it.
- Get signature/payment without friction.
- Start onboarding immediately after acceptance.

### 6.2 Client / Buyer / Signer

The recipient reviewing and approving a proposal or contract.

Needs:

- Open a secure, professional link.
- Understand scope, price, terms, timeline, and next steps.
- Ask questions or request changes.
- Sign without needing an account.
- Receive a signed copy and confirmation.

### 6.3 Admin / Org Owner

The operator responsible for safety, governance, and team controls.

Needs:

- Configure whether signing is enabled.
- Configure whether public links are enabled.
- Require email verification.
- Require approval for RFPs.
- Revoke links.
- Audit user actions and client actions.

### 6.4 RFP Responder

A user responding to formal procurement requests.

Needs:

- Upload RFP.
- Extract requirements.
- Generate compliant response.
- Identify missing mandatory items.
- Require human approval before sending/submitting.
- Maintain evidence of approval and versioning.

---

## 7. User Stories and Acceptance Criteria

---

### Epic 1: Proposal Generation and Review

#### Story 1.1 — Generate Proposal from Inputs

**As a seller,** I want to generate a proposal from meeting notes, uploads, client memory, and service offerings so I can create a client-ready draft quickly.

**Acceptance Criteria**

- User can generate a proposal from structured input.
- Proposal is saved with `status = 'generated'` or `status = 'draft'`.
- Proposal content is editable before sending.
- AI output is not externally shareable until review approval occurs.
- Generation metadata is logged, including source inputs and generation job ID.
- If confidence is below threshold, proposal enters `internal_review`.

#### Story 1.2 — Review Proposal Before Sending

**As a seller,** I want to review and approve the generated proposal before sending it externally.

**Acceptance Criteria**

- User sees a review checklist before sharing:
  - Scope reviewed.
  - Pricing reviewed.
  - Timeline reviewed.
  - Legal/terms reviewed.
  - Client details reviewed.
- User must explicitly click `Approve to Send`.
- Approval writes to `audit_log`.
- Approval creates or prepares a document version snapshot.
- Proposal cannot be shared if required fields are missing.

#### Story 1.3 — RFP Requires Human Approval

**As an RFP responder,** I want AI-generated RFP responses to require human approval before being sent or signed.

**Acceptance Criteria**

- If proposal source type includes `rfp`, system requires human approval.
- System generates an RFP compliance checklist.
- Mandatory requirements are flagged.
- Missing answers are flagged.
- Risky legal/security/pricing claims are flagged.
- Proposal cannot be sent until compliance review is approved.

---

### Epic 2: Secure Share Links

#### Story 2.1 — Create Secure Share Link

**As a seller,** I want to generate a secure proposal link so I can send the client a professional review experience.

**Acceptance Criteria**

- System creates a cryptographically random token.
- Raw token is only shown once and never stored directly.
- Database stores `token_hash`.
- Link can be configured with:
  - expiration date
  - max views
  - recipient email
  - email verification required
  - access code required
- Link creation writes an audit event.
- Link can be revoked.

#### Story 2.2 — Client Opens Shared Proposal

**As a client,** I want to open a shared proposal without creating an account.

**Acceptance Criteria**

- Client can access public proposal page using secure token.
- Expired/revoked links show safe error page.
- Public page only exposes approved/frozen document content.
- Public page does not expose internal notes, AI metadata, org data, or database IDs.
- View event is logged with timestamp, IP, user agent, and referrer.
- Proposal status updates to `viewed` after first valid view.

#### Story 2.3 — Seller Sees Proposal Engagement

**As a seller,** I want to see when the client viewed the proposal so I can follow up intelligently.

**Acceptance Criteria**

- Dashboard shows:
  - first viewed
  - last viewed
  - view count
  - PDF downloads
  - signature status
  - payment status
- Timeline events are visible in proposal detail page.
- Engagement data is scoped by org via RLS.
- Public viewer PII is minimized and handled consistently.

---

### Epic 3: Document Versioning

#### Story 3.1 — Lock Version Before Sending

**As a seller,** I want the sent document version to be locked so the client signs the exact version I approved.

**Acceptance Criteria**

- Sending a proposal creates `document_versions` row.
- Version contains:
  - document type
  - document ID
  - version number
  - rendered HTML snapshot
  - JSON snapshot
  - PDF storage key
  - SHA-256 hash
  - creator
  - timestamp
- Signed documents reference `document_version_id`.
- Editing a sent proposal creates a new draft/change path, not silent mutation.
- If content changes after sending, system requires re-approval and new version.

#### Story 3.2 — Void Old Version

**As a seller,** I want to void a sent version if the client requests changes.

**Acceptance Criteria**

- Seller can mark version/link as voided.
- Existing signing links for voided version no longer allow signing.
- Viewer sees message that a newer version is available or the link is invalid.
- Void event is written to audit log.
- New version can be created from revised proposal.

---

### Epic 4: Client Review and Change Requests

#### Story 4.1 — Client Requests Changes

**As a client,** I want to request changes before signing.

**Acceptance Criteria**

- Public proposal page has `Request Changes` action.
- Client can enter comments.
- System creates an internal change request record.
- Proposal status changes to `changes_requested`.
- Seller is notified.
- Signing is disabled until seller resolves change request or sends new version.

#### Story 4.2 — Client Accepts Proposal

**As a client,** I want to accept the proposal before signing so I can confirm intent.

**Acceptance Criteria**

- Client clicks `Accept Proposal`.
- System shows confirmation screen.
- Acceptance event is logged.
- Proposal status updates to `accepted`.
- Signing flow begins after acceptance.

---

### Epic 5: Electronic Signing

#### Story 5.1 — Present Electronic Consent

**As a client,** I want to understand that I am signing electronically.

**Acceptance Criteria**

- Before signature, client must see consent disclosure.
- Required checkboxes:
  - I agree to conduct this transaction electronically.
  - I understand my electronic signature has the same legal effect as a handwritten signature.
  - I confirm I can access and retain this document.
  - I am authorized to sign on behalf of this company, if applicable.
- Consent text version is stored.
- Consent timestamp is stored.
- Consent event is logged.

#### Story 5.2 — Sign with Typed Signature

**As a client,** I want to sign by typing my name so the process is fast and simple.

**Acceptance Criteria**

- Client enters:
  - full legal name
  - email
  - title
  - company
- Client clicks a clear CTA:
  - `I agree and electronically sign this document`
- System stores:
  - typed signature
  - signer details
  - IP address
  - user agent
  - timestamp
  - document version ID
  - document hash
  - consent snapshot
- Proposal/contract status updates to `signed`.
- Signed PDF is generated.
- Certificate of completion is generated.

#### Story 5.3 — Optional Drawn Signature

**As a client,** I want to draw my signature if preferred.

**Acceptance Criteria**

- Drawn signature is optional.
- Drawn signature image is stored securely.
- Typed name remains required for attribution.
- Drawn signature is embedded into signed PDF if provided.

#### Story 5.4 — Signing Completion Certificate

**As a seller or client,** I want a certificate of completion for audit purposes.

**Acceptance Criteria**

Certificate includes:

- document title
- document type
- document version number
- document version ID
- PDF SHA-256 hash
- signer name
- signer email
- signer title/company
- signer IP
- user agent
- event timeline
- consent text version
- signed timestamp
- completion timestamp

Certificate is stored as PDF and linked to signature record.

---

### Epic 6: Invoice and Deposit

#### Story 6.1 — Trigger Invoice After Signature

**As a seller,** I want an invoice or deposit request automatically created after signing.

**Acceptance Criteria**

- After signing, system evaluates proposal payment terms.
- If deposit required, proposal status becomes `deposit_pending`.
- Invoice is created in internal invoice table.
- If Stripe integration is enabled, Stripe Checkout or invoice link is created.
- If QuickBooks integration is enabled, QuickBooks invoice draft can be created.
- Seller can review invoice before sending if configured.
- Audit event records invoice creation.

#### Story 6.2 — Client Pays Deposit

**As a client,** I want to pay the deposit from the signing completion page.

**Acceptance Criteria**

- Completion page shows payment CTA if deposit is required.
- Payment link is secure and associated with proposal/contract.
- Payment webhook updates invoice/payment status.
- Proposal status changes to `deposit_paid`.
- Receipt is sent or made available.
- Payment event is written to audit log.

#### Story 6.3 — Manual Payment Mode

**As a seller,** I want to mark deposit paid manually if payment happens outside the portal.

**Acceptance Criteria**

- Seller can mark deposit as paid.
- Manual payment requires note.
- Manual payment event is audit logged.
- Manual payment action requires appropriate org role.

---

### Epic 7: Onboarding

#### Story 7.1 — Start Onboarding After Signed Deal

**As a seller,** I want onboarding to start automatically after signing or deposit payment.

**Acceptance Criteria**

- Org can configure trigger:
  - after signature
  - after deposit paid
  - manual only
- Onboarding checklist is created.
- Client status updates to active/customer.
- Proposal status updates to `onboarding_started`.
- Optional Slack/email notification is sent.
- Optional project/client workspace is created.
- Audit event is logged.

#### Story 7.2 — Generate Onboarding Checklist

**As a seller,** I want the system to generate onboarding tasks based on proposal scope.

**Acceptance Criteria**

- System parses proposal deliverables.
- Generates onboarding checklist:
  - kickoff meeting
  - collect assets
  - confirm stakeholders
  - confirm timeline
  - confirm payment schedule
  - technical access requirements
- Checklist is editable before activation.
- Onboarding checklist is saved to database.

---

## 8. Technical Architecture

---

## 8.1 Existing Tables to Reuse

The repo already includes relevant tables:

- `proposals`
- `contracts`
- `clients`
- `organizations`
- `org_members`
- `audit_log`
- `page_views`
- `invoices`
- `jobs`
- `proposal_uploads`
- `client_memory`
- `client_intel_runs`
- `client_intel_findings`

These should be reused rather than duplicating document/client state.

---

## 8.2 New Tables

### `document_versions`

Stores immutable versions of proposals/contracts that are sent or signed.

```sql
create table document_versions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,

  document_type text not null check (document_type in ('proposal', 'contract')),
  document_id uuid not null,

  version_number int not null,
  status text not null default 'draft_snapshot'
    check (status in ('draft_snapshot', 'sent', 'signed', 'voided')),

  title text not null,
  html_snapshot text,
  json_snapshot jsonb not null default '{}'::jsonb,

  pdf_storage_key text,
  pdf_sha256 text,
  content_sha256 text,

  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),

  unique(org_id, document_type, document_id, version_number)
);
```

### `document_share_links`

Stores secure public access links.

```sql
create table document_share_links (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,

  document_type text not null check (document_type in ('proposal', 'contract')),
  document_id uuid not null,
  document_version_id uuid references document_versions(id) on delete set null,

  token_hash text not null unique,

  status text not null default 'active'
    check (status in ('active', 'expired', 'revoked', 'completed')),

  recipient_email text,
  recipient_name text,
  expires_at timestamptz,
  max_views int,
  view_count int not null default 0,

  require_email_verification bool not null default true,
  require_access_code bool not null default false,
  access_code_hash text,

  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),

  revoked_at timestamptz,
  revoked_by uuid references auth.users(id)
);
```

### `signature_requests`

Tracks signer workflow state.

```sql
create table signature_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,

  document_type text not null check (document_type in ('proposal', 'contract')),
  document_id uuid not null,
  document_version_id uuid not null references document_versions(id),
  share_link_id uuid references document_share_links(id) on delete set null,

  status text not null default 'pending'
    check (status in (
      'pending',
      'viewed',
      'consented',
      'signed',
      'declined',
      'expired',
      'voided'
    )),

  signer_email text not null,
  signer_name text,
  signer_title text,
  signer_company text,

  sent_at timestamptz,
  viewed_at timestamptz,
  consented_at timestamptz,
  signed_at timestamptz,
  declined_at timestamptz,

  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
```

### `signature_events`

Append-only signing event trail.

```sql
create table signature_events (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,

  signature_request_id uuid not null references signature_requests(id) on delete cascade,
  document_version_id uuid not null references document_versions(id),

  event_type text not null,
  event_metadata jsonb not null default '{}'::jsonb,

  ip_address text,
  user_agent text,
  referrer text,

  created_at timestamptz not null default now()
);
```

Recommended event types:

```text
link_created
email_sent
link_opened
email_verified
access_code_passed
document_viewed
pdf_downloaded
consent_presented
consent_accepted
signature_started
signature_completed
document_completed
document_declined
link_revoked
```

### `document_signatures`

Stores completed signature record.

```sql
create table document_signatures (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,

  signature_request_id uuid not null references signature_requests(id) on delete cascade,
  document_version_id uuid not null references document_versions(id),

  signer_name text not null,
  signer_email text not null,
  signer_title text,
  signer_company text,

  signature_type text not null default 'typed'
    check (signature_type in ('typed', 'drawn', 'clickwrap', 'external_provider')),

  signature_text text,
  signature_image_storage_key text,

  consent_snapshot jsonb not null,
  signed_pdf_storage_key text,
  signed_pdf_sha256 text,
  certificate_storage_key text,
  certificate_sha256 text,

  ip_address text,
  user_agent text,

  signed_at timestamptz not null default now()
);
```

### `rfp_compliance_reviews`

Stores RFP-specific compliance review and human approval.

```sql
create table rfp_compliance_reviews (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,

  proposal_id uuid references proposals(id) on delete cascade,
  source_upload_id uuid references proposal_uploads(id) on delete set null,

  status text not null default 'needs_review'
    check (status in ('needs_review', 'approved', 'rejected', 'needs_changes')),

  mandatory_requirements jsonb not null default '[]'::jsonb,
  exceptions jsonb not null default '[]'::jsonb,
  risk_flags jsonb not null default '[]'::jsonb,

  submission_deadline timestamptz,
  required_format text,
  required_attachments jsonb not null default '[]'::jsonb,

  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,

  created_at timestamptz not null default now()
);
```

---

## 8.3 Organization Settings

Add organization-level feature flags.

```sql
alter table organizations
add column if not exists signing_enabled boolean not null default false,
add column if not exists public_links_enabled boolean not null default true,
add column if not exists require_signing_email_verification boolean not null default true,
add column if not exists rfp_requires_human_approval boolean not null default true,
add column if not exists onboarding_trigger text not null default 'after_deposit_paid'
  check (onboarding_trigger in ('after_signature', 'after_deposit_paid', 'manual'));
```

---

## 8.4 Kill Switches

Environment-level kill switches:

```text
DISABLE_PUBLIC_DOCUMENT_LINKS=true|false
DISABLE_NATIVE_SIGNING=true|false
DISABLE_RFP_AUTO_GENERATION=true|false
DISABLE_PAYMENT_AUTOCREATE=true|false
DISABLE_ONBOARDING_AUTOSTART=true|false
```

Expected behavior:

- If public document links disabled:
  - existing links show maintenance/unavailable page.
  - dashboard cannot create new links.
- If native signing disabled:
  - users can view documents but cannot sign.
  - system can show external signing fallback if configured.
- If RFP auto-generation disabled:
  - RFP upload can continue.
  - AI response generation is blocked.
  - manual drafting remains available.
- If payment autocreate disabled:
  - signed document completes.
  - invoice/deposit remains manual.
- If onboarding autostart disabled:
  - system creates recommendation only.
  - user manually starts onboarding.

---

## 9. API Design

---

### 9.1 Dashboard Authenticated APIs

```text
POST /api/documents/:type/:id/approve-to-send
POST /api/documents/:type/:id/versions
POST /api/documents/:type/:id/share
POST /api/documents/:type/:id/revoke-link
GET  /api/documents/:type/:id/timeline
GET  /api/documents/:type/:id/signatures
POST /api/documents/:type/:id/void-version
POST /api/documents/:type/:id/create-invoice
POST /api/documents/:type/:id/start-onboarding
```

### 9.2 Public APIs

```text
GET  /api/public/document/:token
POST /api/public/document/:token/verify-email
POST /api/public/document/:token/events
POST /api/public/document/:token/request-changes
POST /api/public/document/:token/accept
POST /api/public/document/:token/consent
POST /api/public/document/:token/sign
POST /api/public/document/:token/decline
GET  /api/public/document/:token/download
```

### 9.3 RFP APIs

```text
POST /api/rfp/:proposalId/analyze
GET  /api/rfp/:proposalId/compliance-review
POST /api/rfp/:proposalId/compliance-review/approve
POST /api/rfp/:proposalId/compliance-review/reject
POST /api/rfp/:proposalId/compliance-review/request-changes
```

---

## 10. Public Link Security Model

### 10.1 Token Generation

Requirements:

- Generate at least 32 bytes of cryptographic randomness.
- Encode as URL-safe base64 or similar.
- Store only token hash.
- Compare using secure hash lookup.
- Never log raw token.
- Never expose internal database IDs in public URL.

Pseudo-code:

```ts
import crypto from "node:crypto";

export function createPublicToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashPublicToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
```

### 10.2 Public Route Access

Public token resolution:

```text
raw token
→ sha256 hash
→ document_share_links.token_hash
→ validate status/expires/max_views
→ fetch document_version
→ return safe public payload
```

Never return:

- internal notes
- AI prompts
- source documents
- org private settings
- internal approval comments
- user IDs
- raw client memory
- sensitive RFP analysis notes unless explicitly intended for recipient

---

## 11. RLS and Access Control

### 11.1 Dashboard Tables

Tables should be org-scoped.

Authenticated users can access rows only when they are members of the row's `org_id`.

### 11.2 Public Signing Tables

Public routes should not directly rely on Supabase anon access policies for sensitive operations.

Recommended pattern:

- Public route validates token.
- Server uses service role after validation.
- Server writes narrow append-only events.
- Server returns only sanitized public payload.

### 11.3 Role-Based Controls

Actions requiring admin/member role:

- enable signing
- disable signing
- revoke links
- void versions
- manually mark deposit paid
- approve RFP compliance review
- send proposal externally
- start onboarding

View-only users should not be able to send or sign on behalf of org.

---

## 12. Audit Logging

Every state transition should write to `audit_log`.

Minimum audit events:

```text
proposal_generated
proposal_review_started
proposal_approved_to_send
document_version_created
share_link_created
share_link_revoked
proposal_sent
proposal_viewed
proposal_change_requested
proposal_accepted
signing_consent_accepted
document_signed
signed_pdf_generated
completion_certificate_generated
invoice_created
deposit_link_created
deposit_paid
onboarding_started
rfp_uploaded
rfp_analyzed
rfp_compliance_review_created
rfp_compliance_review_approved
rfp_compliance_review_rejected
```

Audit metadata should include:

- `org_id`
- `user_id` if authenticated
- `actor_scope`: `internal_user`, `external_recipient`, `system`
- `resource_type`
- `resource_id`
- `document_version_id`
- `signature_request_id`
- `ip_address`
- `user_agent`
- event-specific JSON metadata

---

## 13. UI / UX Requirements

---

## 13.1 Seller Dashboard

### Proposal Detail Page

Add lifecycle header:

```text
Generated → Reviewed → Sent → Viewed → Signed → Deposit → Onboarding
```

Each step should show:

- status
- timestamp
- actor
- CTA if action is pending

### Share Modal

Fields:

- recipient name
- recipient email
- expiration date
- require email verification
- require access code
- optional access code
- message/note
- send email now
- copy link

### Timeline

Show a chronological event timeline:

```text
May 6, 2026 10:02 AM — Proposal approved by Damara
May 6, 2026 10:05 AM — Share link created
May 6, 2026 10:07 AM — Client opened link
May 6, 2026 10:09 AM — Client downloaded PDF
May 6, 2026 10:13 AM — Client signed
May 6, 2026 10:14 AM — Deposit invoice created
```

---

## 13.2 Public Client Page

Public page sections:

1. Header
   - company branding
   - document title
   - prepared for
   - prepared by
   - expiration date

2. Proposal/contract body
   - scope
   - deliverables
   - timeline
   - pricing
   - terms
   - next steps

3. Actions
   - Ask question
   - Request changes
   - Download PDF
   - Accept and sign

4. Trust footer
   - document version
   - generated timestamp
   - secure link note
   - contact information

---

## 13.3 Signing Page

Steps:

```text
1. Verify details
2. Consent to electronic records
3. Type signature
4. Confirm and sign
5. Completion
```

Required language for CTA:

```text
I agree and electronically sign this document
```

Avoid vague CTA labels like:

```text
Submit
Continue
Finish
```

---

## 13.4 Completion Page

After signing, show:

- “Signed successfully”
- download signed PDF
- download completion certificate
- pay deposit button, if applicable
- next steps
- contact seller

If deposit is required:

```text
Your proposal is signed. Next step: pay the deposit to start onboarding.
```

If no deposit is required:

```text
Your proposal is signed. The provider will begin onboarding next.
```

---

## 14. PDF and Certificate Generation

### 14.1 Unsigned PDF

Created when document version is locked.

### 14.2 Signed PDF

Created after signature.

Must include:

- final document content
- signature block
- signer name/title/company
- signed timestamp
- optional drawn signature image
- document version metadata

### 14.3 Certificate of Completion

Generated as separate PDF.

Fields:

```text
Document title
Document type
Document version
Document hash
Signer name
Signer email
Signer title
Signer company
Signer IP
Signer user agent
Consent text snapshot
Event timeline
Signed timestamp
Completion timestamp
```

### 14.4 Hashing

Use SHA-256 for:

- unsigned PDF
- signed PDF
- certificate PDF
- content snapshot

Store hashes in DB.

---

## 15. Payment / Deposit Flow

### 15.1 Payment Configuration

Proposal should include payment terms:

```json
{
  "deposit_required": true,
  "deposit_type": "percentage",
  "deposit_amount": 50,
  "currency": "usd",
  "payment_due": "upon_signature"
}
```

### 15.2 Invoice Creation Logic

After signature:

```text
if deposit_required && payment_due = upon_signature:
  create invoice
  create payment link if Stripe enabled
  update proposal status = deposit_pending
else:
  skip payment
  move to onboarding trigger rules
```

### 15.3 Stripe Integration

Phase 1:

- create Checkout Session or payment link
- associate metadata:
  - org_id
  - proposal_id
  - contract_id
  - document_version_id
  - signature_request_id
  - invoice_id

Phase 2:

- Stripe invoice
- Stripe customer mapping
- automatic receipt handling
- retry and failed payment states

### 15.4 QuickBooks Integration

Phase 1:

- create draft invoice after signature
- seller reviews/sends manually

Phase 2:

- auto-send invoice if org setting allows

---

## 16. Onboarding Flow

### 16.1 Trigger Options

Org setting:

```text
after_signature
after_deposit_paid
manual
```

### 16.2 Generated Onboarding Checklist

Default checklist:

```text
Kickoff meeting scheduled
Client stakeholders confirmed
Assets/access requested
Timeline confirmed
Payment schedule confirmed
Project workspace created
Internal owner assigned
First deliverable date confirmed
```

### 16.3 Data Model Option

Add table:

```sql
create table onboarding_runs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  proposal_id uuid references proposals(id) on delete set null,
  contract_id uuid references contracts(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'active', 'completed', 'cancelled')),
  trigger_source text not null,
  checklist jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

---

## 17. RFP-Specific Requirements

### 17.1 RFP Detection

A proposal should be marked as RFP if:

- user selects `RFP` as document type
- uploaded file contains common RFP language
- source metadata indicates RFP
- AI extraction classifies document as RFP with sufficient confidence

### 17.2 RFP Compliance Matrix

Extract:

```text
Requirement ID
Requirement text
Mandatory vs optional
Response location
Evidence/source
Risk level
Owner
Status
```

Statuses:

```text
not_started
drafted
needs_review
approved
missing
exception
```

### 17.3 RFP Risk Flags

Flag:

```text
mandatory requirement missing
unanswered question
pricing conflict
security/compliance claim
HIPAA claim
SOC2 claim
insurance requirement
indemnification clause
unlimited liability
non-standard payment term
required attachment missing
deadline risk
signature authority requirement
```

### 17.4 RFP Send Gate

RFP proposal cannot be sent unless:

- compliance review approved
- mandatory requirements reviewed
- risk flags acknowledged
- pricing approved
- final document version locked
- human approver captured

---

## 18. Notifications

### 18.1 Email Notifications

Events:

- proposal sent to client
- client viewed proposal
- client requested changes
- client signed
- deposit paid
- onboarding started

### 18.2 Slack Notifications

Optional:

```text
New proposal signed: {client_name} — {proposal_title}
Deposit paid: {amount}
Onboarding started: {client_name}
```

### 18.3 In-App Notifications

Add timeline-driven notifications in dashboard.

---

## 19. Error Handling

### 19.1 Public Link Errors

Cases:

- invalid token
- expired token
- revoked token
- max views exceeded
- document version voided
- signing disabled
- payment disabled
- document not found

Do not reveal whether a proposal exists.

Safe message:

```text
This link is unavailable. Please contact the sender for a new link.
```

### 19.2 Signing Errors

Cases:

- signer identity mismatch
- missing consent
- stale document version
- signature already completed
- version voided during signing
- PDF generation failed

If PDF generation fails after signature:

- preserve signature event
- mark status `signed_pdf_failed`
- enqueue retry job
- notify seller
- do not lose signature record

---

## 20. Observability and Metrics

### 20.1 Product Metrics

Track:

- proposals generated
- proposals approved to send
- proposals sent
- proposal open rate
- average time to first view
- signature conversion rate
- average time to signature
- deposit payment rate
- onboarding start rate
- RFP approval rate
- RFP missing requirement rate

### 20.2 Operational Metrics

Track:

- share link creation failures
- public page errors
- signature failures
- PDF generation failures
- payment webhook failures
- onboarding trigger failures
- event logging failures

### 20.3 Security Metrics

Track:

- invalid token attempts
- expired link attempts
- revoked link attempts
- repeated access failures
- suspicious IP/user-agent patterns
- abnormal download activity

---

## 21. Security Requirements

### 21.1 Required

- Token hash only.
- No raw token logging.
- Org-scoped RLS for all internal tables.
- Public API validates token before any data access.
- Signed versions immutable.
- Audit trail append-only.
- Strict field allowlists for document update APIs.
- Server-side HTML sanitization.
- PDF generation from sanitized/approved content.
- Upload MIME and file size validation.
- Rate limiting on public token endpoints.
- CSP for public document pages.
- Revocation support.
- Email verification option.

### 21.2 Recommended

- Access code option.
- Bot protection for public links.
- Cloudflare WAF rules.
- Alerting on repeated invalid token attempts.
- Separate storage path for signed documents.
- Storage RLS by org path.
- Signed URLs with short expiration for PDF downloads.
- Watermark draft documents.

---

## 22. Compliance and Legal Safety Notes

This product should be positioned as a workflow tool, not legal advice.

Recommended footer/disclaimer:

```text
Boots Proposals helps generate, review, share, and manage business proposals and agreements. It does not provide legal advice. Users are responsible for reviewing all documents before sending or signing and should consult legal counsel for documents requiring legal review.
```

Recommended signing disclaimer:

```text
By signing electronically, you agree to conduct this transaction electronically and acknowledge that your electronic signature is intended to have the same effect as a handwritten signature.
```

Recommended AI/RFP disclaimer:

```text
AI-generated RFP responses must be reviewed and approved by an authorized human before submission. Boots Proposals may assist with drafting and compliance checks, but the user is responsible for final accuracy, completeness, and submission.
```

---

## 23. Phased Implementation Plan

---

### Phase 1: Shared Links and View Tracking

Build:

- `document_versions`
- `document_share_links`
- public proposal view page
- secure token flow
- expiration/revocation
- view logging
- dashboard share modal
- dashboard timeline

Exit criteria:

- user can approve proposal
- user can create share link
- client can view approved frozen version
- seller can see view timeline

---

### Phase 2: Signing

Build:

- `signature_requests`
- `signature_events`
- `document_signatures`
- consent screen
- typed signature
- signed PDF
- completion certificate
- status updates
- seller/client notifications

Exit criteria:

- client can sign
- signed PDF generated
- certificate generated
- audit trail complete
- document cannot be silently changed after signing

---

### Phase 3: Invoice / Deposit

Build:

- deposit config
- invoice creation
- Stripe payment link
- webhook handling
- status updates
- manual payment marking

Exit criteria:

- signed proposal can trigger deposit invoice
- payment updates proposal status
- seller sees deposit status

---

### Phase 4: Onboarding

Build:

- onboarding trigger setting
- onboarding checklist generation
- onboarding run table
- dashboard onboarding view
- notification hooks

Exit criteria:

- signed/paid deal can create onboarding checklist
- onboarding status visible
- seller can edit/check off tasks

---

### Phase 5: RFP Compliance Mode

Build:

- RFP detection
- compliance matrix
- risk flags
- human approval gate
- RFP-specific send restrictions
- RFP audit trail

Exit criteria:

- RFP cannot be sent without approval
- missing mandatory items are flagged
- final approved version is locked

---

### Phase 6: External Signing Providers

Build provider abstraction:

```ts
interface SigningProvider {
  createEnvelope(input: CreateEnvelopeInput): Promise<CreateEnvelopeResult>;
  getEnvelopeStatus(providerEnvelopeId: string): Promise<EnvelopeStatus>;
  downloadCertificate(providerEnvelopeId: string): Promise<Buffer>;
}
```

Providers:

- native Boots signing
- DocuSign
- Dropbox Sign
- Adobe Sign

Exit criteria:

- org can choose signing provider
- external certificate can be stored
- internal lifecycle remains consistent

---

## 24. Open Questions

1. Should native signing be enabled for all plans or only paid plans?
2. Should client email verification be mandatory by default?
3. Should access codes be available in Phase 1 or Phase 2?
4. Should signed PDF generation happen synchronously or via background job?
5. Should invoice creation be automatic or require seller approval by default?
6. Should onboarding start after signature or after deposit paid by default?
7. Should proposal acceptance and contract signing be separate actions?
8. Should RFP mode be a separate paid feature?
9. Should external signer comments be stored as formal change requests?
10. Should public links support custom domains per organization?

---

## 25. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---:|---|
| Client signs wrong version | High | Immutable document versions, version IDs, hashes |
| AI-generated RFP answer is inaccurate | High | RFP human approval gate, evidence tracking |
| Link guessed or leaked | High | Random token, token hash, expiration, revocation |
| Public page exposes internal data | High | Safe public payload mapper |
| Signature challenged later | High | consent, attribution, audit trail, document hash, certificate |
| PDF generation fails | Medium | background retry job, preserve signature record |
| Payment webhook fails | Medium | idempotent webhook handler, retry queue |
| User edits signed document | High | signed versions immutable, amendments only |
| RLS misconfiguration | High | service-route validation, tests, org-scoped policies |
| Buyer friction too high | Medium | default simple flow; advanced verification optional |

---

## 26. Test Plan

### Unit Tests

- token generation and hashing
- document version creation
- status transition rules
- consent payload validation
- signature payload validation
- hash generation
- public payload sanitizer
- RFP send gate rules

### Integration Tests

- approve → version → share
- share → public view → event log
- view → accept → consent → sign
- sign → PDF → certificate
- sign → invoice creation
- payment webhook → deposit paid
- deposit paid → onboarding started
- RFP upload → compliance review → approval → send

### Security Tests

- invalid token
- expired token
- revoked token
- max views exceeded
- cross-org access attempt
- public payload does not leak internal fields
- signing disabled kill switch
- public links disabled kill switch
- stale version signing blocked

### Regression Tests

- existing proposal editor still saves drafts
- existing contracts still render
- existing client pages unaffected
- existing upload flow unaffected
- existing RLS tests pass

---

## 27. Definition of Done

Feature is done when:

- Proposal can move through full lifecycle:
  - generated
  - reviewed
  - sent
  - viewed
  - signed
  - invoiced/deposit requested
  - onboarding started
- Every lifecycle state transition is audit logged.
- Client signs immutable locked version.
- Signed PDF and certificate are generated.
- Public links can be expired/revoked.
- RFPs require human approval before sending.
- Kill switches work.
- Tests cover happy paths and major failure paths.
- Documentation exists for setup, operations, and support.

---

## 28. Recommended Repo Files

Create:

```text
docs/prd/proposal-to-signature-revenue-workflow.md
docs/architecture/shared-links-signing-architecture.md
supabase/migrations/20260506000001_add_document_sharing_and_signatures.sql
lib/documents/versioning.ts
lib/documents/share-links.ts
lib/documents/signing.ts
lib/documents/hash.ts
lib/documents/audit-certificate.ts
lib/rfp/compliance.ts
components/documents/ShareDocumentModal.tsx
components/documents/SignatureStatusTimeline.tsx
components/public/DocumentViewer.tsx
components/public/SignatureConsent.tsx
components/public/SignatureComplete.tsx
components/rfp/RfpComplianceChecklist.tsx
```

---

## 29. Strong Product Positioning

Recommended internal product language:

```text
Boots Proposals does not stop at AI-generated drafts. It controls the full revenue workflow from generated proposal to reviewed version, secure client view, electronic signature, deposit, and onboarding.
```

Recommended external language:

```text
Turn meeting notes and client requirements into reviewed, shareable, signable proposals with built-in version control, approval gates, and audit-ready records.
```

Recommended RFP language:

```text
For RFPs, Boots Proposals helps extract requirements, draft responses, flag risk, and require human approval before anything goes out the door.
```

---

## 30. Final Recommendation

Build this in a conservative sequence:

```text
shared links → immutable versions → signing → invoice/deposit → onboarding → RFP compliance
```

Do not start with payment or signing before versioning exists.

The production-safe order is:

```text
First: prove what was sent.
Second: prove who viewed it.
Third: prove what they signed.
Fourth: collect money.
Fifth: start delivery.
```

That is the workflow that will hold up with real clients.
