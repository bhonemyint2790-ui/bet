/**
 * agent-report Edge Function
 *
 * Returns agent weekly financial statistics:
 * - Agent balance
 * - Number of clients
 * - Deposits made in last 7 days
 * - Withdrawals made in last 7 days
 * - Total bet volume from their clients in last 7 days
 * - Total payouts from their clients' wins in last 7 days
 *
 * Access:
 * - super_admin: sees all agents
 * - admin: sees all agents they manage
 * - agent: sees their own stats only
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { extractToken, verifyToken, unauthorized } from "../_shared/jwt.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  function json(payload: unknown, status = 200) {
    return new Response(JSON.stringify(payload), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const token = extractToken(req.headers.get("authorization"));
    if (!token) return unauthorized();
    const { valid, data: userData, error: authErr } = await verifyToken(token);
    if (!valid) return unauthorized(authErr);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userData.userId)
      .single();

    if (!profile || !["super_admin", "admin", "agent"].includes(profile.role)) {
      return json({ error: "Insufficient permissions" }, 403);
    }

    const body = req.method === "GET" ? {} : await req.json().catch(() => ({}));
    const agentId: string | null = body.agent_id || null;

    // Agents can only view their own data
    const targetAgentId = profile.role === "agent"
      ? userData.userId
      : (agentId || null);

    let query = supabase
      .from("agent_weekly_stats")
      .select("*");

    if (targetAgentId) {
      query = query.eq("agent_id", targetAgentId);
    }

    const { data: stats, error } = await query;
    if (error) throw error;

    // Also fetch recent transactions between agents and their clients
    let transactions: any[] = [];
    if (targetAgentId) {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { data: txData } = await supabase
        .from("transactions")
        .select("id, amount, type, status, description, created_at, user_id, profiles!transactions_user_id_fkey(username)")
        .eq("sender_id", targetAgentId)
        .gte("created_at", sevenDaysAgo)
        .order("created_at", { ascending: false })
        .limit(100);

      transactions = txData || [];
    }

    return json({
      success: true,
      stats: stats || [],
      transactions,
      period: "7 days",
      generated_at: new Date().toISOString(),
    });

  } catch (err: any) {
    console.error("agent-report error:", err);
    return json({ error: err.message || "Failed to generate agent report" }, 500);
  }
});
