#!/bin/bash
# Validate Production Configuration
# This script verifies that all required environment variables, edge functions,
# and database configurations are properly set for production deployment.

set -e

echo "╔════════════════════════════════════════════════════════════════╗"
echo "║     BETTING PLATFORM - PRODUCTION CONFIGURATION VALIDATOR     ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

# Load environment file
if [ ! -f .env ]; then
  echo "❌ ERROR: .env file not found. Please create .env with required variables."
  exit 1
fi

source .env

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Counters
ERRORS=0
WARNINGS=0
SUCCESSES=0

# Helper functions
check_success() {
  echo -e "${GREEN}✅ $1${NC}"
  ((SUCCESSES++))
}

check_error() {
  echo -e "${RED}❌ $1${NC}"
  ((ERRORS++))
}

check_warning() {
  echo -e "${YELLOW}⚠️  $1${NC}"
  ((WARNINGS++))
}

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "1. ENVIRONMENT VARIABLES CHECK"
echo "═══════════════════════════════════════════════════════════════"
echo ""

# Check critical API keys
if [ -z "$THE_ODDS_API_KEY" ]; then
  check_error "THE_ODDS_API_KEY not set"
else
  check_success "THE_ODDS_API_KEY is set"
fi

if [ -z "$API_FOOTBALL_KEY" ]; then
  check_error "API_FOOTBALL_KEY not set"
else
  check_success "API_FOOTBALL_KEY is set"
fi

if [ -z "$FOOTBALL_DATA_API_KEY" ]; then
  check_warning "FOOTBALL_DATA_API_KEY not set (optional fallback)"
else
  check_success "FOOTBALL_DATA_API_KEY is set"
fi

if [ -z "$JWT_SECRET" ]; then
  check_error "JWT_SECRET not set"
else
  check_success "JWT_SECRET is set"
fi

if [ -z "$SUPABASE_URL" ]; then
  check_error "SUPABASE_URL not set"
else
  check_success "SUPABASE_URL is set"
fi

if [ -z "$SUPABASE_SERVICE_ROLE_KEY" ]; then
  check_error "SUPABASE_SERVICE_ROLE_KEY not set"
else
  check_success "SUPABASE_SERVICE_ROLE_KEY is set"
fi

if [ -z "$VITE_SUPABASE_ANON_KEY" ]; then
  check_error "VITE_SUPABASE_ANON_KEY not set"
else
  check_success "VITE_SUPABASE_ANON_KEY is set"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "2. EDGE FUNCTIONS CONFIGURATION CHECK"
echo "═══════════════════════════════════════════════════════════════"
echo ""

# Check if all required edge functions exist
FUNCTIONS=(
  "get-fixtures"
  "get-casino-games"
  "auth-login"
  "auth-register"
  "auth-profile"
  "bet-place"
  "bet-history"
  "get-ticket"
  "lookup-user"
  "admin-users"
  "transfer-funds"
)

for fn in "${FUNCTIONS[@]}"; do
  if [ -d "supabase/functions/$fn" ]; then
    check_success "Edge function '$fn' exists"
  else
    check_error "Edge function '$fn' NOT found"
  fi
done

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "3. DATABASE SCHEMA CHECK"
echo "═══════════════════════════════════════════════════════════════"
echo ""

# Check critical migration files
if [ -f "supabase/migrations/007_complete_production_rebuild.sql" ]; then
  check_success "Migration 007 (production rebuild) exists"
else
  check_error "Migration 007 NOT found"
fi

if [ -f "supabase/migrations/009_add_extended_markets.sql" ]; then
  check_success "Migration 009 (extended markets) exists"
else
  check_warning "Migration 009 (extended markets) NOT found - optional but recommended"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "4. CRITICAL FILES & PATHS CHECK"
echo "═══════════════════════════════════════════════════════════════"
echo ""

if [ -f "supabase/config.toml" ]; then
  check_success "supabase/config.toml exists"
else
  check_error "supabase/config.toml NOT found"
fi

if [ -f "package.json" ]; then
  check_success "package.json exists"
else
  check_error "package.json NOT found"
fi

if [ -f "vite.config.ts" ]; then
  check_success "vite.config.ts exists"
else
  check_error "vite.config.ts NOT found"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "5. ENVIRONMENT VARIABLE USAGE AUDIT"
echo "═══════════════════════════════════════════════════════════════"
echo ""

# Check for potential issues in edge functions
echo "Checking edge function variable references..."

if grep -r "THE_ODDS_API_KEY" supabase/functions/ > /dev/null; then
  check_success "THE_ODDS_API_KEY is used in edge functions"
else
  check_warning "THE_ODDS_API_KEY not found in any edge function"
fi

if grep -r "API_FOOTBALL_KEY" supabase/functions/ > /dev/null; then
  check_success "API_FOOTBALL_KEY is used in edge functions"
else
  check_error "API_FOOTBALL_KEY not found in any edge function"
fi

if grep -r "FOOTBALL_DATA_API_KEY" supabase/functions/ > /dev/null; then
  check_success "FOOTBALL_DATA_API_KEY is used in edge functions"
else
  check_warning "FOOTBALL_DATA_API_KEY not found in edge functions (fallback)"
fi

if grep -r "JWT_SECRET" supabase/functions/ > /dev/null; then
  check_success "JWT_SECRET is used in edge functions"
else
  check_error "JWT_SECRET not found in any edge function"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "6. DEPLOYMENT SCRIPT VERIFICATION"
echo "═══════════════════════════════════════════════════════════════"
echo ""

if grep -q "API_FOOTBALL_KEY" deploy-edge-functions.sh; then
  check_success "deploy-edge-functions.sh sets API_FOOTBALL_KEY"
else
  check_error "deploy-edge-functions.sh does NOT set API_FOOTBALL_KEY"
fi

if grep -q "get-casino-games" deploy-edge-functions.sh; then
  check_success "get-casino-games is in deployment functions list"
else
  check_error "get-casino-games is NOT in deployment functions list"
fi

if grep -q "admin-users" deploy-edge-functions.sh; then
  check_success "admin-users is in deployment functions list"
else
  check_warning "admin-users is NOT in deployment functions list (admin feature)"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "7. CASINO SYSTEM CHECK"
echo "═══════════════════════════════════════════════════════════════"
echo ""

if grep -q "get-casino-games" src/pages/Casino.tsx; then
  check_success "Casino.tsx calls get-casino-games edge function"
else
  check_error "Casino.tsx does not call get-casino-games"
fi

if grep -q "get-casino-games" src/pages/LiveCasino.tsx; then
  check_success "LiveCasino.tsx calls get-casino-games edge function"
else
  check_error "LiveCasino.tsx does not call get-casino-games"
fi

if [ -f "supabase/functions/get-casino-games/index.ts" ]; then
  check_success "get-casino-games edge function exists"
else
  check_error "get-casino-games edge function NOT found"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "8. SECURITY CHECK"
echo "═══════════════════════════════════════════════════════════════"
echo ""

if grep -q ".env" .gitignore 2>/dev/null; then
  check_success ".env is in .gitignore"
else
  check_warning ".env might not be in .gitignore (add it for security)"
fi

# Check for exposed API keys in source code
if grep -r "THE_ODDS_API_KEY=" src/ 2>/dev/null; then
  check_error "Exposed API key found in src/"
else
  check_success "No hardcoded THE_ODDS_API_KEY in src/"
fi

if grep -r "API_FOOTBALL_KEY=" src/ 2>/dev/null; then
  check_error "Exposed API key found in src/"
else
  check_success "No hardcoded API_FOOTBALL_KEY in src/"
fi

echo ""
echo "═══════════════════════════════════════════════════════════════"
echo "SUMMARY"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo -e "✅ Passed:  ${GREEN}$SUCCESSES${NC}"
echo -e "⚠️  Warnings: ${YELLOW}$WARNINGS${NC}"
echo -e "❌ Errors:   ${RED}$ERRORS${NC}"
echo ""

if [ $ERRORS -eq 0 ]; then
  echo -e "${GREEN}🎉 All checks passed! System is ready for production.${NC}"
  echo ""
  echo "NEXT STEPS:"
  echo "1. Verify all environment variables are set in Supabase Edge Function settings"
  echo "2. Run: npm run build"
  echo "3. Deploy frontend to your hosting (Vercel, Netlify, etc.)"
  echo "4. Test Casino and Live Casino pages"
  echo "5. Monitor logs for any errors"
  echo ""
  exit 0
else
  echo -e "${RED}❌ Configuration issues detected!${NC}"
  echo ""
  echo "REQUIRED ACTIONS:"
  echo "1. Fix all errors listed above"
  echo "2. Update .env with missing variables"
  echo "3. Re-run this validation script"
  echo ""
  exit 1
fi
