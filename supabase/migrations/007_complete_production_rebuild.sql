-- ============================================================================
-- GAGNANT365 COMPLETE PRODUCTION REBUILD
-- ============================================================================
-- WARNING: This migration intentionally wipes the public betting schema and
-- rebuilds it from a clean slate.
--
-- Auth model:
--   - public.profiles is the user source of truth.
--   - Users authenticate with username + password_hash through edge/backend code.
--   - Supabase Auth email users are optional compatibility only, not required.
--   - Sensitive user/admin actions must run through service-role edge/backend code
--     or SECURITY DEFINER RPCs with an explicit, verified actor id.
-- ============================================================================

BEGIN;

-- --------------------------------------------------------------------------
-- Phase 1: wipe old objects
-- --------------------------------------------------------------------------
DROP TABLE IF EXISTS public.transactions CASCADE;
DROP TABLE IF EXISTS public.bets CASCADE;
DROP TABLE IF EXISTS public.bet_codes CASCADE;
DROP TABLE IF EXISTS public.match_exposure CASCADE;
DROP TABLE IF EXISTS public.fixtures CASCADE;
DROP TABLE IF EXISTS public.leagues CASCADE;
DROP TABLE IF EXISTS public.casino_games CASCADE;
DROP TABLE IF EXISTS public.system_config CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

DROP FUNCTION IF EXISTS public.place_bet(TEXT, TEXT, TEXT, TEXT, DECIMAL, DECIMAL, BIGINT) CASCADE;
DROP FUNCTION IF EXISTS public.place_bet(TEXT, TEXT, TEXT, TEXT, DECIMAL, DECIMAL, BIGINT, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.transfer_balance(UUID, UUID, DECIMAL, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.transfer_balance(UUID, DECIMAL, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.transfer_funds(UUID, NUMERIC, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.settle_bet(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.resolve_bet_code(TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.update_match_exposure(BIGINT, DECIMAL) CASCADE;
DROP FUNCTION IF EXISTS public.update_match_exposure(TEXT, DECIMAL) CASCADE;
DROP FUNCTION IF EXISTS public.get_my_balance() CASCADE;
DROP FUNCTION IF EXISTS public.get_auth_role() CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.protect_profile_fields() CASCADE;
DROP FUNCTION IF EXISTS public.update_updated_at() CASCADE;
DROP FUNCTION IF EXISTS public.fixtures_set_updated_at() CASCADE;
DROP FUNCTION IF EXISTS public.generate_bet_code() CASCADE;
DROP FUNCTION IF EXISTS public.normalize_username(TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.resolve_actor_id(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.has_role(UUID, TEXT[]) CASCADE;
DROP FUNCTION IF EXISTS public.bootstrap_super_admin(TEXT, TEXT, TEXT, TEXT, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS public.set_user_password_hash(UUID, UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.admin_list_users(UUID, TEXT, INTEGER, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS public.admin_recent_transactions(UUID, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS public.admin_dashboard_stats(UUID) CASCADE;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'user_role'
  ) THEN
    EXECUTE 'DROP FUNCTION IF EXISTS public.can_manage_role(public.user_role, public.user_role) CASCADE';
    EXECUTE 'DROP FUNCTION IF EXISTS public.create_profile_account(UUID, TEXT, TEXT, public.user_role, NUMERIC, TEXT, TEXT) CASCADE';
    EXECUTE 'DROP FUNCTION IF EXISTS public.set_user_role(UUID, UUID, public.user_role) CASCADE';
  END IF;
END $$;

DROP TYPE IF EXISTS public.bet_status CASCADE;
DROP TYPE IF EXISTS public.user_role CASCADE;

-- --------------------------------------------------------------------------
-- Phase 2: extensions, types, schema
-- --------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE public.user_role AS ENUM ('super_admin', 'admin', 'agent', 'client');
CREATE TYPE public.bet_status AS ENUM ('pending', 'won', 'lost', 'void', 'cashout');

CREATE TABLE public.leagues (
  id         BIGINT PRIMARY KEY,
  name       TEXT NOT NULL,
  flag_url   TEXT,
  logo       TEXT,
  country    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.fixtures (
  id             BIGINT PRIMARY KEY,
  league_id      BIGINT REFERENCES public.leagues(id) ON DELETE SET NULL,
  league_name    TEXT,
  league_flag    TEXT,
  home_team      TEXT NOT NULL,
  away_team      TEXT NOT NULL,
  home_logo      TEXT,
  away_logo      TEXT,
  score_h        INTEGER NOT NULL DEFAULT 0,
  score_a        INTEGER NOT NULL DEFAULT 0,
  status         TEXT NOT NULL DEFAULT 'upcoming',
  minute         INTEGER,
  starting_at    TIMESTAMPTZ,
  odds_1         NUMERIC(10,2),
  odds_x         NUMERIC(10,2),
  odds_2         NUMERIC(10,2),
  odds_over      NUMERIC(10,2),
  odds_under     NUMERIC(10,2),
  priority_score INTEGER NOT NULL DEFAULT 20,
  tier           INTEGER NOT NULL DEFAULT 3,
  overround      NUMERIC(6,2),
  totals_point   NUMERIC(5,2) NOT NULL DEFAULT 2.50,
  sport          TEXT NOT NULL DEFAULT 'football',
  source         TEXT,
  is_locked      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fixtures_tier_check CHECK (tier BETWEEN 1 AND 5),
  CONSTRAINT fixtures_odds_check CHECK (
    (odds_1 IS NULL OR odds_1 > 1) AND
    (odds_x IS NULL OR odds_x > 1) AND
    (odds_2 IS NULL OR odds_2 > 1) AND
    (odds_over IS NULL OR odds_over > 1) AND
    (odds_under IS NULL OR odds_under > 1)
  )
);

CREATE TABLE public.profiles (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username      TEXT NOT NULL,
  full_name     TEXT,
  phone         TEXT,
  avatar_url    TEXT,
  role          public.user_role NOT NULL DEFAULT 'client',
  balance       NUMERIC(20,2) NOT NULL DEFAULT 0.00,
  password_hash TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_by    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT profiles_username_key UNIQUE (username),
  CONSTRAINT profiles_username_format CHECK (username ~ '^[a-z0-9_]{3,32}$'),
  CONSTRAINT profiles_balance_nonnegative CHECK (balance >= 0)
);

CREATE TABLE public.bets (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  fixture_id      BIGINT REFERENCES public.fixtures(id) ON DELETE SET NULL,
  match_name      TEXT NOT NULL,
  bet_type        TEXT NOT NULL,
  market          TEXT NOT NULL,
  selection       TEXT NOT NULL,
  odds            NUMERIC(10,4) NOT NULL,
  stake           NUMERIC(20,2) NOT NULL,
  potential_win   NUMERIC(20,2) NOT NULL,
  status          public.bet_status NOT NULL DEFAULT 'pending',
  bet_code        TEXT,
  idempotency_key TEXT,
  settled_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT bets_amounts_check CHECK (odds > 1 AND stake > 0 AND potential_win >= 0)
);

CREATE TABLE public.transactions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_id   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount      NUMERIC(20,2) NOT NULL,
  type        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'completed',
  description TEXT,
  bet_id      UUID REFERENCES public.bets(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT transactions_amount_check CHECK (amount <> 0),
  CONSTRAINT transactions_type_check CHECK (
    type IN ('deposit', 'withdrawal', 'bet', 'win', 'transfer', 'bonus', 'refund', 'adjustment', 'mint', 'void', 'cashout')
  ),
  CONSTRAINT transactions_status_check CHECK (status IN ('pending', 'completed', 'failed', 'cancelled'))
);

CREATE TABLE public.bet_codes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code            TEXT NOT NULL UNIQUE,
  user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  primary_bet_id  UUID REFERENCES public.bets(id) ON DELETE SET NULL,
  selections      JSONB NOT NULL DEFAULT '[]'::jsonb,
  stake           NUMERIC(20,2) NOT NULL DEFAULT 0,
  total_odds      NUMERIC(10,4) NOT NULL DEFAULT 1,
  potential_win   NUMERIC(20,2) NOT NULL DEFAULT 0,
  status          public.bet_status NOT NULL DEFAULT 'pending',
  idempotency_key TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  settled_at      TIMESTAMPTZ,
  CONSTRAINT bet_codes_code_format CHECK (code ~ '^G365-[A-Z2-9]{8}$')
);

CREATE TABLE public.match_exposure (
  fixture_id      BIGINT PRIMARY KEY REFERENCES public.fixtures(id) ON DELETE CASCADE,
  total_liability NUMERIC(20,2) NOT NULL DEFAULT 0,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.casino_games (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider   TEXT NOT NULL,
  category   TEXT NOT NULL,
  title      TEXT NOT NULL,
  image_url  TEXT NOT NULL,
  demo_url   TEXT,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  priority   INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.system_config (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  description TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- --------------------------------------------------------------------------
-- Phase 3: helper functions and triggers
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_username(p_username TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_username TEXT;
BEGIN
  v_username := LOWER(REGEXP_REPLACE(COALESCE(p_username, ''), '[^a-zA-Z0-9_]', '_', 'g'));
  v_username := TRIM(BOTH '_' FROM v_username);

  IF LENGTH(v_username) < 3 THEN
    RAISE EXCEPTION 'Username must be at least 3 characters';
  END IF;

  IF LENGTH(v_username) > 32 THEN
    v_username := LEFT(v_username, 32);
  END IF;

  RETURN v_username;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RETURN NEW;
  END IF;

  IF COALESCE(auth.role(), '') = 'service_role'
     OR COALESCE(current_setting('app.allow_profile_protected_update', TRUE), '') = 'on' THEN
    RETURN NEW;
  END IF;

  IF NEW.balance IS DISTINCT FROM OLD.balance
     OR NEW.role IS DISTINCT FROM OLD.role
     OR NEW.password_hash IS DISTINCT FROM OLD.password_hash
     OR NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
    RAISE EXCEPTION 'Protected profile fields must be changed through admin RPCs';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER profiles_protect_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_fields();

CREATE TRIGGER fixtures_updated_at
  BEFORE UPDATE ON public.fixtures
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Optional compatibility with Supabase Auth. Custom username/password profiles
-- do not depend on this trigger.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_username TEXT;
BEGIN
  v_username := public.normalize_username(
    COALESCE(
      NEW.raw_user_meta_data->>'username',
      SPLIT_PART(COALESCE(NEW.email, ''), '@', 1),
      'user_' || SUBSTRING(NEW.id::TEXT, 1, 8)
    )
  );

  IF EXISTS (SELECT 1 FROM public.profiles WHERE username = v_username) THEN
    v_username := LEFT(v_username, 24) || '_' || SUBSTRING(NEW.id::TEXT, 1, 7);
  END IF;

  INSERT INTO public.profiles (id, username, full_name, avatar_url, role, balance)
  VALUES (
    NEW.id,
    v_username,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url',
    COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'client'::public.user_role),
    COALESCE((NEW.raw_user_meta_data->>'balance')::NUMERIC, 0)
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.resolve_actor_id(p_actor_id UUID DEFAULT NULL)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.role(), '') = 'service_role' THEN
    RETURN p_actor_id;
  END IF;

  RETURN auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.get_auth_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role::TEXT FROM public.profiles WHERE id = auth.uid() AND is_active = TRUE;
$$;

CREATE OR REPLACE FUNCTION public.has_role(p_user_id UUID, p_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_user_id
      AND is_active = TRUE
      AND role::TEXT = ANY(p_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_role(
  p_actor_role public.user_role,
  p_target_role public.user_role
) RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_actor_role = 'super_admin' THEN TRUE
    WHEN p_actor_role = 'admin' THEN p_target_role IN ('agent', 'client')
    WHEN p_actor_role = 'agent' THEN p_target_role = 'client'
    ELSE FALSE
  END;
$$;

CREATE OR REPLACE FUNCTION public.generate_bet_code()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
AS $$
DECLARE
  v_chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code  TEXT;
BEGIN
  LOOP
    v_code := 'G365-';
    FOR v_pos IN 1..8 LOOP
      v_code := v_code || SUBSTRING(v_chars FROM (FLOOR(RANDOM() * LENGTH(v_chars)) + 1)::INTEGER FOR 1);
    END LOOP;

    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.bet_codes WHERE code = v_code);
  END LOOP;

  RETURN v_code;
END;
$$;

-- --------------------------------------------------------------------------
-- Phase 4: RLS policies
-- --------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bet_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_exposure ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.casino_games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_read_own
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY profiles_staff_read
  ON public.profiles FOR SELECT
  USING (public.has_role(auth.uid(), ARRAY['super_admin', 'admin', 'agent']));

CREATE POLICY profiles_update_own_basic
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY profiles_staff_update
  ON public.profiles FOR UPDATE
  USING (public.has_role(auth.uid(), ARRAY['super_admin', 'admin', 'agent']))
  WITH CHECK (public.has_role(auth.uid(), ARRAY['super_admin', 'admin', 'agent']));

CREATE POLICY bets_read_own
  ON public.bets FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY bets_staff_read
  ON public.bets FOR SELECT
  USING (public.has_role(auth.uid(), ARRAY['super_admin', 'admin', 'agent']));

CREATE POLICY transactions_read_own
  ON public.transactions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY transactions_staff_read
  ON public.transactions FOR SELECT
  USING (public.has_role(auth.uid(), ARRAY['super_admin', 'admin', 'agent']));

CREATE POLICY bet_codes_public_read
  ON public.bet_codes FOR SELECT
  USING (TRUE);

CREATE POLICY bet_codes_authenticated_insert
  ON public.bet_codes FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY match_exposure_service_all
  ON public.match_exposure FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY fixtures_public_read
  ON public.fixtures FOR SELECT
  USING (TRUE);

CREATE POLICY fixtures_service_write
  ON public.fixtures FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY leagues_public_read
  ON public.leagues FOR SELECT
  USING (TRUE);

CREATE POLICY leagues_service_write
  ON public.leagues FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY casino_games_public_read
  ON public.casino_games FOR SELECT
  USING (TRUE);

CREATE POLICY casino_games_service_write
  ON public.casino_games FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY system_config_service_read
  ON public.system_config FOR SELECT
  USING (auth.role() = 'service_role');

CREATE POLICY system_config_service_write
  ON public.system_config FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- --------------------------------------------------------------------------
-- Phase 5: RPC functions
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.place_bet(
  p_match_name TEXT,
  p_bet_type TEXT,
  p_market TEXT,
  p_selection TEXT,
  p_odds NUMERIC,
  p_stake NUMERIC,
  p_fixture_id BIGINT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL,
  p_bet_code TEXT DEFAULT NULL,
  p_selections JSONB DEFAULT NULL,
  p_total_odds NUMERIC DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id        UUID;
  v_balance        NUMERIC;
  v_bet_id         UUID;
  v_potential_win  NUMERIC;
  v_min_stake      NUMERIC;
  v_max_exposure   NUMERIC;
  v_existing       RECORD;
  v_code           TEXT;
  v_selections     JSONB;
  v_selection      JSONB;
  v_fixture_id     BIGINT;
  v_liability_each NUMERIC;
BEGIN
  v_user_id := CASE
    WHEN COALESCE(auth.role(), '') = 'service_role' THEN p_user_id
    ELSE auth.uid()
  END;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_stake <= 0 THEN
    RAISE EXCEPTION 'Stake must be greater than 0';
  END IF;

  IF p_odds <= 1 THEN
    RAISE EXCEPTION 'Invalid odds: must be greater than 1.00';
  END IF;

  SELECT COALESCE(value::NUMERIC, 1.00)
  INTO v_min_stake
  FROM public.system_config
  WHERE key = 'min_stake';

  v_min_stake := COALESCE(v_min_stake, 1.00);

  IF p_stake < v_min_stake THEN
    RAISE EXCEPTION 'Minimum stake is TND %', v_min_stake;
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT b.id, b.potential_win, b.bet_code, p.balance AS current_balance
    INTO v_existing
    FROM public.bets b
    JOIN public.profiles p ON p.id = b.user_id
    WHERE b.user_id = v_user_id
      AND b.idempotency_key = p_idempotency_key
    ORDER BY b.created_at DESC
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'success', TRUE,
        'bet_id', v_existing.id,
        'code', v_existing.bet_code,
        'potential_win', v_existing.potential_win,
        'new_balance', v_existing.current_balance,
        'idempotent', TRUE
      );
    END IF;
  END IF;

  SELECT balance
  INTO v_balance
  FROM public.profiles
  WHERE id = v_user_id AND is_active = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found or inactive';
  END IF;

  IF v_balance < p_stake THEN
    RAISE EXCEPTION 'Insufficient balance. Available: %, Required: %', ROUND(v_balance, 2), ROUND(p_stake, 2);
  END IF;

  v_potential_win := ROUND(p_stake * p_odds, 2);
  v_selections := COALESCE(
    p_selections,
    jsonb_build_array(jsonb_build_object(
      'matchId', p_fixture_id,
      'matchName', p_match_name,
      'market', p_market,
      'selection', p_selection,
      'odds', p_odds
    ))
  );

  SELECT COALESCE(value::NUMERIC, 1000000)
  INTO v_max_exposure
  FROM public.system_config
  WHERE key = 'max_match_exposure';

  v_max_exposure := COALESCE(v_max_exposure, 1000000);

  FOR v_selection IN SELECT value FROM jsonb_array_elements(v_selections) LOOP
    IF (v_selection ? 'matchId') AND (v_selection->>'matchId') ~ '^[0-9]+$' THEN
      v_fixture_id := NULLIF((v_selection->>'matchId')::BIGINT, 0);
    ELSE
      v_fixture_id := NULL;
    END IF;

    IF v_fixture_id IS NOT NULL THEN
      IF COALESCE((SELECT total_liability FROM public.match_exposure WHERE fixture_id = v_fixture_id), 0) + v_potential_win > v_max_exposure THEN
        RAISE EXCEPTION 'Betting limit reached for fixture %', v_fixture_id;
      END IF;
    END IF;
  END LOOP;

  v_code := UPPER(COALESCE(p_bet_code, public.generate_bet_code()));
  IF v_code !~ '^G365-[A-Z2-9]{8}$' THEN
    RAISE EXCEPTION 'Invalid bet code format';
  END IF;

  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);

  UPDATE public.profiles
  SET balance = balance - p_stake
  WHERE id = v_user_id;

  INSERT INTO public.bets (
    user_id, fixture_id, match_name, bet_type, market, selection,
    odds, stake, potential_win, bet_code, idempotency_key
  )
  VALUES (
    v_user_id, p_fixture_id, p_match_name, p_bet_type, p_market, p_selection,
    p_odds, p_stake, v_potential_win, v_code, p_idempotency_key
  )
  RETURNING id INTO v_bet_id;

  INSERT INTO public.transactions (user_id, amount, type, status, description, bet_id)
  VALUES (v_user_id, -p_stake, 'bet', 'completed', 'Bet placed: ' || v_code, v_bet_id);

  INSERT INTO public.bet_codes (
    code, user_id, primary_bet_id, selections, stake, total_odds,
    potential_win, status, idempotency_key
  )
  VALUES (
    v_code, v_user_id, v_bet_id, v_selections, p_stake,
    COALESCE(p_total_odds, p_odds), v_potential_win, 'pending', p_idempotency_key
  );

  v_liability_each := CASE
    WHEN jsonb_array_length(v_selections) > 0 THEN v_potential_win / jsonb_array_length(v_selections)
    ELSE v_potential_win
  END;

  FOR v_selection IN SELECT value FROM jsonb_array_elements(v_selections) LOOP
    IF (v_selection ? 'matchId') AND (v_selection->>'matchId') ~ '^[0-9]+$' THEN
      v_fixture_id := NULLIF((v_selection->>'matchId')::BIGINT, 0);
      IF v_fixture_id IS NOT NULL THEN
        INSERT INTO public.match_exposure (fixture_id, total_liability, updated_at)
        VALUES (v_fixture_id, v_liability_each, NOW())
        ON CONFLICT (fixture_id) DO UPDATE
          SET total_liability = public.match_exposure.total_liability + EXCLUDED.total_liability,
              updated_at = NOW();
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'success', TRUE,
    'bet_id', v_bet_id,
    'code', v_code,
    'potential_win', v_potential_win,
    'new_balance', v_balance - p_stake,
    'idempotent', FALSE
  );
END;
$$;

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
  v_actor_id      UUID;
  v_actor_role    public.user_role;
  v_receiver_role public.user_role;
  v_new_balance   NUMERIC;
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

  SELECT role
  INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id AND is_active = TRUE;

  IF NOT FOUND OR v_actor_role NOT IN ('super_admin', 'admin', 'agent') THEN
    RAISE EXCEPTION 'Unauthorized: only super admins, admins, or agents can transfer funds';
  END IF;

  SELECT role
  INTO v_receiver_role
  FROM public.profiles
  WHERE id = p_receiver_id AND is_active = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Receiver profile not found or inactive';
  END IF;

  IF NOT public.can_manage_role(v_actor_role, v_receiver_role)
     AND NOT (v_actor_role = 'super_admin') THEN
    RAISE EXCEPTION 'Unauthorized: role hierarchy blocks this transfer';
  END IF;

  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);

  IF p_type = 'deposit' THEN
    UPDATE public.profiles
    SET balance = balance + p_amount
    WHERE id = p_receiver_id
    RETURNING balance INTO v_new_balance;

    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description)
    VALUES (p_receiver_id, v_actor_id, p_amount, 'deposit', 'completed', 'Balance deposit by ' || v_actor_role::TEXT);
  ELSE
    IF (SELECT balance FROM public.profiles WHERE id = p_receiver_id) < p_amount THEN
      RAISE EXCEPTION 'Insufficient user balance for withdrawal';
    END IF;

    UPDATE public.profiles
    SET balance = balance - p_amount
    WHERE id = p_receiver_id
    RETURNING balance INTO v_new_balance;

    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description)
    VALUES (p_receiver_id, v_actor_id, -p_amount, 'withdrawal', 'completed', 'Balance withdrawal by ' || v_actor_role::TEXT);
  END IF;

  RETURN v_new_balance;
END;
$$;

CREATE OR REPLACE FUNCTION public.settle_bet(
  p_bet_id UUID,
  p_result TEXT,
  p_actor_id UUID DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id   UUID;
  v_actor_role public.user_role;
  v_bet        public.bets%ROWTYPE;
BEGIN
  v_actor_id := public.resolve_actor_id(p_actor_id);

  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT role INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id AND is_active = TRUE;

  IF v_actor_role NOT IN ('super_admin', 'admin') THEN
    RAISE EXCEPTION 'Unauthorized: only admins can settle bets';
  END IF;

  IF p_result NOT IN ('won', 'lost', 'void', 'cashout') THEN
    RAISE EXCEPTION 'Invalid settlement result: %', p_result;
  END IF;

  SELECT *
  INTO v_bet
  FROM public.bets
  WHERE id = p_bet_id AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bet not found or already settled';
  END IF;

  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);

  UPDATE public.bets
  SET status = p_result::public.bet_status,
      settled_at = NOW()
  WHERE id = p_bet_id;

  UPDATE public.bet_codes
  SET status = p_result::public.bet_status,
      settled_at = NOW()
  WHERE primary_bet_id = p_bet_id OR code = v_bet.bet_code;

  IF p_result = 'won' THEN
    UPDATE public.profiles
    SET balance = balance + v_bet.potential_win
    WHERE id = v_bet.user_id;

    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description, bet_id)
    VALUES (v_bet.user_id, v_actor_id, v_bet.potential_win, 'win', 'completed', 'Won bet: ' || v_bet.bet_code, p_bet_id);
  ELSIF p_result = 'void' THEN
    UPDATE public.profiles
    SET balance = balance + v_bet.stake
    WHERE id = v_bet.user_id;

    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description, bet_id)
    VALUES (v_bet.user_id, v_actor_id, v_bet.stake, 'void', 'completed', 'Voided bet: ' || v_bet.bet_code, p_bet_id);
  ELSIF p_result = 'cashout' THEN
    UPDATE public.profiles
    SET balance = balance + v_bet.stake
    WHERE id = v_bet.user_id;

    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description, bet_id)
    VALUES (v_bet.user_id, v_actor_id, v_bet.stake, 'cashout', 'completed', 'Cashout bet: ' || v_bet.bet_code, p_bet_id);
  END IF;

  RETURN jsonb_build_object('success', TRUE, 'bet_id', p_bet_id, 'status', p_result);
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_bet_code(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.bet_codes%ROWTYPE;
BEGIN
  SELECT *
  INTO v_row
  FROM public.bet_codes
  WHERE code = UPPER(TRIM(p_code));

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bet code % not found', p_code;
  END IF;

  RETURN TO_JSONB(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.update_match_exposure(
  p_fixture_id BIGINT,
  p_liability NUMERIC
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_fixture_id IS NULL OR p_fixture_id = 0 OR p_liability = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.match_exposure (fixture_id, total_liability, updated_at)
  VALUES (p_fixture_id, p_liability, NOW())
  ON CONFLICT (fixture_id) DO UPDATE
    SET total_liability = public.match_exposure.total_liability + EXCLUDED.total_liability,
        updated_at = NOW();
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_balance(p_user_id UUID DEFAULT NULL)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_balance NUMERIC;
BEGIN
  v_user_id := CASE
    WHEN COALESCE(auth.role(), '') = 'service_role' THEN p_user_id
    ELSE auth.uid()
  END;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT balance INTO v_balance
  FROM public.profiles
  WHERE id = v_user_id AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found or inactive';
  END IF;

  RETURN v_balance;
END;
$$;

CREATE OR REPLACE FUNCTION public.bootstrap_super_admin(
  p_username TEXT,
  p_password_hash TEXT,
  p_full_name TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL,
  p_initial_balance NUMERIC DEFAULT 0
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_username TEXT;
BEGIN
  IF COALESCE(auth.role(), '') NOT IN ('service_role', '') THEN
    RAISE EXCEPTION 'Bootstrap requires service role or direct SQL execution';
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE role = 'super_admin') THEN
    RAISE EXCEPTION 'A super admin already exists';
  END IF;

  IF p_password_hash IS NULL OR LENGTH(p_password_hash) < 20 THEN
    RAISE EXCEPTION 'A valid password hash is required';
  END IF;

  v_username := public.normalize_username(p_username);

  INSERT INTO public.profiles (username, password_hash, full_name, phone, role, balance)
  VALUES (v_username, p_password_hash, p_full_name, p_phone, 'super_admin', GREATEST(COALESCE(p_initial_balance, 0), 0))
  RETURNING id INTO v_user_id;

  IF COALESCE(p_initial_balance, 0) > 0 THEN
    INSERT INTO public.transactions (user_id, amount, type, status, description)
    VALUES (v_user_id, p_initial_balance, 'mint', 'completed', 'Initial super admin balance');
  END IF;

  RETURN v_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_profile_account(
  p_actor_id UUID,
  p_username TEXT,
  p_password_hash TEXT,
  p_role public.user_role DEFAULT 'client',
  p_initial_balance NUMERIC DEFAULT 0,
  p_full_name TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id   UUID;
  v_actor_role public.user_role;
  v_user_id    UUID;
  v_username   TEXT;
BEGIN
  v_actor_id := public.resolve_actor_id(p_actor_id);

  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT role INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id AND is_active = TRUE;

  IF NOT FOUND OR v_actor_role NOT IN ('super_admin', 'admin', 'agent') THEN
    RAISE EXCEPTION 'Unauthorized: only staff can create users';
  END IF;

  IF NOT public.can_manage_role(v_actor_role, p_role) THEN
    RAISE EXCEPTION 'Unauthorized: role hierarchy blocks creating %', p_role;
  END IF;

  IF p_password_hash IS NULL OR LENGTH(p_password_hash) < 20 THEN
    RAISE EXCEPTION 'A valid password hash is required';
  END IF;

  IF COALESCE(p_initial_balance, 0) < 0 THEN
    RAISE EXCEPTION 'Initial balance cannot be negative';
  END IF;

  v_username := public.normalize_username(p_username);

  INSERT INTO public.profiles (username, password_hash, full_name, phone, role, balance, created_by)
  VALUES (v_username, p_password_hash, p_full_name, p_phone, p_role, COALESCE(p_initial_balance, 0), v_actor_id)
  RETURNING id INTO v_user_id;

  IF COALESCE(p_initial_balance, 0) > 0 THEN
    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description)
    VALUES (v_user_id, v_actor_id, p_initial_balance, 'deposit', 'completed', 'Initial balance by ' || v_actor_role::TEXT);
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'id', id,
      'username', username,
      'full_name', full_name,
      'phone', phone,
      'role', role,
      'balance', balance,
      'created_at', created_at
    )
    FROM public.profiles
    WHERE id = v_user_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_user_role(
  p_actor_id UUID,
  p_target_user_id UUID,
  p_role public.user_role
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id    UUID;
  v_actor_role  public.user_role;
  v_target_role public.user_role;
BEGIN
  v_actor_id := public.resolve_actor_id(p_actor_id);

  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT role INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id AND is_active = TRUE;

  IF v_actor_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Only super admins can assign staff roles';
  END IF;

  SELECT role INTO v_target_role
  FROM public.profiles
  WHERE id = p_target_user_id AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target profile not found or inactive';
  END IF;

  IF v_target_role = 'super_admin'
     AND p_role <> 'super_admin'
     AND (SELECT COUNT(*) FROM public.profiles WHERE role = 'super_admin' AND id <> p_target_user_id) = 0 THEN
    RAISE EXCEPTION 'Cannot remove the last super admin';
  END IF;

  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);

  UPDATE public.profiles
  SET role = p_role
  WHERE id = p_target_user_id;

  RETURN jsonb_build_object('success', TRUE, 'user_id', p_target_user_id, 'role', p_role);
END;
$$;

CREATE OR REPLACE FUNCTION public.set_user_password_hash(
  p_actor_id UUID,
  p_target_user_id UUID,
  p_password_hash TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id    UUID;
  v_actor_role  public.user_role;
  v_target_role public.user_role;
BEGIN
  v_actor_id := public.resolve_actor_id(p_actor_id);

  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT role INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id AND is_active = TRUE;

  SELECT role INTO v_target_role
  FROM public.profiles
  WHERE id = p_target_user_id AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target profile not found or inactive';
  END IF;

  IF NOT public.can_manage_role(v_actor_role, v_target_role) AND v_actor_id <> p_target_user_id THEN
    RAISE EXCEPTION 'Unauthorized to reset this password';
  END IF;

  IF p_password_hash IS NULL OR LENGTH(p_password_hash) < 20 THEN
    RAISE EXCEPTION 'A valid password hash is required';
  END IF;

  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);

  UPDATE public.profiles
  SET password_hash = p_password_hash
  WHERE id = p_target_user_id;

  RETURN jsonb_build_object('success', TRUE, 'user_id', p_target_user_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_users(
  p_actor_id UUID,
  p_search TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
) RETURNS TABLE (
  id UUID,
  username TEXT,
  full_name TEXT,
  phone TEXT,
  role TEXT,
  balance NUMERIC,
  is_active BOOLEAN,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id   UUID;
  v_actor_role public.user_role;
BEGIN
  v_actor_id := public.resolve_actor_id(p_actor_id);

  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT p.role INTO v_actor_role
  FROM public.profiles p
  WHERE p.id = v_actor_id AND p.is_active = TRUE;

  IF v_actor_role NOT IN ('super_admin', 'admin', 'agent') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT p.id, p.username, p.full_name, p.phone, p.role::TEXT, p.balance, p.is_active, p.created_at
  FROM public.profiles p
  WHERE (
      COALESCE(p_search, '') = ''
      OR p.username ILIKE '%' || p_search || '%'
      OR COALESCE(p.full_name, '') ILIKE '%' || p_search || '%'
      OR COALESCE(p.phone, '') ILIKE '%' || p_search || '%'
    )
    AND (
      v_actor_role = 'super_admin'
      OR (v_actor_role = 'admin' AND p.role IN ('agent', 'client'))
      OR (v_actor_role = 'agent' AND p.role = 'client')
    )
  ORDER BY p.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_recent_transactions(
  p_actor_id UUID,
  p_limit INTEGER DEFAULT 50
) RETURNS SETOF public.transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id   UUID;
  v_actor_role public.user_role;
BEGIN
  v_actor_id := public.resolve_actor_id(p_actor_id);

  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT role INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id AND is_active = TRUE;

  IF v_actor_role NOT IN ('super_admin', 'admin', 'agent') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT *
  FROM public.transactions
  ORDER BY created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_dashboard_stats(p_actor_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id   UUID;
  v_actor_role public.user_role;
  v_since      TIMESTAMPTZ := NOW() - INTERVAL '24 hours';
  v_new_users  INTEGER;
  v_volume     NUMERIC;
BEGIN
  v_actor_id := public.resolve_actor_id(p_actor_id);

  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT role INTO v_actor_role
  FROM public.profiles
  WHERE id = v_actor_id AND is_active = TRUE;

  IF v_actor_role NOT IN ('super_admin', 'admin', 'agent') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT COUNT(*) INTO v_new_users
  FROM public.profiles
  WHERE created_at >= v_since;

  SELECT COALESCE(SUM(ABS(amount)), 0) INTO v_volume
  FROM public.transactions
  WHERE type = 'bet' AND created_at >= v_since;

  RETURN jsonb_build_object(
    'newUsers', v_new_users,
    'volume', v_volume
  );
END;
$$;

-- --------------------------------------------------------------------------
-- Phase 6: indexes
-- --------------------------------------------------------------------------
CREATE UNIQUE INDEX profiles_username_lower_idx ON public.profiles (LOWER(username));
CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_profiles_created_at ON public.profiles(created_at DESC);

CREATE INDEX idx_fixtures_starting_at ON public.fixtures(starting_at);
CREATE INDEX idx_fixtures_status ON public.fixtures(status);
CREATE INDEX idx_fixtures_sport ON public.fixtures(sport);
CREATE INDEX idx_fixtures_priority ON public.fixtures(priority_score DESC);
CREATE INDEX idx_fixtures_tier ON public.fixtures(tier);
CREATE INDEX idx_fixtures_league ON public.fixtures(league_id);
CREATE INDEX idx_fixtures_sport_status_start ON public.fixtures(sport, status, starting_at);

CREATE INDEX idx_bets_user_id ON public.bets(user_id);
CREATE INDEX idx_bets_status ON public.bets(status);
CREATE INDEX idx_bets_created_at ON public.bets(created_at DESC);
CREATE UNIQUE INDEX idx_bets_idempotency ON public.bets(user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX idx_transactions_user_id ON public.transactions(user_id);
CREATE INDEX idx_transactions_sender_id ON public.transactions(sender_id);
CREATE INDEX idx_transactions_created_at ON public.transactions(created_at DESC);
CREATE INDEX idx_transactions_type ON public.transactions(type);

CREATE INDEX idx_bet_codes_code ON public.bet_codes(code);
CREATE INDEX idx_bet_codes_user_id ON public.bet_codes(user_id);
CREATE UNIQUE INDEX idx_bet_codes_idempotency ON public.bet_codes(user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX idx_casino_games_active_priority ON public.casino_games(is_active, priority DESC);
CREATE INDEX idx_casino_games_category ON public.casino_games(category);

-- --------------------------------------------------------------------------
-- Phase 7: realtime, grants, seed data
-- --------------------------------------------------------------------------
ALTER TABLE public.profiles REPLICA IDENTITY FULL;
ALTER TABLE public.bets REPLICA IDENTITY FULL;
ALTER TABLE public.fixtures REPLICA IDENTITY FULL;

DO $$
DECLARE
  v_table TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_table IN ARRAY ARRAY['profiles', 'bets', 'fixtures'] LOOP
      BEGIN
        EXECUTE FORMAT('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
      EXCEPTION
        WHEN duplicate_object THEN NULL;
      END;
    END LOOP;
  END IF;
END $$;

INSERT INTO public.system_config (key, value, description) VALUES
  ('min_stake', '1.00', 'Minimum stake amount in TND'),
  ('max_match_exposure', '1000000', 'Maximum liability per fixture in TND')
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    description = EXCLUDED.description,
    updated_at = NOW();

INSERT INTO public.casino_games (provider, category, title, image_url, demo_url, priority) VALUES
  ('Spribe', 'crash', 'Aviator', 'https://spribe.co/static/images/games/aviator.jpg', 'https://spribe.co/games/aviator', 120),
  ('Pragmatic Play', 'slots', 'Gates of Olympus', 'https://static.pragmaticplay.net/gs2c/common/game-images/vs20olympgate.png', 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs20olympgate&lang=en&cur=USD', 110),
  ('Pragmatic Play', 'slots', 'Sweet Bonanza', 'https://static.pragmaticplay.net/gs2c/common/game-images/vs20fruitsw.png', 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs20fruitsw&lang=en&cur=USD', 105),
  ('Pragmatic Play', 'slots', 'Sugar Rush', 'https://static.pragmaticplay.net/gs2c/common/game-images/vs20sugarrush.png', 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs20sugarrush&lang=en&cur=USD', 95),
  ('Pragmatic Play', 'slots', 'Big Bass Bonanza', 'https://static.pragmaticplay.net/gs2c/common/game-images/vs10bbbonanza.png', 'https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=vs10bbbonanza&lang=en&cur=USD', 90),
  ('Pragmatic Play', 'live', 'Mega Wheel', 'https://static.pragmaticplay.net/gs2c/common/game-images/megaroulette.png', 'https://www.pragmaticplay.com/en/games/mega-wheel/', 85),
  ('Evolution', 'live', 'Monopoly Live', 'https://images.unsplash.com/photo-1611996575749-79a3a250f948?q=80&w=600&auto=format&fit=crop', 'https://www.evolution.com/our-games/game-shows/monopoly-live/', 80);

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.fixtures, public.leagues, public.casino_games, public.bet_codes TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.bootstrap_super_admin(TEXT, TEXT, TEXT, TEXT, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_super_admin(TEXT, TEXT, TEXT, TEXT, NUMERIC) TO service_role;

COMMIT;
