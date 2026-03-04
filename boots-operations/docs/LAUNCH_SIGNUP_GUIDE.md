# Launch Signup Counter & Waitlist — User Guide

## How It Works

The system tracks how many organizations have signed up and compares against a **15-spot launch limit**. Everything is automatic:

- **Under 15 signups**: Landing and pricing pages show "X of 15 launch spots claimed" with a pulsing red badge
- **At 15 signups**: Badge switches to "Launch pricing sold out", a waitlist email form appears, and the Starter CTA changes to "Join Waitlist"
- **Admin dashboard**: Shows a progress bar (X/15) and waitlist count at `/admin/ai-usage`

---

## Checking Current Signup Count

### Option 1: Public API (no login needed)

Visit in your browser or curl:

```
https://boots-proposals.vercel.app/api/public/signup-count
```

Returns:
```json
{
  "count": 3,
  "limit": 15,
  "remaining": 12,
  "soldOut": false
}
```

### Option 2: Admin Dashboard

1. Log in as `damara@bootsagentai.com`
2. Go to `/admin/ai-usage`
3. Look for the "Launch Signups" card with the progress bar

### Option 3: Supabase SQL Editor

```sql
SELECT COUNT(*) FROM organizations;
```

---

## Managing the Waitlist

### View all waitlist emails

In the Supabase SQL Editor:

```sql
SELECT email, source, created_at
FROM waitlist
ORDER BY created_at DESC;
```

The `source` column tells you where they signed up from: `landing`, `pricing`, or `direct`.

### Export waitlist to CSV

```sql
COPY (SELECT email, source, created_at FROM waitlist ORDER BY created_at)
TO STDOUT WITH CSV HEADER;
```

Or use the Supabase Table Editor UI — click on `waitlist` table, then export.

### Remove a waitlist entry

```sql
DELETE FROM waitlist WHERE email = 'someone@example.com';
```

---

## Changing the Launch Limit

The limit is set in one place:

**File:** `app/api/public/signup-count/route.ts` — line 4

```typescript
const LAUNCH_LIMIT = 15;
```

Change this number, push to main, and Vercel auto-deploys. The landing page, pricing page, and admin dashboard all read from this endpoint, so they update automatically.

---

## Manually Testing the Sold-Out State

To test what things look like when sold out without actually having 15 signups:

1. Temporarily change `LAUNCH_LIMIT` to a number equal to or below your current org count (e.g., `1`)
2. Push to Vercel or test locally
3. Visit the landing page — you should see "sold out" badge + waitlist form
4. **Remember to change it back** before going live

---

## What Counts as a "Signup"

The counter counts **organizations**, not individual users. Each new user who signs up gets an auto-provisioned organization, so in practice 1 signup = 1 org. Team members added to an existing org do NOT increase the count.

The query is:
```sql
SELECT COUNT(*) FROM organizations;
```

If you need to exclude test orgs, you'd modify the query in `app/api/public/signup-count/route.ts` to filter them out (e.g., by adding `.neq('id', 'your-test-org-id')`).

---

## Caching

The signup count endpoint has a 60-second CDN cache (`Cache-Control: public, s-maxage=60`). This means:

- After a new signup, the count may take up to 60 seconds to update on the landing/pricing pages
- The admin dashboard fetches fresh on each page load (no CDN for authenticated routes)
- If you need instant updates during a demo, add `?nocache=1` — though the current implementation doesn't bust cache, you can temporarily remove the cache header

---

## Rate Limiting

The waitlist endpoint is rate-limited to **10 submissions per minute per IP** (reuses the `auth` rate limit config). This prevents spam without blocking legitimate signups.

---

## After Launch Pricing Ends

When you're ready to remove the launch pricing scarcity:

1. Set `LAUNCH_LIMIT` to a very high number (e.g., `9999`), or
2. Remove the signup count fetch + badge logic from `app/(public)/page.tsx` and `app/(public)/pricing/page.tsx`
3. The waitlist table can stay — it's useful contact data regardless
