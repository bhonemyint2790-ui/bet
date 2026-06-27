-- 1. Fix Infinite Recursion on profiles table
DROP POLICY IF EXISTS "Super admin can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Super admin can view all bets" ON public.bets;
DROP POLICY IF EXISTS "Super admin can view all transactions" ON public.transactions;

CREATE POLICY "Super admin can view all profiles"
ON public.profiles FOR SELECT
USING (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'super_admin'
);

CREATE POLICY "Super admin can view all bets"
ON public.bets FOR SELECT
USING (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'super_admin'
);

CREATE POLICY "Super admin can view all transactions"
ON public.transactions FOR SELECT
USING (
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'super_admin'
);

-- 2. Double check the admin balance
UPDATE public.profiles 
SET balance = 50000000, role = 'super_admin'
WHERE id = (SELECT id FROM auth.users WHERE email = 'admin@gagnant365.com');

-- 3. Update admin user metadata to ensure role is in JWT
UPDATE auth.users
SET raw_user_meta_data = raw_user_meta_data || '{"role": "super_admin", "full_name": "Super Admin"}'::jsonb
WHERE email = 'admin@gagnant365.com';

