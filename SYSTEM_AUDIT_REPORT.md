# 🔍 FULL SYSTEM RECONSTRUCTION AUDIT
## Gagnant365 — Production Readiness Assessment

### CRITICAL-1: `get-casino-games/index.ts` — Duplicate serve() Corruption
Two separate `serve()` blocks concatenated in one file (casino-games + get-ticket + bet-history code appended). Deno runs only the first block; rest is dead code causing deployment issues.

### CRITICAL-2: `transfer_balance` RPC — Agent Can Create Money
Sender balance is NEVER deducted on deposit. An agent with TND 0 can deposit unlimited funds to users. Catastrophic financial risk.

### CRITICAL-3: Hardcoded Fake Jackpot in Casino.tsx
"TND 1,432,816.77" + "12 Players Winning Now" are static HTML. Violates NO-MOCK mandate.

### CRITICAL-4: get-fixtures Fallback Uses Pseudo-IDs
When API-Football fails but Odds API has data, pseudo-IDs via `Math.abs(hash)` are used. These collide with real IDs on subsequent syncs.

### CRITICAL-5: Hardcoded `1.90` Over/Under Fallback
`tots.find(...) || 1.90` — fabricated odds when real data is missing.

### HIGH-6: No Automated Bet Settlement
`settle_bet` RPC exists but no scheduled worker calls it. All bets stay "pending" forever.

### HIGH-7: No Agent Report Endpoint

### HIGH-8: No User Transaction History Endpoint

### MEDIUM-9: Server sync-service duplicates edge function — double API quota

### Fix Inventory:
1. Rewrite get-casino-games (remove concatenated code)
2. Migration 010: fix transfer_balance sender deduction
3. Fix get-fixtures: null for missing odds, remove pseudo-ID fallback
4. Fix Casino.tsx: remove fake jackpot
5. New: settle-bets edge function
6. New: agent-report edge function  
7. New: user-transactions edge function
8. Fix server sync to not duplicate API calls
