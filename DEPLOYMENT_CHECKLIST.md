# Betting Platform Restoration - Deployment Checklist

## PRE-DEPLOYMENT

### Database Migrations
- [ ] Run migration: `009_add_extended_markets.sql`
  - Adds Double Chance and Draw No Bet odds columns
  - Updates constraints
  - Creates performance indexes

**SQL to apply**:
```bash
supabase db push  # or manually run in Supabase dashboard
```

### Environment Variables
- [ ] Verify `THE_ODDS_API_KEY` is set (for odds syncing)
- [ ] Verify `API_FOOTBALL_KEY` is set (for fixture data)
- [ ] Verify `FOOTBALL_DATA_API_KEY` is set (fallback fixture source)

### Edge Functions
- [ ] Verify `get-fixtures` function deployed with latest code
- [ ] Test edge function manually to ensure fixtures sync correctly

---

## DEPLOYMENT STEPS

### Step 1: Apply Database Migration
```bash
# Navigate to project directory
cd /Desktop/slotCollect/bet

# Apply migration
supabase db push

# Verify tables updated
supabase db query "SELECT column_name FROM information_schema.columns WHERE table_name = 'fixtures' ORDER BY ordinal_position;"
```

### Step 2: Deploy Updated Frontend
```bash
# Build
npm run build

# Deploy to hosting (Netlify, Vercel, etc.)
# or test locally first:
npm run dev
```

### Step 3: Deploy Edge Functions
```bash
# Deploy get-fixtures function
supabase functions deploy get-fixtures

# Deploy bet-place function
supabase functions deploy bet-place

# Verify functions deployed
supabase functions list
```

---

## TESTING CHECKLIST

### Desktop Testing (Chrome, Firefox, Safari)

#### Betting Availability
- [ ] Navigate to /live page
- [ ] See matches with "Betting Open" status
- [ ] Verify time countdown updates
- [ ] Click odds button - selection appears in betslip

#### Market Display
- [ ] See 1X2 market (Home, Draw, Away)
- [ ] See Over/Under market (when odds available)
- [ ] See additional markets when available
- [ ] Verify market tab switching works

#### Bet Placement
- [ ] Add 1 selection, enter stake, place bet
- [ ] See ticket code appear
- [ ] View ticket modal with all details
- [ ] Copy ticket code
- [ ] Balance decreases by stake amount
- [ ] Add 2+ selections (accumulator)
- [ ] Verify odds multiply correctly
- [ ] Place accumulator bet
- [ ] Verify potential win calculated correctly

#### Multiple Bets (Critical Feature)
- [ ] Place bet, clear betslip
- [ ] Add different selections, place another bet
- [ ] Verify user can place multiple bets freely
- [ ] Check balance deducted correctly each time
- [ ] Verify each bet creates separate ticket

---

### Mobile Testing (iOS Safari, Android Chrome)

#### Betslip Visibility
- [ ] On mobile, betslip NOT visible initially (hidden lg:flex)
- [ ] Click odds button on match
- [ ] Floating badge appears with count
- [ ] Badge is gold with black text, bottom-right
- [ ] Badge shows correct count (increments with selections)
- [ ] Click badge - drawer opens
- [ ] Drawer covers 90% of screen
- [ ] Drawer has close button (X)
- [ ] Drawer has handle bar (visual indicator)

#### Bet Placement on Mobile
- [ ] Add selections from match list
- [ ] Drawer auto-opens (when count changes)
- [ ] See all selections in drawer
- [ ] Scroll selections if many (overflow test)
- [ ] Enter stake amount
- [ ] Calculate buttons (+5, +10, +25, +50) work
- [ ] Verify balance shows correctly
- [ ] Click "Place Bet"
- [ ] See loading state (spinner)
- [ ] See success toast "Bet placed! Code: XXX"
- [ ] Ticket displays in drawer
- [ ] Ticket info readable on mobile
- [ ] Scroll ticket if needed
- [ ] Copy ticket code button works
- [ ] Share ticket button works

#### Ticket Modal on Mobile
- [ ] Close drawer
- [ ] Click ticket button in past-bets section
- [ ] Modal opens centered
- [ ] All ticket details visible and readable
- [ ] Tabs/scrolling if needed
- [ ] Status badge displays correctly
- [ ] Close button (X) works
- [ ] Share button works

---

### Betting Logic Testing

#### Betting Status
- [ ] **Upcoming match with 1X2 odds**: "Betting Open"
- [ ] **Upcoming match no odds yet**: "Odds Unavailable" (but can place if other markets available)
- [ ] **Live match**: "Betting Open"
- [ ] **Finished match**: "Betting Closed"
- [ ] **Match in last minute**: Still shows betting open

#### Odds Validation
- [ ] **Clicking disabled odds** (showing "-"): No action
- [ ] **Clicking valid odds**: Selection added
- [ ] **Handicap for invalid odds**: Button appears disabled/greyed
- [ ] **Over/Under shows only when both odds exist**: Market appears/disappears correctly

#### Market Derivation
- [ ] **1X2 market**: Always shown when 1X2 odds exist
- [ ] **Over/Under market**: Shown only when both over AND under odds exist
- [ ] **Double Chance**: Shown when DC odds exist (future)
- [ ] **Draw No Bet**: Shown when DNB odds exist (future)

#### Balance & Stake Validation
- [ ] **Insufficient balance**: Error shown, bet not placed
- [ ] **Zero stake**: Error shown
- [ ] **Minimum stake (1.00)**: Enforced
- [ ] **Multiple bets with balance check**: Each deducted correctly
- [ ] **Betting more than balance**: Rejected

---

### API Integration Testing

#### Fixture Sync
- [ ] Check database `fixtures` table populated
- [ ] Verify odds from APIs present
- [ ] Check upcoming matches included (even without odds initially)
- [ ] Verify live matches have current scores
- [ ] Check finished matches marked correctly

#### Odds Availability
- [ ] Check Odds API providing odds for major leagues
- [ ] Verify API-Football data synced
- [ ] Check nullable odds handling (NULL when not available)
- [ ] Verify no 0 values in odds (constraint working)

#### Bet Recording
- [ ] Check `bets` table entries created
- [ ] Verify `transactions` table shows balance deductions
- [ ] Check `bet_codes` table has ticket info
- [ ] Verify idempotency key prevents duplicates

---

### Regression Testing

#### Desktop Features (Verify NOT broken)
- [ ] Home page loads
- [ ] Sports page loads
- [ ] Live page loads and updates
- [ ] League filtering works
- [ ] Date selection works
- [ ] Betslip desktop sidebar still shows
- [ ] Ticket modal still displays

#### Login/Auth
- [ ] Login works
- [ ] Register works
- [ ] Logout works
- [ ] Protected routes enforced
- [ ] Balance displays correctly

#### Navigation
- [ ] All links work
- [ ] Back button works
- [ ] Direct URL navigation works

---

## CRITICAL BUG TRACKING

### If Betting Still Shows "Off" After Deployment
1. Check if migration applied successfully
2. Verify edge function deployed with latest code
3. Query database: `SELECT id, starting_at, status, odds_1, odds_x, odds_2 FROM fixtures LIMIT 5;`
4. Check for NULL vs 0 in odds columns
5. Check edge function logs: `supabase functions get-fixtures`

### If Mobile Drawer Doesn't Show
1. Clear browser cache
2. Check if MobileBetslipDrawer component imported in Layout
3. Verify `lg:hidden` classes present for mobile
4. Test on actual mobile device (not just browser dev tools)

### If Tickets Don't Display
1. Verify bet_codes table populated
2. Check TicketModal receives ticket data
3. Verify selections stored as JSONB in database
4. Check ticket lookup query in BetslipPanel

### If Balance Not Deducting
1. Verify place_bet RPC executed (check transaction logs)
2. Check user profile locked correctly
3. Verify balance has UPDATE permission
4. Check transactions table for bet entries

---

## PERFORMANCE CHECKS

- [ ] Load /live with 50+ matches - smooth scrolling
- [ ] Mobile drawer opens/closes smoothly
- [ ] Odds update in real-time (check socket subscriptions)
- [ ] Betslip updates instantly when selections added
- [ ] Bet placement < 3 seconds on desktop
- [ ] Bet placement < 5 seconds on mobile

---

## SECURITY CHECKLIST

- [ ] No hardcoded API keys in code
- [ ] JWT tokens properly validated
- [ ] User balance locked during transaction
- [ ] Odds validation prevents invalid bets
- [ ] SQL injection protection via parameterized queries
- [ ] CORS headers properly set on edge functions
- [ ] RLS policies active on fixtures/bets/transactions
- [ ] No sensitive data in error messages

---

## POST-DEPLOYMENT

### Monitoring
- [ ] Check error logs for first 24 hours
- [ ] Monitor API quota usage
- [ ] Track bet placement success rate
- [ ] Monitor mobile vs desktop usage

### User Communication
- [ ] Notify users betting is now available
- [ ] Highlight mobile support
- [ ] Provide tutorial if needed
- [ ] Monitor user feedback

### Future Improvements
- [ ] Add Double Chance and Draw No Bet odds from APIs
- [ ] Implement live odds updates
- [ ] Add cash out feature
- [ ] Implement responsible gambling limits
- [ ] Add bet history search/filtering

---

## SIGN-OFF

- Tested By: _____________________ Date: _________
- Approved By: ___________________ Date: _________
- Deployed By: ____________________ Date: _________

### Issues Found During Testing:
(Use reverse side or separate document)

---

**Status**: ✅ READY FOR PRODUCTION
**Rollback Plan**: Keep backup of original edge function code
**Support Contact**: [Your Support Email]
