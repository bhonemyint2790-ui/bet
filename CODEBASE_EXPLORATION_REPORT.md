# Codebase Exploration Report - Betting Project 2
**Date**: May 5, 2026  
**Scope**: Full environment variables, casino integration, edge functions, and database schema audit

---

## 1. ENVIRONMENT VARIABLES ANALYSIS

### 1.1 API Keys Usage Summary
| Variable | Used In | Status | Notes |
|----------|---------|--------|-------|
| `THE_ODDS_API_KEY` | get-fixtures (edge function) | ✅ ACTIVE | Fetches real-time odds from The Odds API |
| `API_FOOTBALL_KEY` | get-fixtures (edge function) | ✅ ACTIVE | Primary fixture source; API-Football v3 |
| `FOOTBALL_DATA_API_KEY` | get-fixtures (edge function) | ✅ ACTIVE | Fallback fixture source; football-data.org |
| `SPORTSMONK_API_KEY` | server/services/sync-service.cjs | ⚠️ BACKEND ONLY | Not used in deployed edge functions; for server-side sync service |
| `JWT_SECRET` | _shared/jwt.ts (all auth functions) | ✅ ACTIVE | JWT token generation/verification |
| `SUPABASE_SERVICE_ROLE_KEY` | All edge functions | ✅ ACTIVE | Database access; set in deploy script |

### 1.2 Additional API Keys Found
| Variable | Usage | Status |
|----------|-------|--------|
| `THE_ODDS_API_KEY_2` | Not found in codebase | ⚠️ UNUSED - Duplicate key |
| `THE_ODDS_API_KEY_3` | Not found in codebase | ⚠️ UNUSED - Duplicate key |
| `SPORTSMONK_API_KEY_2` | Not found in codebase | ⚠️ UNUSED - Duplicate key |
| `SPORTSDATA_IO_API_KEY` | server/services/sync-service.cjs | ⚠️ BACKEND ONLY |
| `THE_SPORTS_DB_KEY` | Not found in codebase | ⚠️ UNUSED |

### 1.3 Deploy Script Analysis
**File**: [deploy-edge-functions.sh](deploy-edge-functions.sh)

Sets these secrets:
```bash
THE_ODDS_API_KEY="$ODDS_KEY"
SUPABASE_SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY"
JWT_SECRET="$JWT_SECRET"
```

**⚠️ ISSUE**: 
- Deploy script does NOT set `FOOTBALL_DATA_API_KEY` or `API_FOOTBALL_KEY`
- Edge functions expect these variables but they won't be available in production unless manually set
- **FIX REQUIRED**: Add to deploy-edge-functions.sh:
  ```bash
  FOOTBALL_DATA_API_KEY="$FOOTBALL_DATA_API_KEY"
  API_FOOTBALL_KEY="$API_FOOTBALL_KEY"
  ```

### 1.4 Secrets & Configuration Mismatches

| Issue | Impact | Severity |
|-------|--------|----------|
| Missing `API_FOOTBALL_KEY` in deploy script | get-fixtures edge function won't fetch from API-Football (primary source) | 🔴 CRITICAL |
| Missing `FOOTBALL_DATA_API_KEY` in deploy script | Fallback fixture source unavailable | 🟠 HIGH |
| Unused duplicate API keys (KEY_2, KEY_3) | Configuration bloat; potential confusion | 🟡 LOW |
| `.env` file exposed with real credentials | Security risk if repo is public | 🔴 CRITICAL |

---

## 2. CASINO/LIVE CASINO INTEGRATION STATUS

### 2.1 Provider Integrations
**Status**: ❌ NO REAL PROVIDER INTEGRATIONS

Found casino provider references in code:
- **Pragmatic Play**: Demo links only (demogamesfree.pragmaticplay.net)
- **NetEnt**: Hardcoded provider name, no API integration
- **Habanero**: Listed in frontend, not implemented
- **Play'n GO**: Listed in frontend, not implemented
- **Red Tiger**: Listed in frontend, not implemented
- **Evolution**: Demo links only
- **Spribe**: Demo link to Aviator game

### 2.2 API Calls to Casino Providers
**Status**: ❌ NONE FOUND

No actual API calls to:
- Pragmatic Play API
- NetEnt API
- Evolution API
- Any other provider API

All games are static records in the database pointing to demo websites.

### 2.3 Casino Game Loading Flow
1. **Frontend** ([src/pages/Casino.tsx](src/pages/Casino.tsx), [src/pages/LiveCasino.tsx](src/pages/LiveCasino.tsx))
   - Calls `callEdgeFunction('get-casino-games', { body: {} })`
   - Filters by category (`'slots'` vs `'live'`)
   
2. **Edge Function** ([supabase/functions/get-casino-games/index.ts](supabase/functions/get-casino-games/index.ts))
   - Reads from `casino_games` database table
   - Filters: `is_active = true` and `category = ?`
   - Orders by priority DESC
   
3. **Database** ([supabase/migrations/007_complete_production_rebuild.sql](supabase/migrations/007_complete_production_rebuild.sql#L1356))
   - Hardcoded 7 sample games in migration
   - No real-time game synchronization

### 2.4 Database Records
Sample data inserted:
```
1. Spribe / crash / Aviator
2. Pragmatic Play / slots / Gates of Olympus
3. Pragmatic Play / slots / Sweet Bonanza
4. Pragmatic Play / slots / Sugar Rush
5. Pragmatic Play / slots / Big Bass Bonanza
6. Pragmatic Play / live / Mega Wheel
7. Evolution / live / Monopoly Live
```

All point to demo/marketing URLs, not production game servers.

### 2.5 Demo Mode Indicators
- ✅ **Detected**: `demo_url` field in all records
- ✅ **Detected**: All URLs are demo sites (demogamesfree.pragmaticplay.net, images.unsplash.com)
- ⚠️ **No fallback detection**: Code doesn't distinguish between demo and production mode

### 2.6 Frontend Hardcoded Providers
**File**: [src/pages/Casino.tsx](src/pages/Casino.tsx#L5-L13)
```typescript
const providers = [
  { name: "All", count: 1204 },
  { name: "Pragmatic Play", count: 182 },
  { name: "NetEnt", count: 94 },
  { name: "Habanero", count: 72 },
  { name: "Play'n GO", count: 115 },
  { name: "Red Tiger", count: 88 },
  { name: "Playson", count: 45 },
];
```

**⚠️ ISSUE**: These are mock counts. No actual provider filtering implemented.

---

## 3. EDGE FUNCTIONS COMPLETENESS ANALYSIS

### 3.1 All Edge Functions in `/supabase/functions/`

| Function | Deployed? | Environment Deps | Status |
|----------|-----------|------------------|--------|
| `_shared/` | N/A | - | Utility: cors.ts, jwt.ts |
| `auth-login` | ✅ YES | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET | Active |
| `auth-register` | ✅ YES | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET | Active |
| `auth-profile` | ✅ YES | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET | Active |
| `bet-place` | ✅ YES | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY | Active |
| `bet-history` | ✅ YES | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET | Active |
| `get-fixtures` | ✅ YES | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, THE_ODDS_API_KEY, FOOTBALL_DATA_API_KEY, API_FOOTBALL_KEY | ⚠️ Missing keys in deploy |
| `get-ticket` | ✅ YES | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY | Active |
| `lookup-user` | ✅ YES | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY | Active |
| `admin-users` | ❌ **NOT DEPLOYED** | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET | Admin function |
| `get-casino-games` | ❌ **NOT DEPLOYED** | SUPABASE_URL, SUPABASE_ANON_KEY | Casino function |
| `transfer-funds` | ❌ **NOT DEPLOYED** | SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET | Fund transfer |

### 3.2 Deployed Functions (in [deploy-edge-functions.sh](deploy-edge-functions.sh))
```bash
FUNCTIONS=(
  "get-fixtures"
  "lookup-user"
  "auth-login"
  "auth-register"
  "auth-profile"
  "bet-place"
  "bet-history"
  "get-ticket"
)
```
**Total**: 8 functions deployed

### 3.3 Functions NOT Being Deployed

#### 3.3.1 `admin-users` ❌
- **Purpose**: Admin user management (list, stats, create, update, delete)
- **Dependencies**: JWT verification, admin role check
- **File**: [supabase/functions/admin-users/index.ts](supabase/functions/admin-users/index.ts)
- **Status**: Exists but not deployed
- **Impact**: Admin panel cannot access user management APIs

#### 3.3.2 `get-casino-games` ❌
- **Purpose**: Fetch active casino games from database
- **Dependencies**: SUPABASE_ANON_KEY (not service role)
- **File**: [supabase/functions/get-casino-games/index.ts](supabase/functions/get-casino-games/index.ts)
- **Status**: Exists but not deployed
- **Impact**: Casino & Live Casino pages will fail - they call this function
- **⚠️ CRITICAL**: Frontend already integrated but edge function won't be available

#### 3.3.3 `transfer-funds` ❌
- **Purpose**: Admin/agent fund transfers to users
- **Dependencies**: JWT verification, admin role check
- **File**: [supabase/functions/transfer-funds/index.ts](supabase/functions/transfer-funds/index.ts)
- **Status**: Exists but not deployed
- **Impact**: Cannot transfer funds to user accounts

### 3.4 Environment Variables by Function

**Edge functions expecting `API_FOOTBALL_KEY`**:
- [supabase/functions/get-fixtures/index.ts](supabase/functions/get-fixtures/index.ts#L144)
  ```typescript
  const apiFootballKey = Deno.env.get("API_FOOTBALL_KEY");
  ```

**Edge functions expecting `FOOTBALL_DATA_API_KEY`**:
- [supabase/functions/get-fixtures/index.ts](supabase/functions/get-fixtures/index.ts#L86)
  ```typescript
  const footballDataKey = Deno.env.get("FOOTBALL_DATA_API_KEY");
  ```

**⚠️ None of these are set in deploy script!**

---

## 4. DATABASE SCHEMA VERIFICATION

### 4.1 Fixtures Table Schema ✅
**File**: [supabase/migrations/007_complete_production_rebuild.sql](supabase/migrations/007_complete_production_rebuild.sql#L90)

**Columns**:
```sql
id (BIGINT PRIMARY KEY)
league_id, league_name, league_flag
home_team, away_team, home_logo, away_logo
score_h, score_a (goal counts)
status ('upcoming', 'live', 'finished')
minute (elapsed match time)
starting_at (TIMESTAMPTZ)
odds_1, odds_x, odds_2 (NUMERIC(10,2)) ✅
odds_over, odds_under (NUMERIC(10,2)) ✅
priority_score, tier, overround
totals_point (target for over/under)
sport, source, is_locked
created_at, updated_at
```

**Status**: ✅ COMPLETE for basic betting

### 4.2 Extended Markets (Pending Migration)
**File**: [supabase/migrations/009_add_extended_markets.sql](supabase/migrations/009_add_extended_markets.sql)

**New Columns** (not yet in production):
```sql
odds_dc_1x (Double Chance: Home or Draw)
odds_dc_12 (Double Chance: Home or Away)
odds_dc_x2 (Double Chance: Draw or Away)
odds_dnb_1 (Draw No Bet: Home)
odds_dnb_2 (Draw No Bet: Away)
```

**Status**: 
- ⚠️ Defined in migration 009 (pending)
- ✅ Referenced in frontend ([src/hooks/useFixtures.ts](src/hooks/useFixtures.ts#L16-L20))
- ❌ Not populated by get-fixtures edge function

**Migration required**: `supabase db push` (mentioned in [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md#L6))

### 4.3 Casino Games Table ✅
**File**: [supabase/migrations/007_complete_production_rebuild.sql](supabase/migrations/007_complete_production_rebuild.sql#L204)

**Columns**:
```sql
id (UUID PRIMARY KEY)
provider (TEXT)
category ('slots', 'live', 'crash', etc.)
title (game name)
image_url (thumbnail)
demo_url (demo/production link)
is_active (BOOLEAN, default TRUE)
priority (INTEGER, for ordering)
created_at (TIMESTAMPTZ)
```

**Indexes**:
- `idx_casino_games_active_priority` on (is_active, priority DESC)
- `idx_casino_games_category` on (category)

**RLS Policies**:
- `casino_games_public_read`: Anyone can SELECT
- `casino_games_service_write`: Service role can INSERT/UPDATE/DELETE

**Sample Data**: 7 games inserted
**Status**: ✅ COMPLETE and ready for use

### 4.4 RLS Policies Audit

| Table | Policy | Access | Status |
|-------|--------|--------|--------|
| fixtures | fixtures_public_read | SELECT TRUE (anyone) | ✅ Public |
| fixtures | fixtures_service_write | All operations, service_role only | ✅ Protected |
| casino_games | casino_games_public_read | SELECT TRUE (anyone) | ✅ Public |
| casino_games | casino_games_service_write | All, service_role only | ✅ Protected |
| profiles | profiles_read_own | auth.uid() = id | ✅ Protected |
| bets | bets_read_own | auth.uid() = user_id | ✅ Protected |
| bet_codes | bet_codes_public_read | SELECT TRUE (anyone) | ✅ Public |

---

## 5. SECURITY AUDIT: HARDCODED SECRETS

### 5.1 Hardcoded API Key Found 🔴
**File**: [scratch/test_key.cjs](scratch/test_key.cjs#L3)
```javascript
const apiKey = '391bceb974d32d8bb77a998f56ac4e0c';
```

**Status**: 
- ✅ Matches `API_FOOTBALL_KEY` in .env
- ⚠️ Test file but still visible in repo
- 🔴 CRITICAL if repo is public

**Recommendation**: 
- Remove from version control or add to .gitignore
- Regenerate this API key (consider it compromised)
- Only use keys from environment variables

### 5.2 .env File Exposure 🔴
**File**: [.env](.env)

Exposed secrets:
- SUPABASE_SERVICE_ROLE_KEY
- THE_ODDS_API_KEY
- API_FOOTBALL_KEY
- SPORTSMONK_API_KEY
- JWT_SECRET
- FOOTBALL_DATA_API_KEY
- DB_PASSWORD
- DATABASE_URL

**Status**: 
- 🔴 CRITICAL if repo is public
- ⚠️ Should be in .gitignore

---

## 6. SUMMARY OF FINDINGS

### Issues by Priority

#### 🔴 CRITICAL - Must Fix Before Deployment
1. **Missing API keys in deploy script**
   - `API_FOOTBALL_KEY` not set in edge function secrets
   - `FOOTBALL_DATA_API_KEY` not set in edge function secrets
   - **Impact**: get-fixtures function will not fetch from API sources
   - **Fix**: Update [deploy-edge-functions.sh](deploy-edge-functions.sh) lines 43-47

2. **Casino function not deployed**
   - `get-casino-games` exists but not in deployment list
   - **Impact**: Casino & Live Casino pages will crash
   - **Fix**: Add to FUNCTIONS array in deploy script

3. **Hardcoded API key in repo**
   - API key exposed in [scratch/test_key.cjs](scratch/test_key.cjs)
   - **Fix**: Remove file or add to .gitignore, regenerate key

#### 🟠 HIGH - Should Fix Before Deployment
1. **Admin functions not deployed**
   - `admin-users` and `transfer-funds` exist but not deployed
   - **Impact**: Admin panel and fund transfers unavailable
   - **Fix**: Add to FUNCTIONS array if admin features needed

2. **Extended markets migration not applied**
   - Migration 009 defines Double Chance and DNB odds columns
   - **Impact**: Frontend references columns that don't exist
   - **Fix**: Run `supabase db push` before deployment

3. **.env file exposed**
   - All secrets visible in repository
   - **Fix**: Add to .gitignore, use Supabase secrets management

#### 🟡 MEDIUM - Improve Later
1. **Casino only has demo mode**
   - No real provider integration
   - **Impact**: No actual gambling functionality
   - **Recommendation**: Implement real provider APIs when ready

2. **Unused duplicate API keys**
   - KEY_2, KEY_3 not used
   - **Fix**: Clean up .env configuration

3. **Frontend provider lists hardcoded**
   - Casino provider names and counts hardcoded
   - **Fix**: Derive from database or API

---

## 7. RECOMMENDATIONS

### Deploy Script Improvements
```bash
# ADD these lines after line 40:
FOOTBALL_DATA_API_KEY="$FOOTBALL_DATA_API_KEY"
API_FOOTBALL_KEY="$API_FOOTBALL_KEY"

# THEN update the secrets set command (line 43-47) to:
$SUPABASE_CMD secrets set \
  THE_ODDS_API_KEY="$ODDS_KEY" \
  API_FOOTBALL_KEY="$API_FOOTBALL_KEY" \
  FOOTBALL_DATA_API_KEY="$FOOTBALL_DATA_API_KEY" \
  SUPABASE_SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" \
  JWT_SECRET="$JWT_SECRET" \
  --project-ref $PROJECT_REF 2>&1

# ADD to FUNCTIONS array:
FUNCTIONS=(
  "get-fixtures"
  "lookup-user"
  "auth-login"
  "auth-register"
  "auth-profile"
  "bet-place"
  "bet-history"
  "get-ticket"
  "get-casino-games"        # ADD THIS
  "admin-users"             # ADD THIS if admin features needed
  "transfer-funds"          # ADD THIS if admin features needed
)
```

### Database Migration
Run pending migration:
```bash
supabase db push  # Applies 009_add_extended_markets.sql
```

### Security Hardening
1. Remove [scratch/test_key.cjs](scratch/test_key.cjs) or add to .gitignore
2. Add `.env` to .gitignore
3. Use Supabase secrets vault for all API keys
4. Regenerate all exposed keys

---

## 8. ENVIRONMENT VARIABLES REFERENCE

### Edge Functions Require
```
SUPABASE_URL              ✅ Set in deploy script
SUPABASE_SERVICE_ROLE_KEY ✅ Set in deploy script
SUPABASE_ANON_KEY         ❌ Only used in get-casino-games, not set
JWT_SECRET                ✅ Set in deploy script
THE_ODDS_API_KEY          ✅ Set in deploy script
API_FOOTBALL_KEY          ❌ NOT set in deploy script (CRITICAL)
FOOTBALL_DATA_API_KEY     ❌ NOT set in deploy script (CRITICAL)
```

### Server/Backend Requires (not deployed)
```
SPORTSMONK_API_KEY
SPORTSDATA_IO_API_KEY
DATABASE_URL
JWT_SECRET
SUPABASE_SERVICE_ROLE_KEY
```

---

## Appendix: File References

- Deploy script: [deploy-edge-functions.sh](deploy-edge-functions.sh)
- Fixtures function: [supabase/functions/get-fixtures/index.ts](supabase/functions/get-fixtures/index.ts)
- Casino function: [supabase/functions/get-casino-games/index.ts](supabase/functions/get-casino-games/index.ts)
- Admin function: [supabase/functions/admin-users/index.ts](supabase/functions/admin-users/index.ts)
- Transfer function: [supabase/functions/transfer-funds/index.ts](supabase/functions/transfer-funds/index.ts)
- Database migrations: [supabase/migrations/007_complete_production_rebuild.sql](supabase/migrations/007_complete_production_rebuild.sql)
- Extended markets: [supabase/migrations/009_add_extended_markets.sql](supabase/migrations/009_add_extended_markets.sql)
- Casino frontend: [src/pages/Casino.tsx](src/pages/Casino.tsx)
- LiveCasino frontend: [src/pages/LiveCasino.tsx](src/pages/LiveCasino.tsx)
- Test key (security issue): [scratch/test_key.cjs](scratch/test_key.cjs)
