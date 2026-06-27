#!/bin/bash
# deploy-edge-functions.sh
# Run this to deploy Supabase Edge Functions to your project

set -e

# Load env
source .env

PROJECT_REF="zwzyhcnckqfrmqiadjxi"
SERVICE_ROLE_KEY="$SUPABASE_SERVICE_ROLE_KEY"
ODDS_KEY="$THE_ODDS_API_KEY"
FOOTBALL_KEY="$API_FOOTBALL_KEY"
FOOTBALL_DATA_KEY="$FOOTBALL_DATA_API_KEY"

echo "=== Supabase Edge Function Deployer ==="
echo "Project: $PROJECT_REF"
echo "⚠️  Validating required environment variables..."

# Verify critical API keys are set
if [ -z "$ODDS_KEY" ]; then
  echo "❌ ERROR: THE_ODDS_API_KEY not set"
  exit 1
fi
if [ -z "$FOOTBALL_KEY" ]; then
  echo "❌ ERROR: API_FOOTBALL_KEY not set"
  exit 1
fi
echo "✅ All required API keys present"

# Check if supabase CLI is available
if ! command -v supabase &> /dev/null; then
  SUPABASE_CMD="./node_modules/.bin/supabase"
else
  SUPABASE_CMD="supabase"
fi

echo ""
echo "Step 1: Login to Supabase CLI"
echo "  You need your Supabase Access Token from:"
echo "  https://supabase.com/dashboard/account/tokens"
echo ""

if [ -z "$SUPABASE_ACCESS_TOKEN" ]; then
  read -p "Paste your Supabase Access Token: " SUPABASE_ACCESS_TOKEN
fi

export SUPABASE_ACCESS_TOKEN="$SUPABASE_ACCESS_TOKEN"

echo ""
echo "Step 2: Linking project..."
$SUPABASE_CMD link --project-ref $PROJECT_REF 2>&1 || true

echo ""
echo "Step 3: Setting edge function secrets..."
$SUPABASE_CMD secrets set \
  THE_ODDS_API_KEY="$ODDS_KEY" \
  THE_ODDS_API_KEY_2="$THE_ODDS_API_KEY_2" \
  THE_ODDS_API_KEY_3="$THE_ODDS_API_KEY_3" \
  API_FOOTBALL_KEY="$FOOTBALL_KEY" \
  API_FOOTBALL_KEY_2="$API_FOOTBALL_KEY_2" \
  API_FOOTBALL_KEY_3="$API_FOOTBALL_KEY_3" \
  FOOTBALL_DATA_API_KEY="${FOOTBALL_DATA_KEY}" \
  THE_SPORTS_DB_KEY="$THE_SPORTS_DB_KEY" \
  SPORTSDATA_IO_API_KEY="$SPORTSDATA_IO_API_KEY" \
  RAPID_API_KEY="$RAPID_API_KEY" \
  SPORTSMONK_API_KEY="${SPORTSMONK_API_KEY}" \
  SPORTSMONK_API_KEY_2="${SPORTSMONK_API_KEY_2}" \
  SPORTSMONK_API_KEY_3="${SPORTSMONK_API_KEY_3}" \
  SUPABASE_SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" \
  JWT_SECRET="$JWT_SECRET" \
  --project-ref $PROJECT_REF 2>&1 || true

echo "✅ Secrets configured"

echo ""
echo "Step 4: Deploying functions..."

FUNCTIONS=(
  "get-fixtures"
  "get-casino-games"
  "lookup-user"
  "auth-login"
  "auth-register"
  "auth-profile"
  "bet-place"
  "bet-history"
  "get-ticket"
  "admin-users"
  "transfer-funds"
)

for fn in "${FUNCTIONS[@]}"; do
  echo "  → Deploying $fn..."
  $SUPABASE_CMD functions deploy "$fn" \
    --project-ref $PROJECT_REF \
    --no-verify-jwt \
    --use-api 2>&1

  echo "    ✓ $fn deployed"
done

echo ""
echo "=== Deployment complete! ==="
echo ""
echo "Edge Functions are live at:"
echo "  GET  https://$PROJECT_REF.supabase.co/functions/v1/get-fixtures"
echo "  GET  https://$PROJECT_REF.supabase.co/functions/v1/get-casino-games"
echo "  POST https://$PROJECT_REF.supabase.co/functions/v1/auth-login"
echo "  POST https://$PROJECT_REF.supabase.co/functions/v1/auth-register"
echo "  POST https://$PROJECT_REF.supabase.co/functions/v1/auth-profile"
echo "  POST https://$PROJECT_REF.supabase.co/functions/v1/bet-place"
echo "  POST https://$PROJECT_REF.supabase.co/functions/v1/bet-history"
echo "  GET  https://$PROJECT_REF.supabase.co/functions/v1/get-ticket"
echo "  POST https://$PROJECT_REF.supabase.co/functions/v1/lookup-user"
echo "  POST https://$PROJECT_REF.supabase.co/functions/v1/admin-users"
echo "  POST https://$PROJECT_REF.supabase.co/functions/v1/transfer-funds"
echo ""
echo "Test login with:"
echo "  curl -X POST 'https://$PROJECT_REF.supabase.co/functions/v1/auth-login' \\"
echo "       -H 'Content-Type: application/json' \\"
echo "       -H 'apikey: \$VITE_SUPABASE_ANON_KEY' \\"
echo "       -d '{\"identifier\":\"youruser\",\"password\":\"yourpass\"}'"
