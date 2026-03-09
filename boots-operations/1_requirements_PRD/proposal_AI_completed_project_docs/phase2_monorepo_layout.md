# Phase 2 Updated worker folder structure
## Vercel control plane + Docker execution plane

---

## Recommended Monorepo Layout 
### Key idea: apps/worker is its own deployable unit. packages/shared shares types/constants only — not business logic.

boots-portal/
  apps/
    web/                      # Next.js (Vercel) control plane
      app/
      components/
      lib/
      ...
    worker/                   # Dockerized execution plane (this is new)
      src/
      Dockerfile
      package.json
      tsconfig.json
      .env.example
      README.md

  packages/
    shared/                   # Shared types + constants (NO runtime coupling)
      src/
        types/
        constants/
        zod/
      package.json
      tsconfig.json

  infra/
    docker/
      docker-compose.yml      # Local orchestration (optional but recommended)
    scripts/
      seed-dev.sql            # Optional: seed data for local testing
    docs/
      runbooks/               # Kill switch / incident runbooks live here

  supabase/
    migrations/
    seed.sql

  .github/
    workflows/
      pr.yml
      deploy-worker.yml       # Build/push worker image + deploy

  package.json
  tsconfig.base.json
  turbo.json (if using Turborepo)
