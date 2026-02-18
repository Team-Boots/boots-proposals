# Monitoring & Alerts Setup

Quick-start guide for launch-day observability.

## 1. Sentry Alert Rules

Sentry is already integrated in both the **Vercel frontend** (`instrumentation.ts`) and the **Fly.io worker** (`worker/src/sentry.ts`).

### Create alert rules in Sentry dashboard

1. Go to **Alerts > Create Alert Rule**.
2. **Frontend error spike:**
   - Conditions: `event.type:error` in project `boots-proposals`
   - Trigger: More than **5 events** in **10 minutes**
   - Action: Email + Slack (or just email to start)
3. **Worker error spike:**
   - Conditions: `event.type:error` in project `boots-proposal-worker`
   - Trigger: More than **3 events** in **10 minutes**
   - Action: Email notification
4. **New issue alert** (both projects):
   - Trigger: First occurrence of a new issue
   - Action: Email notification

### Recommended: performance alerts

- P95 transaction duration > 30s for `generate_proposal` handler
- P95 transaction duration > 10s for `extract_text` handler

## 2. UptimeRobot (Worker Health Check)

The worker exposes a health check at `https://boots-proposal-worker.fly.dev/health`.

1. Sign up at [uptimerobot.com](https://uptimerobot.com) (free tier: 50 monitors, 5-min interval).
2. Create a new **HTTP(S) monitor**:
   - URL: `https://boots-proposal-worker.fly.dev/health`
   - Interval: 5 minutes
   - Alert contacts: your email + phone (SMS)
3. Expected response: `200 OK` with `{"status":"ok","started_at":"..."}`.

## 3. Stripe Webhook Failure Notifications

1. Go to **Stripe Dashboard > Developers > Webhooks**.
2. Click your endpoint (`/api/webhooks`).
3. Under **Settings**, enable **Email notifications on failure**.
4. Stripe will email you when webhooks fail 3+ consecutive times.

## 4. Vercel Deployment Notifications

1. Go to **Vercel Dashboard > Project Settings > Notifications**.
2. Enable email notifications for:
   - Deployment failed
   - Domain configuration issues

## Summary

| What | Tool | Alerts |
|------|------|--------|
| Frontend errors | Sentry | Email on spike (>5 in 10 min) |
| Worker errors | Sentry | Email on spike (>3 in 10 min) |
| Worker uptime | UptimeRobot | SMS + email when down |
| Payment failures | Stripe | Email on webhook failures |
| Deploy failures | Vercel | Email on failed builds |
