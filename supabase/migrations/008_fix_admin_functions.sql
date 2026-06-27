-- 1. admin_recent_transactions
CREATE OR REPLACE FUNCTION public.admin_recent_transactions(
  p_actor_id UUID,
  p_limit INTEGER DEFAULT 20
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_res JSONB;
BEGIN
  -- Verify actor is admin/agent/super_admin
  SELECT role INTO v_role FROM public.profiles WHERE id = p_actor_id;
  IF v_role NOT IN ('admin', 'super_admin', 'agent') THEN
    RAISE EXCEPTION 'Unauthorized: Requires management role';
  END IF;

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

-- 2. admin_dashboard_stats
CREATE OR REPLACE FUNCTION public.admin_dashboard_stats(p_actor_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_new_users BIGINT;
  v_volume NUMERIC;
BEGIN
  SELECT role INTO v_role FROM public.profiles WHERE id = p_actor_id;
  IF v_role NOT IN ('admin', 'super_admin', 'agent') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT COUNT(*) INTO v_new_users 
  FROM public.profiles 
  WHERE created_at > (now() - interval '24 hours');

  SELECT COALESCE(SUM(ABS(amount)), 0) INTO v_volume 
  FROM public.transactions 
  WHERE created_at > (now() - interval '24 hours');

  RETURN jsonb_build_object(
    'newUsers', v_new_users,
    'volume', v_volume
  );
END;
$$;

-- 3. admin_list_users
CREATE OR REPLACE FUNCTION public.admin_list_users(
  p_actor_id UUID,
  p_search TEXT DEFAULT '',
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_res JSONB;
BEGIN
  SELECT role INTO v_role FROM public.profiles WHERE id = p_actor_id;
  IF v_role NOT IN ('admin', 'super_admin', 'agent') THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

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
