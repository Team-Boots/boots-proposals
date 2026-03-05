#!/bin/bash
# Sync secrets from Vercel to Fly.io
# Usage: ./sync-secrets.sh [--dev | --prod]
# Default: --prod

set -euo pipefail

MODE="${1:---prod}"

if [ "$MODE" = "--dev" ]; then
  ENV="preview"
  FLY_APP="boots-proposal-worker"
  echo "Pulling PREVIEW env from Vercel..."
elif [ "$MODE" = "--prod" ]; then
  ENV="production"
  FLY_APP="boots-proposal-worker"
  echo "Pulling PRODUCTION env from Vercel..."
else
  echo "Usage: ./sync-secrets.sh [--dev | --prod]"
  exit 1
fi

vercel env pull ".env.$ENV" --yes --environment "$ENV"

KEYS_TO_SYNC=(
  "NEXT_PUBLIC_SUPABASE_URL"
  "NEXT_PUBLIC_SUPABASE_ANON_KEY"
  "SUPABASE_SERVICE_ROLE_KEY"
  "ANTHROPIC_API_KEY"
  "STRIPE_WEBHOOK_SECRET"
  "STRIPE_SECRET_KEY"
)

echo "Syncing keys to Fly.io ($FLY_APP)..."

for KEY in "${KEYS_TO_SYNC[@]}"; do
  VALUE=$(grep "^$KEY=" ".env.$ENV" | cut -d'=' -f2- | tr -d '"')
  if [ -n "$VALUE" ]; then
    echo "  -> Setting $KEY"
    fly secrets set "$KEY=$VALUE" --app "$FLY_APP"
  else
    echo "  Warning: $KEY not found in .env.$ENV"
  fi
done

# Cleanup pulled env file
rm -f ".env.$ENV"

echo "Sync complete!"
