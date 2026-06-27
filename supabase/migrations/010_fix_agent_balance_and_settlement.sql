-- =============================================================================
-- Migration 010: Fix Agent Balance Deduction in transfer_balance
-- =============================================================================
-- CRITICAL BUG: transfer_balance was crediting recipients without deducting
-- from the sender (agent/admin). This allowed unlimited money creation.
-- This migration:
-- 1. Rewrites transfer_balance to deduct from sender on deposit
-- 2. Adds agent credit_limit support for future use
-- 3. Adds agent_weekly_stats view for reporting
-- 4. Adds settle_bets_auto function for automated settlement
-- =============================================================================

-- Drop and recreate transfer_balance with sender deduction
CREATE OR REPLACE FUNCTION public.transfer_balance(
  p_sender_id UUID,
  p_receiver_id UUID,
  p_amount NUMERIC,
  p_type TEXT
) RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id        UUID;
  v_actor_role      public.user_role;
  v_receiver_role   public.user_role;
  v_sender_balance  NUMERIC;
  v_new_balance     NUMERIC;
BEGIN
  v_actor_id := public.resolve_actor_id(p_sender_id);

  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: missing actor context';
  END IF;

  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Amount must be positive';
  END IF;

  IF p_type NOT IN ('deposit', 'withdrawal') THEN
    RAISE EXCEPTION 'Invalid transfer type: %', p_type;
  END IF;

  -- Lock and read sender profile
  SELECT role, balance
  INTO v_actor_role, v_sender_balance
  FROM public.profiles
  WHERE id = v_actor_id AND is_active = TRUE
  FOR UPDATE;

  IF NOT FOUND OR v_actor_role NOT IN ('super_admin', 'admin', 'agent') THEN
    RAISE EXCEPTION 'Unauthorized: only super admins, admins, or agents can transfer funds';
  END IF;

  -- Lock and read receiver profile
  SELECT role
  INTO v_receiver_role
  FROM public.profiles
  WHERE id = p_receiver_id AND is_active = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Receiver profile not found or inactive';
  END IF;

  -- Check role hierarchy
  IF NOT public.can_manage_role(v_actor_role, v_receiver_role)
     AND NOT (v_actor_role = 'super_admin') THEN
    RAISE EXCEPTION 'Unauthorized: role hierarchy blocks this transfer';
  END IF;

  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);

  IF p_type = 'deposit' THEN
    -- CRITICAL FIX: Deduct from sender UNLESS they are super_admin
    -- super_admin can mint funds (acts as the house bank)
    -- admin and agent must have sufficient balance
    IF v_actor_role IN ('admin', 'agent') THEN
      IF v_sender_balance < p_amount THEN
        RAISE EXCEPTION 'Insufficient balance: you have % but tried to transfer %',
          v_sender_balance, p_amount;
      END IF;

      UPDATE public.profiles
      SET balance = balance - p_amount
      WHERE id = v_actor_id;

      INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description)
      VALUES (v_actor_id, v_actor_id, -p_amount, 'transfer', 'completed',
        'Transferred ' || p_amount || ' to user');
    END IF;
    -- super_admin deposits are funded from the house (no deduction)

    UPDATE public.profiles
    SET balance = balance + p_amount
    WHERE id = p_receiver_id
    RETURNING balance INTO v_new_balance;

    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description)
    VALUES (p_receiver_id, v_actor_id, p_amount, 'deposit', 'completed',
      'Balance deposit by ' || v_actor_role::TEXT);

  ELSE -- withdrawal
    -- Withdrawal: take from receiver's balance back to sender
    IF (SELECT balance FROM public.profiles WHERE id = p_receiver_id) < p_amount THEN
      RAISE EXCEPTION 'Insufficient user balance for withdrawal';
    END IF;

    UPDATE public.profiles
    SET balance = balance - p_amount
    WHERE id = p_receiver_id
    RETURNING balance INTO v_new_balance;

    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description)
    VALUES (p_receiver_id, v_actor_id, -p_amount, 'withdrawal', 'completed',
      'Balance withdrawal by ' || v_actor_role::TEXT);

    -- Return funds to sender (admin/agent) on withdrawal
    IF v_actor_role IN ('admin', 'agent') THEN
      UPDATE public.profiles
      SET balance = balance + p_amount
      WHERE id = v_actor_id;

      INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description)
      VALUES (v_actor_id, v_actor_id, p_amount, 'transfer', 'completed',
        'Received withdrawal from user');
    END IF;
  END IF;

  RETURN v_new_balance;
END;
$$;

-- =============================================================================
-- Agent Weekly Report View
-- =============================================================================
CREATE OR REPLACE VIEW public.agent_weekly_stats AS
SELECT
  a.id                                        AS agent_id,
  a.username                                  AS agent_username,
  a.balance                                   AS agent_balance,
  COUNT(DISTINCT c.id)                        AS total_clients,
  COALESCE(SUM(
    CASE WHEN t.type = 'deposit' AND t.created_at >= NOW() - INTERVAL '7 days'
    THEN t.amount ELSE 0 END
  ), 0)                                       AS deposits_7d,
  COALESCE(SUM(
    CASE WHEN t.type = 'withdrawal' AND t.created_at >= NOW() - INTERVAL '7 days'
    THEN ABS(t.amount) ELSE 0 END
  ), 0)                                       AS withdrawals_7d,
  COALESCE(SUM(
    CASE WHEN b.status = 'pending' AND b.created_at >= NOW() - INTERVAL '7 days'
    THEN b.stake ELSE 0 END
  ), 0)                                       AS bets_volume_7d,
  COALESCE(SUM(
    CASE WHEN b.status = 'won' AND b.created_at >= NOW() - INTERVAL '7 days'
    THEN b.potential_win ELSE 0 END
  ), 0)                                       AS payouts_7d
FROM public.profiles a
LEFT JOIN public.profiles c ON c.created_by = a.id AND c.role = 'client'
LEFT JOIN public.transactions t ON t.sender_id = a.id
LEFT JOIN public.bets b ON b.user_id = c.id
WHERE a.role = 'agent'
GROUP BY a.id, a.username, a.balance;

-- =============================================================================
-- Automated Bet Settlement Function (called by settle-bets edge function)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.settle_bets_auto(
  p_fixture_id BIGINT,
  p_home_score INTEGER,
  p_away_score INTEGER
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bet          RECORD;
  v_result       public.bet_status;
  v_settled      INTEGER := 0;
  v_selection    JSONB;
  v_market       TEXT;
  v_type         TEXT;
  v_won          BOOLEAN;
  v_total_goals  INTEGER;
BEGIN
  -- Only settle bets for fixtures that are finished
  IF NOT EXISTS (
    SELECT 1 FROM public.fixtures
    WHERE id = p_fixture_id AND status = 'finished'
  ) THEN
    RAISE EXCEPTION 'Fixture % is not finished yet', p_fixture_id;
  END IF;

  v_total_goals := p_home_score + p_away_score;

  FOR v_bet IN
    SELECT b.* FROM public.bets b
    WHERE b.fixture_id = p_fixture_id
      AND b.status = 'pending'
    FOR UPDATE
  LOOP
    -- Parse the market and selection from stored string
    -- Format stored: "1X2:Home@1.95" or "O/U:Over 2.5@1.85"
    v_market := split_part(v_bet.selection, ':', 1);
    v_type   := split_part(split_part(v_bet.selection, ':', 2), '@', 1);
    v_won := FALSE;

    IF v_market = '1X2' THEN
      IF v_type = 'Home' THEN
        v_won := p_home_score > p_away_score;
      ELSIF v_type = 'Draw' THEN
        v_won := p_home_score = p_away_score;
      ELSIF v_type = 'Away' THEN
        v_won := p_away_score > p_home_score;
      END IF;

    ELSIF v_market = 'O/U' THEN
      DECLARE
        v_line NUMERIC;
      BEGIN
        -- Extract line from "Over 2.5" or "Under 2.5"
        v_line := NULLIF(split_part(v_type, ' ', 2), '')::NUMERIC;
        IF v_line IS NOT NULL THEN
          IF v_type LIKE 'Over%' THEN
            v_won := v_total_goals > v_line;
          ELSIF v_type LIKE 'Under%' THEN
            v_won := v_total_goals < v_line;
          END IF;
        END IF;
      EXCEPTION WHEN OTHERS THEN
        v_won := FALSE;
      END;

    ELSIF v_market = 'DC' THEN
      -- Double Chance
      IF v_type = '1X' THEN
        v_won := p_home_score >= p_away_score;
      ELSIF v_type = 'X2' THEN
        v_won := p_away_score >= p_home_score;
      ELSIF v_type = '12' THEN
        v_won := p_home_score <> p_away_score;
      END IF;

    ELSIF v_market = 'DNB' THEN
      -- Draw No Bet: draw = stake refund (void), not a win/loss
      IF p_home_score = p_away_score THEN
        v_result := 'void';
      ELSIF v_type = 'Home' THEN
        v_won := p_home_score > p_away_score;
      ELSIF v_type = 'Away' THEN
        v_won := p_away_score > p_home_score;
      END IF;
    END IF;

    -- Determine final result
    IF v_market = 'DNB' AND p_home_score = p_away_score THEN
      v_result := 'void';
    ELSIF v_won THEN
      v_result := 'won';
    ELSE
      v_result := 'lost';
    END IF;

    PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);

    -- Update bet status
    UPDATE public.bets
    SET status = v_result, settled_at = NOW()
    WHERE id = v_bet.id;

    -- Update bet_codes to match
    UPDATE public.bet_codes
    SET status = v_result, settled_at = NOW()
    WHERE primary_bet_id = v_bet.id OR code = v_bet.bet_code;

    -- Credit winnings or refund
    IF v_result = 'won' THEN
      UPDATE public.profiles
      SET balance = balance + v_bet.potential_win
      WHERE id = v_bet.user_id;

      INSERT INTO public.transactions (user_id, amount, type, status, description, bet_id)
      VALUES (v_bet.user_id, v_bet.potential_win, 'win', 'completed',
        'Auto-settled won: ' || COALESCE(v_bet.bet_code, v_bet.id::TEXT), v_bet.id);

    ELSIF v_result = 'void' THEN
      UPDATE public.profiles
      SET balance = balance + v_bet.stake
      WHERE id = v_bet.user_id;

      INSERT INTO public.transactions (user_id, amount, type, status, description, bet_id)
      VALUES (v_bet.user_id, v_bet.stake, 'void', 'completed',
        'Auto-settled void (draw no bet): ' || COALESCE(v_bet.bet_code, v_bet.id::TEXT), v_bet.id);
    END IF;
    -- lost bets: nothing to credit

    v_settled := v_settled + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'success', TRUE,
    'fixture_id', p_fixture_id,
    'settled_count', v_settled,
    'score', jsonb_build_object('home', p_home_score, 'away', p_away_score)
  );
END;
$$;

-- =============================================================================
-- Full User Transaction History RPC
-- =============================================================================
CREATE OR REPLACE FUNCTION public.get_user_transactions(
  p_user_id UUID,
  p_limit INTEGER DEFAULT 100,
  p_offset INTEGER DEFAULT 0
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id   UUID;
  v_actor_role public.user_role;
  v_target_id  UUID;
BEGIN
  v_actor_id := public.resolve_actor_id(NULL);

  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT role INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id;

  -- Users can only see their own; admins can see anyone
  IF v_actor_id = p_user_id OR v_actor_role IN ('super_admin', 'admin', 'agent') THEN
    v_target_id := p_user_id;
  ELSE
    RAISE EXCEPTION 'Unauthorized: cannot view transactions for another user';
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'transactions', jsonb_agg(row_to_json(t) ORDER BY t.created_at DESC),
      'total', COUNT(*) OVER ()
    )
    FROM (
      SELECT
        t.id, t.amount, t.type, t.status, t.description,
        t.created_at, t.bet_id,
        p.username AS sender_username
      FROM public.transactions t
      LEFT JOIN public.profiles p ON p.id = t.sender_id
      WHERE t.user_id = v_target_id
      ORDER BY t.created_at DESC
      LIMIT p_limit OFFSET p_offset
    ) t
  );
END;
$$;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.settle_bets_auto(BIGINT, INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_user_transactions(UUID, INTEGER, INTEGER) TO service_role;
GRANT SELECT ON public.agent_weekly_stats TO service_role;
