# The Boots Superpowers Playbook 🦸‍♀️

This guide gives you the "Superpowers" to enhance, fix, and deploy the Boots Proposal System with confidence, leveraging the "Ghost Schema" architecture.

## 🎯 The Golden Rule (Deployment Order)
To prevent crashes, we enforce this strict sequence via GitHub Actions:
1.  **Database:** Migrations apply first (`supabase/migrations`).
2.  **Worker:** Background service updates (`fly.io`).
3.  **Frontend:** User interface updates (`vercel`).

---

## 🛠 Development Workflow (Local)

### 1. Start the Stack
Open 3 terminal tabs:
1.  **Database:** `npx supabase start`
2.  **Worker:** `cd worker && npm run dev`
3.  **Frontend:** `npm run dev`

### 2. Make Database Changes
**Never** edit the schema in the Supabase Dashboard. Always create a migration:
```bash
npx supabase migration new your_change_name
# Edit the file created in supabase/migrations/
npx supabase db reset # Apply locally to verify
```

### 3. Sync Types
After changing the DB schema, update your TypeScript types so the app knows about the new columns:
```bash
npx supabase gen types typescript --local > lib/database.types.ts
```

### 4. Code & Test
- **Frontend:** Edit `app/` or `components/`.
- **Worker:** Edit `worker/src/`.
- **Verify:**
  ```bash
  npm run test        # Unit tests
  npm run test:e2e    # Browser tests
  ```

---

## 🚀 Deployment (The "One-Click" Magic)

When your feature is ready and tested locally:

1.  **Commit & Push:**
    ```bash
    git add .
    git commit -m "feat: add new proposal template"
    git push origin main
    ```

2.  **Watch the Action:**
    - Go to your GitHub Repo > **Actions** tab.
    - Click the running workflow (**"Ghost Schema Deploy Pipeline"**).
    - Watch it execute the 3 steps automatically.

**That's it!** The pipeline handles the complex orchestration.

---

## 🚨 Emergency Fixes

### Scenario: The Worker is crashing in Production
1.  **Check Logs:**
    ```bash
    fly logs -a boots-proposal-worker
    ```
2.  **Fix Code:** Locate the error in `worker/src`.
3.  **Deploy Fix:**
    ```bash
    git commit -m "fix: resolve worker crash"
    git push origin main
    ```

### Scenario: Vercel Deployment Failed
1.  Check the Vercel Dashboard for build errors.
2.  Fix the issue locally (usually a type error or missing env var).
3.  Push the fix.

### Scenario: Database Migration Failed
1.  The pipeline will stop *before* deploying code. Your app is safe!
2.  Fix the SQL file in `supabase/migrations`.
3.  Push the fix.

---

## 🧠 Business Intelligence (BI) Audits

### Inspecting Failures
1.  **Stripe:** Dashboard > Developers > Webhooks > Failed.
2.  **Sentry:** Issues tab.
3.  **Logs:** `fly logs` or Vercel logs.

### AI Analysis
Paste the error JSON into Gemini/Claude:
> "Analyze this error log. Cross-reference it with `worker/src/index.ts` and tell me if it's a code bug, a timeout, or a data issue."

---
*Created by Boots Agent AI - Feb 17, 2026*
