# Cloudflare Security Setup for Boots Portal

Domain: `portal.bootsagentai.com`
Last updated: 2026-03-02

---

## 1. API Shield — Schema Validation

**Navigate:** Security > API Shield > Endpoint Management

- **Schema file:** `docs/openapi-cloudflare.yaml` (83 operations, 85KB)
- **Action:** Block
- Rejects requests to undefined endpoints or with malformed payloads
- To update: re-upload the yaml file after editing

---

## 2. Rate Limiting Rules

**Navigate:** Security > Security rules > Create rule > Rate limiting rules

### Rule 1: AI Generation Rate Limit

| Field | Value |
|-------|-------|
| Rule name | `AI Generation Rate Limit` |
| If matching | URI Path `wildcard` `/api/brain/*` **OR** URI Path `wildcard` `/api/generate-*` |
| With the same characteristics | `IP` |
| When rate exceeds | `10 requests` per `1 minute` |
| Then | `Block` |
| Duration | `1 minute` |

### Rule 2: Chat Rate Limit

| Field | Value |
|-------|-------|
| Rule name | `Chat Rate Limit` |
| If matching | URI Path `equals` `/api/chat` |
| With the same characteristics | `IP` |
| When rate exceeds | `30 requests` per `1 minute` |
| Then | `Block` |
| Duration | `1 minute` |

### Rule 3: Auth Brute Force Protection

| Field | Value |
|-------|-------|
| Rule name | `Auth Brute Force Protection` |
| If matching | URI Path `wildcard` `/api/auth/*` **OR** URI Path `equals` `/api/auth` |
| With the same characteristics | `IP` |
| When rate exceeds | `10 requests` per `1 minute` |
| Then | `Block` |
| Duration | `10 minutes` |

### Rule 4: Global API Safety Net

| Field | Value |
|-------|-------|
| Rule name | `Global API Rate Limit` |
| If matching | URI Path `wildcard` `/api/*` |
| With the same characteristics | `IP` |
| When rate exceeds | `200 requests` per `1 minute` |
| Then | `Block` |
| Duration | `1 minute` |

---

## 3. Bot Fight Mode

**Navigate:** Security > Bots

- Bot Fight Mode: **ON**
- If Super Bot Fight Mode available (Pro+):
  - Definitely automated: **Block**
  - Likely automated: **Managed Challenge**
  - Verified bots: **Allow**

---

## 4. WAF Managed Rules

**Navigate:** Security > Security rules

- **Cloudflare Managed Ruleset:** Deployed (catches SQLi, XSS, path traversal)
- **Cloudflare OWASP Core Ruleset:** Deployed if available on plan

---

## 5. Health Checks

**Navigate:** Speed > Smart Shield > Health Checks > Manage

| Field | Value |
|-------|-------|
| Name | `Boots Portal API Health` |
| Path | `/api/health` |
| Interval | `60 seconds` |
| Check regions | Eastern North America + Central |
| Retries | `2` |
| Expected response codes | `200` |

### Alert

**Navigate:** Health Checks > Manage > Configure an alert

| Field | Value |
|-------|-------|
| Notification name | `Boots Portal Down` |
| Notification email | (your email) |
| Health checks | Boots Portal API Health |
| Trigger | When health check becomes unhealthy |

---

## 6. DDoS Protection

**Navigate:** Security > DDoS

- HTTP DDoS attack protection: **Active**
- Sensitivity: **High** or **Medium**

---

## 7. Under Attack Mode (Emergency)

**Navigate:** Overview (main domain page)

- Toggle **Under Attack Mode** ON if you see a live attack
- Adds JS challenge to all visitors — use only during active incidents

---

## Updating the OpenAPI Schema

When new API routes are added to the codebase:

1. Edit `docs/openapi-cloudflare.yaml`
2. Validate: `npx @apidevtools/swagger-cli validate docs/openapi-cloudflare.yaml`
3. Check size: must be under 512KB
4. Upload to Cloudflare: Security > API Shield > Endpoint Management > Upload Schema
5. Set action to **Block**

---

## Defense-in-Depth Summary

| Layer | Protection | Blocks at |
|-------|-----------|-----------|
| API Shield | Unknown endpoints, malformed payloads | Cloudflare edge |
| Rate Limiting | Excessive requests per IP | Cloudflare edge |
| Bot Fight Mode | Known bad bots, scrapers | Cloudflare edge |
| WAF Managed Rules | SQLi, XSS, path traversal, OWASP top 10 | Cloudflare edge |
| Health Checks | Alerts when API goes down | Monitoring |
| DDoS Protection | Volumetric/protocol attacks | Cloudflare edge |
| App-level rate limits | Per-endpoint limits in Next.js code | Vercel |
| Supabase RLS | Org-scoped data access | Database |
| Invite codes | Signup gating | Application |
