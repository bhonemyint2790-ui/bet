
-- ==========================================================
-- ADVANCED PLATFORM EXTENSION: BETTING ENGINE v2.0
-- ==========================================================

-- 1. USER RISK MANAGEMENT & LIMITS
CREATE TABLE IF NOT EXISTS public.user_limits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) UNIQUE,
    role_limit TEXT, -- 'client', 'agent', 'admin'
    max_stake DECIMAL(20,2) DEFAULT 1000.00,
    max_daily_win DECIMAL(20,2) DEFAULT 10000.00,
    is_blocked BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. ODDS HISTORY & MOVEMENT TRACKING
CREATE TABLE IF NOT EXISTS public.odds_history (
    id BIGSERIAL PRIMARY KEY,
    fixture_id BIGINT REFERENCES public.fixtures(id),
    odds_1 DECIMAL(10,2),
    odds_x DECIMAL(10,2),
    odds_2 DECIMAL(10,2),
    recorded_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. VIP TIERS & REBATES
CREATE TABLE IF NOT EXISTS public.vip_tiers (
    id SERIAL PRIMARY KEY,
    name TEXT UNIQUE, -- 'Silver', 'Gold', 'Platinum'
    min_turnover DECIMAL(20,2),
    rebate_percentage DECIMAL(5,2),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS vip_tier_id INT REFERENCES public.vip_tiers(id);

-- 4. AGENT COMMISSIONS TRACKING
CREATE TABLE IF NOT EXISTS public.agent_commissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agent_id UUID REFERENCES public.profiles(id),
    client_id UUID REFERENCES public.profiles(id),
    turnover DECIMAL(20,2),
    commission_earned DECIMAL(20,2),
    period_start DATE,
    period_end DATE,
    is_paid BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. ADVANCED AUDIT LOG (JSONB)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id),
    action TEXT,
    details JSONB,
    ip_address TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TRIGGER: Automatically track odds movement
CREATE OR REPLACE FUNCTION public.track_odds_movement()
RETURNS TRIGGER AS $$
BEGIN
    IF (OLD.odds_1 != NEW.odds_1 OR OLD.odds_x != NEW.odds_x OR OLD.odds_2 != NEW.odds_2) THEN
        INSERT INTO public.odds_history (fixture_id, odds_1, odds_x, odds_2)
        VALUES (NEW.id, NEW.odds_1, NEW.odds_x, NEW.odds_2);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER odds_movement_trigger
AFTER UPDATE ON public.fixtures
FOR EACH ROW
EXECUTE FUNCTION public.track_odds_movement();

-- 7. TRIGGER: Audit transfer operations
CREATE OR REPLACE FUNCTION public.audit_transfers()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.audit_logs (user_id, action, details)
    VALUES (NEW.sender_id, 'BALANCE_TRANSFER', jsonb_build_object(
        'recipient_id', NEW.user_id,
        'amount', NEW.amount,
        'description', NEW.description
    ));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER transfer_audit_trigger
AFTER INSERT ON public.transactions
FOR EACH ROW
WHEN (NEW.type = 'transfer')
EXECUTE FUNCTION public.audit_transfers();

-- RLS for new tables
ALTER TABLE public.user_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.odds_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vip_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_commissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage user limits" ON public.user_limits FOR ALL USING (
    (auth.jwt() -> 'user_metadata' ->> 'role') IN ('admin', 'super_admin')
);

CREATE POLICY "Public view of odds history" ON public.odds_history FOR SELECT USING (true);
