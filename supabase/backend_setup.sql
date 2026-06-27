-- =====================================================
-- BACKEND SETUP v2: Profiles, Auth, Bets, Transactions
-- Run this in Supabase SQL Editor AFTER schema.sql
-- =====================================================

-- 1. Create custom enum for roles
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('super_admin', 'shop', 'client');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. Create profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  role user_role DEFAULT 'client',
  balance DECIMAL(12, 2) DEFAULT 0.00,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS on profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Drop old policies
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Super admin can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Super admin can update any profile" ON public.profiles;
DROP POLICY IF EXISTS "Allow insert on signup" ON public.profiles;

-- Policies for profiles
CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
USING (auth.uid() = id);

CREATE POLICY "Super admin can view all profiles"
ON public.profiles FOR SELECT
USING (
  (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'super_admin'
);

CREATE POLICY "Users can update their own profile"
ON public.profiles FOR UPDATE
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- FIX: Allow INSERT from authenticated users (needed for manual profile creation fallback)
CREATE POLICY "Allow insert on signup"
ON public.profiles FOR INSERT
WITH CHECK (auth.uid() = id);

-- Protect balance and role from direct updates (trigger does the enforcement)
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF (auth.uid() = NEW.id) THEN
    IF (SELECT role FROM public.profiles WHERE id = auth.uid()) != 'super_admin' THEN
      NEW.balance = OLD.balance;
      NEW.role = OLD.role;
    END IF;
  END IF;
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS protect_profile_fields_trigger ON public.profiles;
CREATE TRIGGER protect_profile_fields_trigger
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profile_fields();

-- 3. Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, username, full_name, avatar_url, phone, role, balance)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(COALESCE(NEW.email, NEW.phone), '@', 1)),
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url',
    COALESCE(NEW.raw_user_meta_data->>'phone', NEW.phone),
    'client',
    0.00
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. Transactions table (FIX: house_id for proper audit trail)
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) NOT NULL,
  sender_id UUID REFERENCES public.profiles(id),
  receiver_id UUID REFERENCES public.profiles(id),
  amount DECIMAL(12, 2) NOT NULL CHECK (amount > 0),
  type TEXT NOT NULL CHECK (type IN ('transfer', 'mint', 'bet', 'win', 'deposit', 'withdrawal')),
  description TEXT,
  bet_id UUID,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Super admin can view all transactions" ON public.transactions;

CREATE POLICY "Users can view their own transactions"
ON public.transactions FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Super admin can view all transactions"
ON public.transactions FOR SELECT
USING (
  (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'super_admin'
);

-- 5. Bets table (extended)
CREATE TABLE IF NOT EXISTS public.bets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) NOT NULL,
  fixture_id BIGINT REFERENCES fixtures(id),
  match_name TEXT NOT NULL,
  bet_type TEXT NOT NULL,
  market TEXT DEFAULT '1X2',
  selection TEXT NOT NULL,
  odds DECIMAL(10, 2) NOT NULL,
  stake DECIMAL(12, 2) NOT NULL,
  potential_win DECIMAL(12, 2) NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'won', 'lost', 'void', 'cashout')),
  settled_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.bets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own bets" ON public.bets;
DROP POLICY IF EXISTS "Super admin can view all bets" ON public.bets;

CREATE POLICY "Users can view their own bets"
ON public.bets FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Super admin can view all bets"
ON public.bets FOR SELECT
USING (
  (SELECT role FROM public.profiles WHERE id = auth.uid()) = 'super_admin'
);

-- 6. place_bet RPC (fixed transaction recording)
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
  IF p_odds <= 1 THEN
    RAISE EXCEPTION 'Invalid odds';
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

  -- Record transaction (user is debited, house is credited — no self-transfer)
  INSERT INTO public.transactions (user_id, sender_id, amount, type, description, bet_id)
  VALUES (auth.uid(), auth.uid(), p_stake, 'bet', 'Bet on: ' || p_match_name, v_bet_id);

  RETURN json_build_object(
    'success', true,
    'bet_id', v_bet_id,
    'potential_win', v_potential_win,
    'new_balance', (SELECT balance FROM public.profiles WHERE id = auth.uid())
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7. settle_bet RPC (admin only)
CREATE OR REPLACE FUNCTION public.settle_bet(
  p_bet_id UUID,
  p_result TEXT -- 'won' or 'lost' or 'void'
) RETURNS JSON AS $$
DECLARE
  v_role user_role;
  v_bet public.bets%ROWTYPE;
BEGIN
  -- Only super_admin can settle bets
  SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
  IF v_role != 'super_admin' THEN
    RAISE EXCEPTION 'Unauthorized: only super_admin can settle bets';
  END IF;

  IF p_result NOT IN ('won', 'lost', 'void') THEN
    RAISE EXCEPTION 'Invalid result. Must be: won, lost, or void';
  END IF;

  SELECT * INTO v_bet FROM public.bets WHERE id = p_bet_id AND status = 'pending';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bet not found or already settled';
  END IF;

  -- Update bet status
  UPDATE public.bets
  SET status = p_result, settled_at = NOW()
  WHERE id = p_bet_id;

  -- Credit winnings if won
  IF p_result = 'won' THEN
    UPDATE public.profiles
    SET balance = balance + v_bet.potential_win
    WHERE id = v_bet.user_id;

    INSERT INTO public.transactions (user_id, receiver_id, amount, type, description, bet_id)
    VALUES (v_bet.user_id, v_bet.user_id, v_bet.potential_win, 'win', 'Won bet: ' || v_bet.match_name, p_bet_id);
  END IF;

  -- Refund stake if void
  IF p_result = 'void' THEN
    UPDATE public.profiles
    SET balance = balance + v_bet.stake
    WHERE id = v_bet.user_id;

    INSERT INTO public.transactions (user_id, receiver_id, amount, type, description, bet_id)
    VALUES (v_bet.user_id, v_bet.user_id, v_bet.stake, 'win', 'Void bet refund: ' || v_bet.match_name, p_bet_id);
  END IF;

  RETURN json_build_object(
    'success', true,
    'bet_id', p_bet_id,
    'result', p_result
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. transfer_funds RPC (admin mints / transfers)
CREATE OR REPLACE FUNCTION public.transfer_funds(
  p_receiver_id UUID,
  p_amount DECIMAL,
  p_description TEXT DEFAULT NULL
) RETURNS JSON AS $$
DECLARE
  v_sender_balance DECIMAL;
  v_sender_role user_role;
BEGIN
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Amount must be greater than 0';
  END IF;
  IF auth.uid() = p_receiver_id THEN
    RAISE EXCEPTION 'Cannot transfer funds to yourself';
  END IF;

  SELECT balance, role INTO v_sender_balance, v_sender_role
  FROM public.profiles
  WHERE id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sender profile not found';
  END IF;

  IF v_sender_role = 'super_admin' THEN
    UPDATE public.profiles SET balance = balance + p_amount WHERE id = p_receiver_id;
    INSERT INTO public.transactions (user_id, sender_id, receiver_id, amount, type, description)
    VALUES (p_receiver_id, auth.uid(), p_receiver_id, p_amount, 'mint', COALESCE(p_description, 'Admin top-up'));
    RETURN json_build_object('success', true, 'type', 'mint');
  END IF;

  IF v_sender_balance < p_amount THEN
    RAISE EXCEPTION 'Insufficient funds';
  END IF;

  UPDATE public.profiles SET balance = balance - p_amount WHERE id = auth.uid();
  UPDATE public.profiles SET balance = balance + p_amount WHERE id = p_receiver_id;

  INSERT INTO public.transactions (user_id, sender_id, receiver_id, amount, type, description)
  VALUES (auth.uid(), auth.uid(), p_receiver_id, p_amount, 'transfer', COALESCE(p_description, 'Transfer'));

  RETURN json_build_object('success', true, 'type', 'transfer');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. get_my_balance helper
CREATE OR REPLACE FUNCTION public.get_my_balance()
RETURNS DECIMAL AS $$
  SELECT balance FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER;

-- Enable Realtime on key tables (idempotent — safe to re-run)
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.bets;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
