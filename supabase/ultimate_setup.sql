-- ==========================================
-- GAGNANT365 ULTIMATE BACKEND SETUP (v2)
-- ==========================================

-- 1. CLEANUP (Optional - use with caution)
-- DROP TABLE IF EXISTS public.transactions CASCADE;
-- DROP TABLE IF EXISTS public.bets CASCADE;
-- DROP TABLE IF EXISTS public.fixtures CASCADE;
-- DROP TABLE IF EXISTS public.leagues CASCADE;
-- DROP TABLE IF EXISTS public.profiles CASCADE;

-- 2. EXTENSIONS & TYPES
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('super_admin', 'admin', 'agent', 'client');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE bet_status AS ENUM ('pending', 'won', 'lost', 'void');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. TABLES

-- Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE,
  full_name TEXT,
  avatar_url TEXT,
  balance DECIMAL(20,2) DEFAULT 0.00,
  role user_role DEFAULT 'client',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Leagues Table
CREATE TABLE IF NOT EXISTS public.leagues (
  id BIGINT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT,
  logo TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Fixtures Table (Live matches & odds)
CREATE TABLE IF NOT EXISTS public.fixtures (
  id BIGINT PRIMARY KEY,
  league_id BIGINT,
  league_name TEXT,
  league_flag TEXT,
  sport TEXT NOT NULL DEFAULT 'football',
  home_team TEXT NOT NULL,
  away_team TEXT NOT NULL,
  home_logo TEXT,
  away_logo TEXT,
  starting_at TIMESTAMPTZ NOT NULL,
  status TEXT DEFAULT 'scheduled',
  score_h INT DEFAULT 0,
  score_a INT DEFAULT 0,
  minute INT,
  odds_1 DECIMAL(10,2),
  odds_x DECIMAL(10,2),
  odds_2 DECIMAL(10,2),
  odds_over DECIMAL(10,2),
  odds_under DECIMAL(10,2),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bets Table
CREATE TABLE IF NOT EXISTS public.bets (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) NOT NULL,
  fixture_id BIGINT REFERENCES public.fixtures(id),
  match_name TEXT NOT NULL,
  bet_type TEXT NOT NULL,
  market TEXT NOT NULL,
  selection TEXT NOT NULL,
  odds DECIMAL(10,2) NOT NULL,
  stake DECIMAL(20,2) NOT NULL,
  potential_win DECIMAL(20,2) NOT NULL,
  status bet_status DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  settled_at TIMESTAMPTZ
);

-- Transactions Table (Auditing)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES public.profiles(id) NOT NULL,
  sender_id UUID REFERENCES public.profiles(id),
  amount DECIMAL(20,2) NOT NULL,
  type TEXT NOT NULL, -- 'deposit', 'withdrawal', 'bet', 'win', 'transfer'
  description TEXT,
  bet_id UUID REFERENCES public.bets(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. ROW LEVEL SECURITY (RLS) - NON-RECURSIVE

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- DROP EXISTING POLICIES TO PREVENT "ALREADY EXISTS" ERRORS
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Leagues are viewable by everyone" ON public.leagues;
DROP POLICY IF EXISTS "Fixtures are viewable by everyone" ON public.fixtures;
DROP POLICY IF EXISTS "Users can view their own bets" ON public.bets;
DROP POLICY IF EXISTS "Super admin can view all bets" ON public.bets;
DROP POLICY IF EXISTS "Users can view their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Super admin can view all transactions" ON public.transactions;

-- Profiles Policies
CREATE POLICY "Public profiles are viewable by everyone" 
ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can update own profile" 
ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Leagues & Fixtures (Publicly readable)
CREATE POLICY "Leagues are viewable by everyone" ON public.leagues FOR SELECT USING (true);
CREATE POLICY "Fixtures are viewable by everyone" ON public.fixtures FOR SELECT USING (true);

-- Bets Policies (Fixed Recursion)
CREATE POLICY "Users can view their own bets" 
ON public.bets FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Super admin can view all bets" 
ON public.bets FOR SELECT 
USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'super_admin');

-- Transactions Policies (Fixed Recursion)
CREATE POLICY "Users can view their own transactions" 
ON public.transactions FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Super admin can view all transactions" 
ON public.transactions FOR SELECT 
USING ((auth.jwt() -> 'user_metadata' ->> 'role') = 'super_admin');


-- 5. RPC FUNCTIONS (Bypassing RLS with SECURITY DEFINER)

-- Place Bet Function
CREATE OR REPLACE FUNCTION public.place_bet(
  p_match_name TEXT,
  p_bet_type TEXT,
  p_market TEXT,
  p_selection TEXT,
  p_odds DECIMAL,
  p_stake DECIMAL,
  p_fixture_id BIGINT DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
  v_balance DECIMAL;
  v_bet_id UUID;
  v_potential_win DECIMAL;
BEGIN
  IF p_stake <= 0 THEN
    RAISE EXCEPTION 'Stake must be greater than 0';
  END IF;

  -- Lock profile row to prevent race conditions
  SELECT balance INTO v_balance
  FROM public.profiles
  WHERE id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found. Please log in again.';
  END IF;

  IF v_balance < p_stake THEN
    RAISE EXCEPTION 'Insufficient balance. Available: %, Required: %', round(v_balance, 2), round(p_stake, 2);
  END IF;

  v_potential_win := round(p_stake * p_odds, 2);

  -- Deduct balance
  UPDATE public.profiles
  SET balance = balance - p_stake
  WHERE id = auth.uid();

  -- Record the bet
  INSERT INTO public.bets (user_id, fixture_id, match_name, bet_type, market, selection, odds, stake, potential_win)
  VALUES (auth.uid(), p_fixture_id, p_match_name, p_bet_type, p_market, p_selection, p_odds, p_stake, v_potential_win)
  RETURNING id INTO v_bet_id;

  -- Record transaction
  INSERT INTO public.transactions (user_id, amount, type, description, bet_id)
  VALUES (auth.uid(), -p_stake, 'bet', 'Bet placed on ' || p_match_name, v_bet_id);

  RETURN json_build_object(
    'success', true,
    'bet_id', v_bet_id,
    'new_balance', (v_balance - p_stake)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Transfer Balance Function (Admin to Client, etc.)
CREATE OR REPLACE FUNCTION public.transfer_balance(
  p_receiver_id UUID,
  p_amount DECIMAL,
  p_description TEXT DEFAULT 'Funds transfer'
) RETURNS JSON AS $$
DECLARE
  v_sender_id UUID := auth.uid();
  v_sender_role user_role;
  v_sender_balance DECIMAL;
  v_receiver_role user_role;
BEGIN
  -- 1. Check if sender is same as receiver
  IF v_sender_id = p_receiver_id THEN
    RAISE EXCEPTION 'Cannot send money to yourself';
  END IF;

  -- 2. Validate amount
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Transfer amount must be positive';
  END IF;

  -- 3. Get sender info
  SELECT role, balance INTO v_sender_role, v_sender_balance 
  FROM public.profiles WHERE id = v_sender_id FOR UPDATE;
  
  IF NOT FOUND THEN RAISE EXCEPTION 'Sender profile not found'; END IF;

  -- 4. Get receiver info
  SELECT role INTO v_receiver_role 
  FROM public.profiles WHERE id = p_receiver_id FOR UPDATE;
  
  IF NOT FOUND THEN RAISE EXCEPTION 'Receiver profile not found'; END IF;

  -- 5. Validate Role Hierarchy
  -- Hierarchy: super_admin (0) > admin (1) > agent (2) > client (3)
  -- Super admin can send to anyone.
  -- Admin can send to agent, client.
  -- Agent can send to client.
  
  IF v_sender_role = 'client' THEN
    RAISE EXCEPTION 'Clients cannot transfer funds';
  END IF;

  IF v_sender_role = 'admin' AND v_receiver_role IN ('super_admin', 'admin') THEN
    RAISE EXCEPTION 'Admins can only send to agents or clients';
  END IF;

  IF v_sender_role = 'agent' AND v_receiver_role != 'client' THEN
    RAISE EXCEPTION 'Agents can only send to clients';
  END IF;

  -- 6. Check Balance
  IF v_sender_balance < p_amount THEN
    RAISE EXCEPTION 'Insufficient balance for transfer. Balance: %, Required: %', v_sender_balance, p_amount;
  END IF;

  -- 7. Perform Transfer
  -- Debit sender
  UPDATE public.profiles SET balance = balance - p_amount WHERE id = v_sender_id;
  -- Credit receiver
  UPDATE public.profiles SET balance = balance + p_amount WHERE id = p_receiver_id;

  -- 8. Record Transactions (Double Entry for Auditing)
  -- Sender Transaction
  INSERT INTO public.transactions (user_id, sender_id, amount, type, description)
  VALUES (v_sender_id, v_sender_id, -p_amount, 'transfer', 'Sent to user: ' || p_receiver_id || ' - ' || p_description);
  
  -- Receiver Transaction
  INSERT INTO public.transactions (user_id, sender_id, amount, type, description)
  VALUES (p_receiver_id, v_sender_id, p_amount, 'deposit', 'Received from user: ' || v_sender_id || ' - ' || p_description);

  RETURN json_build_object(
    'success', true,
    'sender_new_balance', (v_sender_balance - p_amount)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Settle Bet Function
CREATE OR REPLACE FUNCTION public.settle_bet(
  p_bet_id UUID,
  p_result TEXT -- 'won', 'lost', 'void'
) RETURNS JSON AS $$
DECLARE
  v_bet public.bets%ROWTYPE;
BEGIN
  -- Validate admin role from JWT to avoid recursion
  IF (auth.jwt() -> 'user_metadata' ->> 'role') != 'super_admin' THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_bet FROM public.bets WHERE id = p_bet_id AND status = 'pending';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bet not found or already settled';
  END IF;

  UPDATE public.bets SET status = p_result::bet_status, settled_at = NOW() WHERE id = p_bet_id;

  IF p_result = 'won' THEN
    UPDATE public.profiles SET balance = balance + v_bet.potential_win WHERE id = v_bet.user_id;
    INSERT INTO public.transactions (user_id, amount, type, description, bet_id)
    VALUES (v_bet.user_id, v_bet.potential_win, 'win', 'Won bet: ' || v_bet.match_name, p_bet_id);
  ELSIF p_result = 'void' THEN
    UPDATE public.profiles SET balance = balance + v_bet.stake WHERE id = v_bet.user_id;
    INSERT INTO public.transactions (user_id, amount, type, description, bet_id)
    VALUES (v_bet.user_id, v_bet.stake, 'void', 'Voided bet: ' || v_bet.match_name, p_bet_id);
  END IF;

  RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- 6. AUTH TRIGGERS (Auto-profile creation)

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, username, full_name, avatar_url, role, balance)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'username',
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url',
    COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'client'),
    COALESCE((NEW.raw_user_meta_data->>'balance')::DECIMAL, 0)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: on_auth_user_created
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==========================================
-- 7. INITIAL SEED (Your Super Admin Account)
-- ==========================================
DO $$
DECLARE
    v_user_id UUID;
BEGIN
    -- Find your account by email
    SELECT id INTO v_user_id FROM auth.users WHERE email = 'admin@gagnant365.com' LIMIT 1;
    
    IF v_user_id IS NOT NULL THEN
        -- Create or Update your profile
        INSERT INTO public.profiles (id, username, role, balance)
        VALUES (v_user_id, 'SuperAdmin', 'super_admin', 50000000)
        ON CONFLICT (id) DO UPDATE SET
            role = 'super_admin',
            balance = 50000000,
            username = 'SuperAdmin';
            
        -- Ensure auth metadata matches
        UPDATE auth.users 
        SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || 
            '{"role": "super_admin", "balance": 50000000, "username": "SuperAdmin"}'::jsonb
        WHERE id = v_user_id;
    END IF;
END $$;

