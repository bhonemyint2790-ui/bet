-- ============================================================================
-- GAGNANT365 SUPREME UNIFIED DATABASE SETUP
-- Version: 3.5 (Production Grade - Ultimate Consolidation)
-- ============================================================================
-- WARNING: This script WIPES and REBUILDS the entire betting schema.
-- It integrates core betting logic, advanced risk management, agent systems,
-- and security-first RLS policies.
-- ============================================================================

BEGIN;

-- --------------------------------------------------------------------------
-- Phase 1: Wipe Old Objects (Clean Slate)
-- --------------------------------------------------------------------------
DO $$ 
DECLARE
    r RECORD;
BEGIN
    -- Drop all triggers in public schema
    FOR r IN (SELECT trigger_name, event_object_table FROM information_schema.triggers WHERE trigger_schema = 'public') LOOP
        EXECUTE 'DROP TRIGGER IF EXISTS ' || quote_ident(r.trigger_name) || ' ON ' || quote_ident(r.event_object_table) || ' CASCADE;';
    END LOOP;
END $$;

DROP TABLE IF EXISTS public.audit_logs CASCADE;
DROP TABLE IF EXISTS public.agent_commissions CASCADE;
DROP TABLE IF EXISTS public.user_limits CASCADE;
DROP TABLE IF EXISTS public.odds_history CASCADE;
DROP TABLE IF EXISTS public.transactions CASCADE;
DROP TABLE IF EXISTS public.bet_codes CASCADE;
DROP TABLE IF EXISTS public.bets CASCADE;
DROP TABLE IF EXISTS public.match_exposure CASCADE;
DROP TABLE IF EXISTS public.fixtures CASCADE;
DROP TABLE IF EXISTS public.leagues CASCADE;
DROP TABLE IF EXISTS public.casino_games CASCADE;
DROP TABLE IF EXISTS public.system_config CASCADE;
DROP TABLE IF EXISTS public.vip_tiers CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

DROP FUNCTION IF EXISTS public.place_bet CASCADE;
DROP FUNCTION IF EXISTS public.transfer_balance CASCADE;
DROP FUNCTION IF EXISTS public.settle_bet CASCADE;
DROP FUNCTION IF EXISTS public.resolve_bet_code CASCADE;
DROP FUNCTION IF EXISTS public.update_match_exposure CASCADE;
DROP FUNCTION IF EXISTS public.get_my_balance CASCADE;
DROP FUNCTION IF EXISTS public.get_my_role CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user CASCADE;
DROP FUNCTION IF EXISTS public.protect_profile_fields CASCADE;
DROP FUNCTION IF EXISTS public.update_updated_at CASCADE;
DROP FUNCTION IF EXISTS public.generate_bet_code CASCADE;
DROP FUNCTION IF EXISTS public.normalize_username CASCADE;
DROP FUNCTION IF EXISTS public.resolve_actor_id CASCADE;
DROP FUNCTION IF EXISTS public.can_manage_role CASCADE;
DROP FUNCTION IF EXISTS public.bootstrap_super_admin CASCADE;
DROP FUNCTION IF EXISTS public.track_odds_movement CASCADE;
DROP FUNCTION IF EXISTS public.audit_transfers CASCADE;
DROP FUNCTION IF EXISTS public.admin_dashboard_stats CASCADE;
DROP FUNCTION IF EXISTS public.admin_recent_transactions CASCADE;
DROP FUNCTION IF EXISTS public.admin_list_users CASCADE;

DROP TYPE IF EXISTS public.bet_status CASCADE;
DROP TYPE IF EXISTS public.user_role CASCADE;

-- --------------------------------------------------------------------------
-- Phase 2: Extensions & Types
-- --------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE public.user_role AS ENUM ('super_admin', 'admin', 'agent', 'client');
CREATE TYPE public.bet_status AS ENUM ('pending', 'won', 'lost', 'void', 'cashout');

-- --------------------------------------------------------------------------
-- Phase 3: Core Tables
-- --------------------------------------------------------------------------

-- 3.1 Leagues
CREATE TABLE public.leagues (
  id         BIGINT PRIMARY KEY,
  name       TEXT NOT NULL,
  flag_url   TEXT,
  logo       TEXT,
  country    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.2 Fixtures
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
  status         TEXT NOT NULL DEFAULT 'upcoming', -- 'live', 'upcoming', 'finished', 'cancelled'
  minute         INTEGER,
  starting_at    TIMESTAMPTZ,
  odds_1         NUMERIC(10,4),
  odds_x         NUMERIC(10,4),
  odds_2         NUMERIC(10,4),
  odds_over      NUMERIC(10,4),
  odds_under     NUMERIC(10,4),
  priority_score INTEGER NOT NULL DEFAULT 20,
  tier           INTEGER NOT NULL DEFAULT 3,
  overround      NUMERIC(6,2),
  totals_point   NUMERIC(5,2) NOT NULL DEFAULT 2.50,
  sport          TEXT NOT NULL DEFAULT 'football',
  source         TEXT,
  is_locked      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fixtures_tier_check CHECK (tier BETWEEN 1 AND 5)
);

-- 3.3 VIP Tiers
CREATE TABLE public.vip_tiers (
  id                SERIAL PRIMARY KEY,
  name              TEXT UNIQUE NOT NULL,
  min_turnover      NUMERIC(20,2) NOT NULL DEFAULT 0,
  rebate_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.4 Profiles (Users)
CREATE TABLE public.profiles (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username      TEXT NOT NULL,
  full_name     TEXT,
  phone         TEXT,
  avatar_url    TEXT,
  role          public.user_role NOT NULL DEFAULT 'client',
  balance       NUMERIC(20,2) NOT NULL DEFAULT 0.00,
  password_hash TEXT, -- For custom authentication system
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_by    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  vip_tier_id   INTEGER REFERENCES public.vip_tiers(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT profiles_username_key UNIQUE (username),
  CONSTRAINT profiles_balance_nonnegative CHECK (balance >= 0)
);

-- 3.5 Bets
CREATE TABLE public.bets (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  fixture_id      BIGINT REFERENCES public.fixtures(id) ON DELETE SET NULL,
  match_name      TEXT NOT NULL,
  bet_type        TEXT NOT NULL, -- 'single', 'accumulator'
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

-- 3.6 Transactions (Ledger)
CREATE TABLE public.transactions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_id   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount      NUMERIC(20,2) NOT NULL,
  type        TEXT NOT NULL, -- 'deposit', 'withdrawal', 'bet', 'win', 'transfer', 'void', 'cashout', 'refund'
  status      TEXT NOT NULL DEFAULT 'completed',
  description TEXT,
  bet_id      UUID REFERENCES public.bets(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT transactions_type_check CHECK (
    type IN ('deposit', 'withdrawal', 'bet', 'win', 'transfer', 'bonus', 'refund', 'adjustment', 'mint', 'void', 'cashout')
  ),
  CONSTRAINT transactions_status_check CHECK (status IN ('pending', 'completed', 'failed', 'cancelled'))
);

-- 3.7 Bet Codes (Shareable / Acca tracking)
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

-- 3.8 Match Exposure (Liability Tracking)
CREATE TABLE public.match_exposure (
  fixture_id      BIGINT PRIMARY KEY REFERENCES public.fixtures(id) ON DELETE CASCADE,
  total_liability NUMERIC(20,2) NOT NULL DEFAULT 0,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.9 Casino Games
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

-- 3.10 System Config
CREATE TABLE public.system_config (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  description TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- --------------------------------------------------------------------------
-- Phase 4: Extension Tables (Risk, History, Agent)
-- --------------------------------------------------------------------------

CREATE TABLE public.user_limits (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  max_stake     NUMERIC(20,2) NOT NULL DEFAULT 1000.00,
  max_daily_win NUMERIC(20,2) NOT NULL DEFAULT 10000.00,
  is_blocked    BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.odds_history (
  id          BIGSERIAL PRIMARY KEY,
  fixture_id  BIGINT REFERENCES public.fixtures(id) ON DELETE CASCADE,
  odds_1      NUMERIC(10,4),
  odds_x      NUMERIC(10,4),
  odds_2      NUMERIC(10,4),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.agent_commissions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id          UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id         UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  turnover          NUMERIC(20,2) NOT NULL DEFAULT 0,
  commission_earned NUMERIC(20,2) NOT NULL DEFAULT 0,
  period_start      DATE NOT NULL,
  period_end        DATE NOT NULL,
  is_paid           BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  user_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action     TEXT NOT NULL,
  details    JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- --------------------------------------------------------------------------
-- Phase 5: Helper Functions & Security Helpers
-- --------------------------------------------------------------------------

-- 5.1 Username Normalization
CREATE OR REPLACE FUNCTION public.normalize_username(p_username TEXT)
RETURNS TEXT LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  v_username TEXT;
BEGIN
  v_username := LOWER(REGEXP_REPLACE(COALESCE(p_username, ''), '[^a-zA-Z0-9_]', '_', 'g'));
  v_username := TRIM(BOTH '_' FROM v_username);
  IF LENGTH(v_username) < 3 THEN 
    -- Fallback for short usernames
    v_username := v_username || '_' || SUBSTRING(gen_random_uuid()::TEXT, 1, 4);
  END IF;
  IF LENGTH(v_username) > 32 THEN v_username := LEFT(v_username, 32); END IF;
  RETURN v_username;
END;
$$;

-- 5.2 Role Lookup (Recursion-Free)
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.user_role LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- 5.3 Balance Lookup
CREATE OR REPLACE FUNCTION public.get_my_balance()
RETURNS NUMERIC LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT balance FROM public.profiles WHERE id = auth.uid();
$$;

-- 5.4 Updated At Trigger
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 5.5 Profile Field Protection
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'UPDATE' THEN RETURN NEW; END IF;
  
  -- Bypass for service role or explicit override
  IF COALESCE(auth.role(), '') = 'service_role' 
     OR COALESCE(current_setting('app.allow_profile_protected_update', TRUE), '') = 'on' THEN
    RETURN NEW;
  END IF;

  -- Protect balance and role from direct frontend updates
  IF NEW.balance IS DISTINCT FROM OLD.balance 
     OR NEW.role IS DISTINCT FROM OLD.role 
     OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    
    IF public.get_my_role() != 'super_admin' THEN
      RAISE EXCEPTION 'Protected profile fields must be changed through authorized RPCs or by a Super Admin';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 5.6 Handle New User (Auth Hook)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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

  -- Check collisions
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
    COALESCE((NEW.raw_user_meta_data->>'balance')::NUMERIC, 0.00)
  )
  ON CONFLICT (id) DO UPDATE SET
    username = COALESCE(EXCLUDED.username, public.profiles.username),
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);

  RETURN NEW;
END;
$$;

-- 5.7 Odds Tracking
CREATE OR REPLACE FUNCTION public.track_odds_movement()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF (OLD.odds_1 IS DISTINCT FROM NEW.odds_1 
      OR OLD.odds_x IS DISTINCT FROM NEW.odds_x 
      OR OLD.odds_2 IS DISTINCT FROM NEW.odds_2) THEN
    INSERT INTO public.odds_history (fixture_id, odds_1, odds_x, odds_2)
    VALUES (NEW.id, NEW.odds_1, NEW.odds_x, NEW.odds_2);
  END IF;
  RETURN NEW;
END;
$$;

-- 5.8 Transfer Audit
CREATE OR REPLACE FUNCTION public.audit_transfers()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.audit_logs (user_id, action, details)
  VALUES (NEW.sender_id, 'BALANCE_TRANSFER', jsonb_build_object(
    'recipient_id', NEW.user_id,
    'amount', NEW.amount,
    'description', NEW.description
  ));
  RETURN NEW;
END;
$$;

-- Triggers Binding
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER profiles_protect_fields BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.protect_profile_fields();
CREATE TRIGGER fixtures_updated_at BEFORE UPDATE ON public.fixtures FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER odds_movement_trigger AFTER UPDATE ON public.fixtures FOR EACH ROW EXECUTE FUNCTION public.track_odds_movement();
CREATE TRIGGER transfer_audit_trigger AFTER INSERT ON public.transactions FOR EACH ROW WHEN (NEW.type = 'transfer') EXECUTE FUNCTION public.audit_transfers();

-- Auth Trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- --------------------------------------------------------------------------
-- Phase 6: RPC Functions (The Supreme Engine)
-- --------------------------------------------------------------------------

-- 6.1 Actor Resolution
CREATE OR REPLACE FUNCTION public.resolve_actor_id(p_actor_id UUID DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF COALESCE(auth.role(), '') = 'service_role' THEN RETURN p_actor_id; END IF;
  RETURN auth.uid();
END;
$$;

-- 6.2 Role Hierarchy Enforcement
CREATE OR REPLACE FUNCTION public.can_manage_role(p_actor_role public.user_role, p_target_role public.user_role)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN p_actor_role = 'super_admin' THEN TRUE
    WHEN p_actor_role = 'admin' THEN p_target_role IN ('agent', 'client')
    WHEN p_actor_role = 'agent' THEN p_target_role = 'client'
    ELSE FALSE
  END;
$$;

-- 6.3 Bet Code Generation
CREATE OR REPLACE FUNCTION public.generate_bet_code()
RETURNS TEXT LANGUAGE plpgsql VOLATILE AS $$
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

-- 6.4 SUPREME PLACE BET (Atomic Transaction)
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
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
  v_user_id := public.resolve_actor_id(p_user_id);
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  -- Idempotency check
  IF p_idempotency_key IS NOT NULL THEN
    SELECT b.id, b.potential_win, b.bet_code, p.balance AS current_balance
    INTO v_existing
    FROM public.bets b
    JOIN public.profiles p ON p.id = b.user_id
    WHERE b.user_id = v_user_id AND b.idempotency_key = p_idempotency_key
    ORDER BY b.created_at DESC LIMIT 1;
    IF FOUND THEN
      RETURN jsonb_build_object('success', TRUE, 'bet_id', v_existing.id, 'code', v_existing.bet_code, 'potential_win', v_existing.potential_win, 'new_balance', v_existing.current_balance, 'idempotent', TRUE);
    END IF;
  END IF;

  -- Stake validation
  SELECT COALESCE(value::NUMERIC, 1.00) INTO v_min_stake FROM public.system_config WHERE key = 'min_stake';
  IF p_stake < COALESCE(v_min_stake, 1.00) THEN RAISE EXCEPTION 'Minimum stake is TND %', v_min_stake; END IF;

  -- Profile locking
  SELECT balance INTO v_balance FROM public.profiles WHERE id = v_user_id AND is_active = TRUE FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile not found or inactive'; END IF;
  IF v_balance < p_stake THEN RAISE EXCEPTION 'Insufficient balance'; END IF;

  -- Exposure checks
  v_potential_win := ROUND(p_stake * p_odds, 2);
  v_selections := COALESCE(p_selections, jsonb_build_array(jsonb_build_object('matchId', p_fixture_id, 'matchName', p_match_name, 'market', p_market, 'selection', p_selection, 'odds', p_odds)));
  
  SELECT COALESCE(value::NUMERIC, 1000000) INTO v_max_exposure FROM public.system_config WHERE key = 'max_match_exposure';
  FOR v_selection IN SELECT value FROM jsonb_array_elements(v_selections) LOOP
    v_fixture_id := (v_selection->>'matchId')::BIGINT;
    IF v_fixture_id IS NOT NULL THEN
      IF COALESCE((SELECT total_liability FROM public.match_exposure WHERE fixture_id = v_fixture_id), 0) + v_potential_win > v_max_exposure THEN
        RAISE EXCEPTION 'Betting limit reached for fixture %', v_fixture_id;
      END IF;
    END IF;
  END LOOP;

  -- Deduct Balance (with protection bypass)
  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);
  UPDATE public.profiles SET balance = balance - p_stake WHERE id = v_user_id;
  
  -- Insert Bet
  v_code := UPPER(COALESCE(p_bet_code, public.generate_bet_code()));
  INSERT INTO public.bets (user_id, fixture_id, match_name, bet_type, market, selection, odds, stake, potential_win, bet_code, idempotency_key)
  VALUES (v_user_id, p_fixture_id, p_match_name, p_bet_type, p_market, p_selection, p_odds, p_stake, v_potential_win, v_code, p_idempotency_key)
  RETURNING id INTO v_bet_id;

  -- Record Transaction
  INSERT INTO public.transactions (user_id, amount, type, status, description, bet_id)
  VALUES (v_user_id, -p_stake, 'bet', 'completed', 'Bet placed: ' || v_code, v_bet_id);

  -- Store Bet Code Reference
  INSERT INTO public.bet_codes (code, user_id, primary_bet_id, selections, stake, total_odds, potential_win, status, idempotency_key)
  VALUES (v_code, v_user_id, v_bet_id, v_selections, p_stake, COALESCE(p_total_odds, p_odds), v_potential_win, 'pending', p_idempotency_key);

  -- Update Exposure liability
  v_liability_each := v_potential_win / GREATEST(jsonb_array_length(v_selections), 1);
  FOR v_selection IN SELECT value FROM jsonb_array_elements(v_selections) LOOP
    v_fixture_id := (v_selection->>'matchId')::BIGINT;
    IF v_fixture_id IS NOT NULL THEN
      INSERT INTO public.match_exposure (fixture_id, total_liability, updated_at)
      VALUES (v_fixture_id, v_liability_each, NOW())
      ON CONFLICT (fixture_id) DO UPDATE SET total_liability = public.match_exposure.total_liability + EXCLUDED.total_liability, updated_at = NOW();
    END IF;
  END LOOP;

  RETURN jsonb_build_object('success', TRUE, 'bet_id', v_bet_id, 'code', v_code, 'potential_win', v_potential_win, 'new_balance', v_balance - p_stake);
END;
$$;

-- 6.5 SUPREME SETTLE BET
CREATE OR REPLACE FUNCTION public.settle_bet(p_bet_id UUID, p_result TEXT, p_actor_id UUID DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor_id   UUID;
  v_actor_role public.user_role;
  v_bet        public.bets%ROWTYPE;
BEGIN
  v_actor_id := public.resolve_actor_id(p_actor_id);
  SELECT role INTO v_actor_role FROM public.profiles WHERE id = v_actor_id AND is_active = TRUE;
  IF v_actor_role NOT IN ('super_admin', 'admin') THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT * INTO v_bet FROM public.bets WHERE id = p_bet_id AND status = 'pending' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bet already settled or not found'; END IF;

  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);
  
  UPDATE public.bets SET status = p_result::public.bet_status, settled_at = NOW() WHERE id = p_bet_id;
  UPDATE public.bet_codes SET status = p_result::public.bet_status, settled_at = NOW() WHERE primary_bet_id = p_bet_id;

  IF p_result = 'won' THEN
    UPDATE public.profiles SET balance = balance + v_bet.potential_win WHERE id = v_bet.user_id;
    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description, bet_id)
    VALUES (v_bet.user_id, v_actor_id, v_bet.potential_win, 'win', 'completed', 'Won bet: ' || v_bet.bet_code, p_bet_id);
  ELSIF p_result IN ('void', 'cashout') THEN
    UPDATE public.profiles SET balance = balance + v_bet.stake WHERE id = v_bet.user_id;
    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description, bet_id)
    VALUES (v_bet.user_id, v_actor_id, v_bet.stake, p_result, 'completed', p_result || ' bet: ' || v_bet.bet_code, p_bet_id);
  END IF;

  RETURN jsonb_build_object('success', TRUE, 'bet_id', p_bet_id, 'status', p_result);
END;
$$;

-- 6.6 TRANSFER BALANCE (Internal Fund Management)
CREATE OR REPLACE FUNCTION public.transfer_balance(p_sender_id UUID, p_receiver_id UUID, p_amount NUMERIC, p_type TEXT)
RETURNS NUMERIC LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor_id UUID;
  v_actor_role public.user_role;
  v_receiver_role public.user_role;
  v_new_balance NUMERIC;
BEGIN
  v_actor_id := public.resolve_actor_id(p_sender_id);
  SELECT role INTO v_actor_role FROM public.profiles WHERE id = v_actor_id AND is_active = TRUE FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sender profile not found or inactive'; END IF;
  
  IF v_actor_role NOT IN ('super_admin', 'admin', 'agent') THEN RAISE EXCEPTION 'Unauthorized: Only staff can transfer funds'; END IF;

  SELECT role INTO v_receiver_role FROM public.profiles WHERE id = p_receiver_id AND is_active = TRUE FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Receiver not found or inactive'; END IF;
  
  -- Enforce Hierarchy
  IF NOT public.can_manage_role(v_actor_role, v_receiver_role) THEN 
    RAISE EXCEPTION 'Hierarchy violation: % cannot manage %', v_actor_role, v_receiver_role; 
  END IF;

  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);

  IF p_type = 'deposit' THEN
    -- Deduct from sender (including super_admin to keep balance persistent)
    IF (SELECT balance FROM public.profiles WHERE id = v_actor_id) < p_amount THEN 
      RAISE EXCEPTION 'Insufficient balance to transfer (Available: %)', (SELECT balance FROM public.profiles WHERE id = v_actor_id); 
    END IF;
    UPDATE public.profiles SET balance = balance - p_amount WHERE id = v_actor_id;

    -- Add to receiver
    UPDATE public.profiles SET balance = balance + p_amount WHERE id = p_receiver_id RETURNING balance INTO v_new_balance;
    
    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description)
    VALUES (p_receiver_id, v_actor_id, p_amount, 'deposit', 'completed', 'Fund deposit received from ' || v_actor_role::TEXT);
    
  ELSIF p_type = 'withdrawal' THEN
    -- Withdraw from receiver and give back to sender (unless sender is super_admin)
    IF (SELECT balance FROM public.profiles WHERE id = p_receiver_id) < p_amount THEN 
      RAISE EXCEPTION 'Receiver has insufficient balance for withdrawal'; 
    END IF;
    
    UPDATE public.profiles SET balance = balance - p_amount WHERE id = p_receiver_id RETURNING balance INTO v_new_balance;
    
    -- Withdraw from receiver and give back to sender
    UPDATE public.profiles SET balance = balance + p_amount WHERE id = v_actor_id;

    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description)
    VALUES (p_receiver_id, v_actor_id, -p_amount, 'withdrawal', 'completed', 'Fund withdrawal by ' || v_actor_role::TEXT);
  ELSE
    RAISE EXCEPTION 'Invalid transfer type: %', p_type;
  END IF;

  RETURN v_new_balance;
END;
$$;

-- 6.7 RESOLVE BET CODE
CREATE OR REPLACE FUNCTION public.resolve_bet_code(p_code TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_row RECORD;
BEGIN
  SELECT * INTO v_row FROM public.bet_codes WHERE code = UPPER(p_code);
  IF NOT FOUND THEN RAISE EXCEPTION 'Bet code % not found', p_code; END IF;
  RETURN to_jsonb(v_row);
END;
$$;

-- 6.8 ADMIN DASHBOARD STATS
CREATE OR REPLACE FUNCTION public.admin_dashboard_stats(p_actor_id UUID DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role public.user_role;
  v_stats JSONB;
BEGIN
  v_role := public.get_my_role();
  IF v_role NOT IN ('super_admin', 'admin') THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT jsonb_build_object(
    'total_users', (SELECT COUNT(*) FROM public.profiles),
    'total_bets', (SELECT COUNT(*) FROM public.bets),
    'pending_bets', (SELECT COUNT(*) FROM public.bets WHERE status = 'pending'),
    'total_volume', (SELECT COALESCE(SUM(stake), 0) FROM public.bets),
    'total_payout', (SELECT COALESCE(SUM(potential_win), 0) FROM public.bets WHERE status = 'won'),
    'active_fixtures', (SELECT COUNT(*) FROM public.fixtures WHERE status = 'live')
  ) INTO v_stats;

  RETURN v_stats;
END;
$$;

-- 6.9 ADMIN LIST USERS
CREATE OR REPLACE FUNCTION public.admin_list_users(
  p_actor_id UUID,
  p_search TEXT DEFAULT '',
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role public.user_role;
  v_res JSONB;
BEGIN
  v_role := public.get_my_role();
  IF v_role NOT IN ('super_admin', 'admin', 'agent') THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT jsonb_agg(u)
  INTO v_res
  FROM (
    SELECT id, username, full_name, role, balance, created_at, is_active
    FROM public.profiles
    WHERE (username ILIKE '%' || p_search || '%' OR full_name ILIKE '%' || p_search || '%')
    ORDER BY created_at DESC
    LIMIT p_limit
    OFFSET p_offset
  ) u;

  RETURN COALESCE(v_res, '[]'::jsonb);
END;
$$;

-- 6.10 ADMIN RECENT TRANSACTIONS
CREATE OR REPLACE FUNCTION public.admin_recent_transactions(
  p_actor_id UUID,
  p_limit INTEGER DEFAULT 50
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role public.user_role;
  v_res JSONB;
BEGIN
  v_role := public.get_my_role();
  IF v_role NOT IN ('super_admin', 'admin', 'agent') THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT jsonb_agg(t)
  INTO v_res
  FROM (
    SELECT 
      t.id,
      t.created_at,
      t.amount,
      t.type,
      t.description,
      t.user_id,
      p.username
    FROM public.transactions t
    JOIN public.profiles p ON p.id = t.user_id
    ORDER BY t.created_at DESC
    LIMIT p_limit
  ) t;

  RETURN COALESCE(v_res, '[]'::jsonb);
END;
$$;

-- 6.11 GET TICKET (Public Lookup)
CREATE OR REPLACE FUNCTION public.get_ticket(p_code TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ticket JSONB;
BEGIN
  SELECT jsonb_build_object(
    'code', code,
    'selections', selections,
    'stake', stake,
    'total_odds', total_odds,
    'potential_win', potential_win,
    'status', status,
    'created_at', created_at,
    'settled_at', settled_at
  ) INTO v_ticket
  FROM public.bet_codes
  WHERE code = UPPER(p_code);

  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN v_ticket;
END;
$$;

-- 6.9 BOOTSTRAP SUPER ADMIN
CREATE OR REPLACE FUNCTION public.bootstrap_super_admin(p_username TEXT, p_password_hash TEXT, p_full_name TEXT DEFAULT NULL, p_initial_balance NUMERIC DEFAULT 0)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user_id UUID;
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles WHERE role = 'super_admin') THEN RAISE EXCEPTION 'Super admin already exists'; END IF;
  
  -- Note: This requires an entry in auth.users first if used in production Supabase
  -- But for raw SQL testing, we can insert into profiles directly if RLS allows
  -- In Supabase, we usually promote an existing user.
  
  INSERT INTO public.profiles (id, username, password_hash, full_name, role, balance)
  VALUES (gen_random_uuid(), public.normalize_username(p_username), p_password_hash, p_full_name, 'super_admin', GREATEST(p_initial_balance, 0))
  RETURNING id INTO v_user_id;
  
  RETURN v_user_id;
END;
$$;

-- 6.12 CREATE PROFILE ACCOUNT (Admin User Management)
CREATE OR REPLACE FUNCTION public.create_profile_account(
  p_actor_id UUID,
  p_username TEXT,
  p_password_hash TEXT,
  p_role public.user_role DEFAULT 'client',
  p_initial_balance NUMERIC DEFAULT 0,
  p_full_name TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor_role public.user_role;
  v_new_id UUID;
  v_username TEXT;
BEGIN
  -- Resolve and authorize the actor
  SELECT role INTO v_actor_role FROM public.profiles WHERE id = p_actor_id AND is_active = TRUE;
  IF v_actor_role IS NULL OR v_actor_role NOT IN ('super_admin', 'admin', 'agent') THEN
    RAISE EXCEPTION 'Unauthorized: only staff can create accounts';
  END IF;

  -- Enforce role hierarchy
  IF NOT public.can_manage_role(v_actor_role, p_role) THEN
    RAISE EXCEPTION 'Hierarchy violation: % cannot create % accounts', v_actor_role, p_role;
  END IF;

  v_username := public.normalize_username(p_username);
  IF v_username IS NULL OR LENGTH(v_username) < 3 THEN
    RAISE EXCEPTION 'Invalid username';
  END IF;

  -- Check uniqueness
  IF EXISTS (SELECT 1 FROM public.profiles WHERE username = v_username) THEN
    RAISE EXCEPTION 'Username already taken';
  END IF;

  v_new_id := gen_random_uuid();

  INSERT INTO public.profiles (id, username, password_hash, full_name, phone, role, balance, is_active)
  VALUES (v_new_id, v_username, p_password_hash, COALESCE(p_full_name, ''), COALESCE(p_phone, ''), p_role, GREATEST(p_initial_balance, 0), TRUE);

  -- If initial balance > 0, deduct from actor and log transaction
  IF p_initial_balance > 0 THEN
    PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);
    IF (SELECT balance FROM public.profiles WHERE id = p_actor_id) < p_initial_balance THEN
      RAISE EXCEPTION 'Insufficient balance to fund new account';
    END IF;
    UPDATE public.profiles SET balance = balance - p_initial_balance WHERE id = p_actor_id;

    INSERT INTO public.transactions (user_id, sender_id, amount, type, status, description)
    VALUES (v_new_id, p_actor_id, p_initial_balance, 'deposit', 'completed', 'Initial balance from ' || v_actor_role::TEXT);
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'user_id', v_new_id,
    'username', v_username,
    'role', p_role,
    'balance', GREATEST(p_initial_balance, 0)
  );
END;
$$;

-- 6.13 SET USER ROLE (Admin Role Management)
CREATE OR REPLACE FUNCTION public.set_user_role(
  p_actor_id UUID,
  p_target_user_id UUID,
  p_role public.user_role
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor_role  public.user_role;
  v_target_role public.user_role;
BEGIN
  SELECT role INTO v_actor_role FROM public.profiles WHERE id = p_actor_id AND is_active = TRUE;
  IF v_actor_role IS NULL THEN RAISE EXCEPTION 'Actor not found or inactive'; END IF;

  SELECT role INTO v_target_role FROM public.profiles WHERE id = p_target_user_id AND is_active = TRUE;
  IF v_target_role IS NULL THEN RAISE EXCEPTION 'Target user not found or inactive'; END IF;

  -- Must be able to manage both the current role and the new role
  IF NOT public.can_manage_role(v_actor_role, v_target_role) THEN
    RAISE EXCEPTION 'Hierarchy violation: % cannot manage %', v_actor_role, v_target_role;
  END IF;
  IF NOT public.can_manage_role(v_actor_role, p_role) THEN
    RAISE EXCEPTION 'Hierarchy violation: % cannot assign role %', v_actor_role, p_role;
  END IF;

  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);
  UPDATE public.profiles SET role = p_role WHERE id = p_target_user_id;

  RETURN jsonb_build_object('success', TRUE, 'user_id', p_target_user_id, 'new_role', p_role);
END;
$$;

-- 6.14 SET USER PASSWORD HASH (Admin Password Reset)
CREATE OR REPLACE FUNCTION public.set_user_password_hash(
  p_actor_id UUID,
  p_target_user_id UUID,
  p_password_hash TEXT
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor_role  public.user_role;
  v_target_role public.user_role;
BEGIN
  SELECT role INTO v_actor_role FROM public.profiles WHERE id = p_actor_id AND is_active = TRUE;
  IF v_actor_role IS NULL THEN RAISE EXCEPTION 'Actor not found or inactive'; END IF;

  SELECT role INTO v_target_role FROM public.profiles WHERE id = p_target_user_id AND is_active = TRUE;
  IF v_target_role IS NULL THEN RAISE EXCEPTION 'Target user not found or inactive'; END IF;

  IF NOT public.can_manage_role(v_actor_role, v_target_role) THEN
    RAISE EXCEPTION 'Hierarchy violation: % cannot manage %', v_actor_role, v_target_role;
  END IF;

  PERFORM set_config('app.allow_profile_protected_update', 'on', TRUE);
  UPDATE public.profiles SET password_hash = p_password_hash WHERE id = p_target_user_id;

  RETURN jsonb_build_object('success', TRUE, 'user_id', p_target_user_id, 'password_reset', TRUE);
END;
$$;

-- --------------------------------------------------------------------------
-- Phase 7: RLS Policies (Final Enforcement)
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
ALTER TABLE public.user_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.odds_history ENABLE ROW LEVEL SECURITY;

-- 7.1 Profiles
CREATE POLICY profiles_read_all ON public.profiles FOR SELECT USING (TRUE);
CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY profiles_staff_manage ON public.profiles FOR ALL USING (public.get_my_role() IN ('super_admin', 'admin', 'agent'));

-- 7.2 Bets & Transactions
CREATE POLICY bets_own ON public.bets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY bets_staff ON public.bets FOR SELECT USING (public.get_my_role() IN ('super_admin', 'admin', 'agent'));
CREATE POLICY transactions_own ON public.transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY transactions_staff ON public.transactions FOR SELECT USING (public.get_my_role() IN ('super_admin', 'admin', 'agent'));

-- 7.3 Bet Codes
CREATE POLICY bet_codes_read ON public.bet_codes FOR SELECT USING (TRUE);
CREATE POLICY bet_codes_insert ON public.bet_codes FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- 7.4 Public Read Data
CREATE POLICY leagues_read ON public.leagues FOR SELECT USING (TRUE);
CREATE POLICY fixtures_read ON public.fixtures FOR SELECT USING (TRUE);
CREATE POLICY casino_read ON public.casino_games FOR SELECT USING (TRUE);
CREATE POLICY odds_history_read ON public.odds_history FOR SELECT USING (TRUE);

-- 7.5 Staff Write Access
CREATE POLICY staff_write_fixtures ON public.fixtures FOR ALL USING (public.get_my_role() IN ('super_admin', 'admin') OR auth.role() = 'service_role');
CREATE POLICY staff_write_leagues ON public.leagues FOR ALL USING (public.get_my_role() IN ('super_admin', 'admin') OR auth.role() = 'service_role');
CREATE POLICY staff_write_config ON public.system_config FOR ALL USING (public.get_my_role() IN ('super_admin', 'admin') OR auth.role() = 'service_role');

-- --------------------------------------------------------------------------
-- Phase 8: Indexes & Realtime
-- --------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_idx ON public.profiles (LOWER(username));
CREATE INDEX IF NOT EXISTS idx_fixtures_status_start ON public.fixtures(status, starting_at);
CREATE INDEX IF NOT EXISTS idx_bets_user_status ON public.bets(user_id, status);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON public.transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bet_codes_code ON public.bet_codes(code);

-- Enable Realtime
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.fixtures;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bets;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- --------------------------------------------------------------------------
-- Phase 9: Seed Data
-- --------------------------------------------------------------------------
INSERT INTO public.system_config (key, value, description) VALUES
  ('min_stake', '1.00', 'Minimum stake amount in TND'),
  ('max_match_exposure', '1000000', 'Maximum liability per fixture in TND'),
  ('maintenance_mode', 'false', 'Enable/disable platform access')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

INSERT INTO public.vip_tiers (name, min_turnover, rebate_percentage) VALUES
  ('Bronze', 0, 0),
  ('Silver', 1000, 1.5),
  ('Gold', 5000, 3.0),
  ('Platinum', 20000, 5.0)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.casino_games (provider, category, title, image_url, demo_url, priority) VALUES
  ('Spribe', 'crash', 'Aviator', 'https://spribe.co/static/images/games/aviator.jpg', 'https://spribe.co/games/aviator', 100),
  ('Pragmatic Play', 'slots', 'Gates of Olympus', 'https://www.pragmaticplay.com/wp-content/uploads/2021/01/vs20olympgate_en.png', '', 90)
ON CONFLICT DO NOTHING;

-- --------------------------------------------------------------------------
-- Phase 10: Grants
-- --------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;

-- --------------------------------------------------------------------------
-- Phase 11: Final Bootstrap
-- --------------------------------------------------------------------------
-- Remove any existing super admins to ensure b13tn is the primary
DELETE FROM public.profiles WHERE role = 'super_admin';

-- Insert the new Super Admin: b13tn
-- Passphrase: 123456789987654321
INSERT INTO public.profiles (id, username, password_hash, full_name, role, balance, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000001', 
  'b13tn', 
  '$2b$10$kyWVFVS5W.Ds7YRSgi//KuKpDWcuCZECOKTx12PUoObZ5N1JYudc6', 
  'Supreme Admin', 
  'super_admin', 
  10000000000.00, -- 10 Billion TND
  TRUE
)
ON CONFLICT (username) DO UPDATE SET 
  balance = EXCLUDED.balance,
  password_hash = EXCLUDED.password_hash,
  role = 'super_admin',
  is_active = TRUE;

COMMIT;
