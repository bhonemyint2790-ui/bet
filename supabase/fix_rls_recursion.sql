-- =====================================================
-- FIX RLS INFINITE RECURSION & SIGNUP ERRORS
-- Run this in Supabase SQL Editor
-- =====================================================

-- 1. Create a SECURITY DEFINER function to get the current user's role without triggering RLS
DROP FUNCTION IF EXISTS public.get_my_role() CASCADE;
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS public.user_role
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- 2. Drop existing profiles policies that cause recursion
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Super admin can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Super admin can update any profile" ON public.profiles;
DROP POLICY IF EXISTS "Allow insert on signup" ON public.profiles;
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users update own, Super Admins update any" ON public.profiles;

-- 3. Create new recursion-free policies for profiles
CREATE POLICY "Profiles are viewable by everyone"
ON public.profiles FOR SELECT
USING (true);

CREATE POLICY "Users update own, Super Admins update any"
ON public.profiles FOR UPDATE
USING (
  auth.uid() = id 
  OR public.get_my_role() = 'super_admin'
);

CREATE POLICY "Allow insert on signup"
ON public.profiles FOR INSERT
WITH CHECK (auth.uid() = id);

-- 4. Fix protect_profile_fields trigger function to use get_my_role()
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF (auth.uid() = NEW.id) THEN
    -- Prevent normal users from changing their own role or balance
    IF public.get_my_role() != 'super_admin' THEN
      NEW.balance = OLD.balance;
      NEW.role = OLD.role;
    END IF;
  END IF;
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Fix other tables that might have infinite recursion (transactions, bets)
DROP POLICY IF EXISTS "Super admin can view all transactions" ON public.transactions;
CREATE POLICY "Super admin can view all transactions"
ON public.transactions FOR SELECT
USING (public.get_my_role() = 'super_admin');

DROP POLICY IF EXISTS "Super admin can view all bets" ON public.bets;
CREATE POLICY "Super admin can view all bets"
ON public.bets FOR SELECT
USING (public.get_my_role() = 'super_admin');

-- 6. FIX THE SIGNUP TRIGGER (to resolve the 500 error on /auth/v1/signup)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username, full_name, avatar_url, role, balance)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'username',
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url',
    'client',
    0
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
