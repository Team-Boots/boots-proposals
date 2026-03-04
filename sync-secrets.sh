#!/bin/bash
# Sync secrets from Vercel to Fly.io

# 1. Pull from Vercel
echo "📥 Pulling production env from Vercel..."
vercel env pull .env.production --yes --environment production

# 2. Extract specific keys to sync
KEYS_TO_SYNC=(
  "NEXT_PUBLIC_SUPABASE_URL"
  "NEXT_PUBLIC_SUPABASE_ANON_KEY"
  "SUPABASE_SERVICE_ROLE_KEY"
  "ANTHROPIC_API_KEY"
  "STRIPE_WEBHOOK_SECRET"
  "STRIPE_SECRET_KEY"
)

echo "🚀 Syncing keys to Fly.io worker..."

for KEY in "${KEYS_TO_SYNC[@]}"; do
  VALUE=$(grep "^$KEY=" .env.production | cut -d'=' -f2- | tr -d '"')
  if [ ! -z "$VALUE" ]; then
    echo "  -> Setting $KEY"
    fly secrets set "$KEY=$VALUE" --app boots-proposal-worker
  else
    echo "  ⚠️ $KEY not found in .env.production"
  fi
done

echo "✅ Sync complete!"
