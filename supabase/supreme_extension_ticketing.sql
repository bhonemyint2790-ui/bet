-- ==========================================================================
-- SUPREME UNIFIED SYSTEM - EXTENSION & OPTIMIZATION
-- ==========================================================================
-- This script adds missing production-grade features:
-- 1. Withdrawal Request Management
-- 2. Enhanced Ticketing & Public Lookup
-- 3. Fixture Result & Auto-Settlement Helpers
-- 4. Audit Logging & Security
-- 5. Advanced Reporting (Admin/Agent)
-- ==========================================================================

-- 1. Withdrawal Requests (Workflow-based)
CREATE TABLE IF NOT EXISTS public.withdrawal_requests (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount      NUMERIC(20,2) NOT NULL,
  method      TEXT NOT NULL, -- 'bank', 'crypto', 'cash', etc.
  details     JSONB NOT NULL DEFAULT '{}'::jsonb,
  status      TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'cancelled'
  processed_by UUID REFERENCES public.profiles(id),
  processed_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT withdrawal_amount_check CHECK (amount > 0),
  CONSTRAINT withdrawal_status_check CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled'))
);

-- 2. System Audit Logs
CREATE TABLE IF NOT EXISTS public.system_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  entity_type TEXT,
  entity_id   TEXT,
  payload     JSONB,
  severity    TEXT NOT NULL DEFAULT 'info',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ENHANCED TICKETING: Public Ticket Resolver
-- Allows anyone (or authorized apps) to view ticket details by code safely
CREATE OR REPLACE FUNCTION public.get_ticket(p_code TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ticket RECORD;
BEGIN
  SELECT * INTO v_ticket FROM public.bet_codes WHERE code = UPPER(p_code);
  IF NOT FOUND THEN RETURN NULL; END IF;

  RETURN jsonb_build_object(
    'code', v_ticket.code,
    'status', v_ticket.status,
    'stake', v_ticket.stake,
    'total_odds', v_ticket.total_odds,
    'potential_win', v_ticket.potential_win,
    'selections', v_ticket.selections,
    'created_at', v_ticket.created_at,
    'settled_at', v_ticket.settled_at
  );
END;
$$;

-- 4. AUTO-SETTLEMENT: Fixture Outcome Resolver
-- This function can be called by an edge function or admin to settle all bets on a fixture
CREATE OR REPLACE FUNCTION public.settle_fixture_bets(
  p_fixture_id BIGINT, 
  p_home_score INT, 
  p_away_score INT,
  p_status TEXT DEFAULT 'finished'
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_bet RECORD;
  v_outcome TEXT;
  v_count INT := 0;
BEGIN
  -- 1. Update Fixture
  UPDATE public.fixtures 
  SET score_h = p_home_score, 
      score_a = p_away_score, 
      status = p_status, 
      updated_at = NOW() 
  WHERE id = p_fixture_id;

  -- 2. Find all pending bets for this fixture
  FOR v_bet IN 
    SELECT b.* 
    FROM public.bets b 
    WHERE b.fixture_id = p_fixture_id AND b.status = 'pending'
  LOOP
    -- Simple logic for 1X2 market (can be expanded)
    IF v_bet.market = '1X2' THEN
      IF p_home_score > p_away_score THEN v_outcome := '1';
      ELSIF p_home_score < p_away_score THEN v_outcome := '2';
      ELSE v_outcome := 'X';
      END IF;

      IF v_bet.selection = v_outcome THEN
        PERFORM public.settle_bet(v_bet.id, 'won');
      ELSE
        PERFORM public.settle_bet(v_bet.id, 'lost');
      END IF;
      v_count := v_count + 1;
    END IF;
    -- Logic for Over/Under 2.5
    IF v_bet.market = 'Over/Under' THEN
       IF (p_home_score + p_away_score) > 2.5 THEN v_outcome := 'Over';
       ELSE v_outcome := 'Under';
       END IF;

       IF v_bet.selection = v_outcome THEN
         PERFORM public.settle_bet(v_bet.id, 'won');
       ELSE
         PERFORM public.settle_bet(v_bet.id, 'lost');
       END IF;
       v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('success', TRUE, 'settled_count', v_count);
END;
$$;

-- 5. ADVANCED REPORTING: Daily/Weekly Overview
CREATE OR REPLACE FUNCTION public.get_advanced_stats(p_days INT DEFAULT 30)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_stats JSONB;
BEGIN
  -- Check permission
  IF public.get_my_role() NOT IN ('super_admin', 'admin') THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT jsonb_build_object(
    'turnover', (SELECT COALESCE(SUM(stake), 0) FROM public.bets WHERE created_at > NOW() - (p_days || ' days')::INTERVAL),
    'payouts', (SELECT COALESCE(SUM(potential_win), 0) FROM public.bets WHERE status = 'won' AND settled_at > NOW() - (p_days || ' days')::INTERVAL),
    'gross_profit', (
       (SELECT COALESCE(SUM(stake), 0) FROM public.bets WHERE status != 'pending' AND created_at > NOW() - (p_days || ' days')::INTERVAL) - 
       (SELECT COALESCE(SUM(potential_win), 0) FROM public.bets WHERE status = 'won' AND settled_at > NOW() - (p_days || ' days')::INTERVAL)
    ),
    'new_users', (SELECT COUNT(*) FROM public.profiles WHERE created_at > NOW() - (p_days || ' days')::INTERVAL),
    'active_users', (SELECT COUNT(DISTINCT user_id) FROM public.bets WHERE created_at > NOW() - (p_days || ' days')::INTERVAL)
  ) INTO v_stats;

  RETURN v_stats;
END;
$$;

-- 6. WITHDRAWAL RPC: Request Funds
CREATE OR REPLACE FUNCTION public.request_withdrawal(p_amount NUMERIC, p_method TEXT, p_details JSONB)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user_id UUID;
  v_balance NUMERIC;
  v_req_id  UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  -- Lock and check balance
  SELECT balance INTO v_balance FROM public.profiles WHERE id = v_user_id FOR UPDATE;
  IF v_balance < p_amount THEN RAISE EXCEPTION 'Insufficient balance'; END IF;

  -- Create request
  INSERT INTO public.withdrawal_requests (user_id, amount, method, details, status)
  VALUES (v_user_id, p_amount, p_method, p_details, 'pending')
  RETURNING id INTO v_req_id;

  -- Deduct balance immediately (and hold it)
  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);
  UPDATE public.profiles SET balance = balance - p_amount WHERE id = v_user_id;

  -- Record transaction
  INSERT INTO public.transactions (user_id, amount, type, status, description)
  VALUES (v_user_id, -p_amount, 'withdrawal', 'pending', 'Withdrawal request: ' || p_method);

  RETURN v_req_id;
END;
$$;

-- 7. RLS for new tables
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can see their own withdrawal requests"
  ON public.withdrawal_requests FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Staff can see all withdrawal requests"
  ON public.withdrawal_requests FOR SELECT
  USING (public.get_my_role() IN ('super_admin', 'admin', 'agent'));

CREATE POLICY "Staff can update withdrawal requests"
  ON public.withdrawal_requests FOR UPDATE
  USING (public.get_my_role() IN ('super_admin', 'admin'));

CREATE POLICY "Only super_admin can see logs"
  ON public.system_logs FOR SELECT
  USING (public.get_my_role() = 'super_admin');

-- 8. Final Grants
-- 9. CASHOUT: Early Payout
CREATE OR REPLACE FUNCTION public.cashout_bet(p_bet_id UUID, p_cashout_amount NUMERIC)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user_id UUID;
  v_bet     RECORD;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO v_bet FROM public.bets WHERE id = p_bet_id AND user_id = v_user_id AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bet not found or already settled'; END IF;

  -- Validation: Cashout amount should be less than potential win but can be more than stake
  IF p_cashout_amount <= 0 OR p_cashout_amount >= v_bet.potential_win THEN
    RAISE EXCEPTION 'Invalid cashout amount';
  END IF;

  -- Process Cashout
  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);
  
  UPDATE public.bets SET status = 'cashout', settled_at = NOW() WHERE id = p_bet_id;
  UPDATE public.profiles SET balance = balance + p_cashout_amount WHERE id = v_user_id;

  -- Record Transaction
  INSERT INTO public.transactions (user_id, amount, type, status, description, bet_id)
  VALUES (v_user_id, p_cashout_amount, 'cashout', 'completed', 'Bet cashed out early', p_bet_id);

  RETURN jsonb_build_object('success', TRUE, 'bet_id', p_bet_id, 'amount', p_cashout_amount);
END;
$$;

-- 10. AGENT COMMISSIONS: Referral Earnings
CREATE TABLE IF NOT EXISTS public.agent_commissions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id    UUID NOT NULL REFERENCES public.profiles(id),
  user_id     UUID NOT NULL REFERENCES public.profiles(id),
  bet_id      UUID REFERENCES public.bets(id),
  amount      NUMERIC(20,2) NOT NULL,
  percentage  NUMERIC(5,2) NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger to reward agent on bet placement (e.g., 2% of turnover)
CREATE OR REPLACE FUNCTION public.reward_agent_on_bet()
RETURNS TRIGGER AS $$
DECLARE
  v_agent_id UUID;
  v_comm_pct NUMERIC := 2.0; -- Default 2% commission
  v_amount   NUMERIC;
BEGIN
  SELECT created_by INTO v_agent_id FROM public.profiles WHERE id = NEW.user_id;
  
  IF v_agent_id IS NOT NULL THEN
    v_amount := NEW.stake * (v_comm_pct / 100.0);
    
    INSERT INTO public.agent_commissions (agent_id, user_id, bet_id, amount, percentage)
    VALUES (v_agent_id, NEW.user_id, NEW.id, v_amount, v_comm_pct);
    
    -- Add to agent balance
    PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);
    UPDATE public.profiles SET balance = balance + v_amount WHERE id = v_agent_id;
    
    -- Transaction for agent
    INSERT INTO public.transactions (user_id, amount, type, status, description)
    VALUES (v_agent_id, v_amount, 'bonus', 'completed', 'Agent commission from user ' || NEW.user_id);
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_bet_reward_agent
  AFTER INSERT ON public.bets
  FOR EACH ROW EXECUTE FUNCTION public.reward_agent_on_bet();

-- 11. Final Cleanup and Grants
GRANT ALL ON public.withdrawal_requests TO service_role;
GRANT ALL ON public.agent_commissions TO service_role;
GRANT EXECUTE ON FUNCTION public.cashout_bet TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_withdrawal TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_ticket TO anon, authenticated;

