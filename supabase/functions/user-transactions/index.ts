/**
 * user-transactions Edge Function
 *
 * Returns full transaction history for a user with pagination.
 * Users can only see their own; admins can see any user's.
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

    if (!profile) return json({ error: "Profile not found" }, 404);

    const body = req.method === "GET" ? {} : await req.json().catch(() => ({}));
    const requestedUserId: string = body.user_id || userData.userId;
    const limit = Math.min(Number(body.limit) || 50, 200);
    const offset = Number(body.offset) || 0;

    // Permission: user sees only their own; staff can see anyone
    if (requestedUserId !== userData.userId &&
        !["super_admin", "admin", "agent"].includes(profile.role)) {
      return json({ error: "Unauthorized: cannot view another user's transactions" }, 403);
    }

    const { data: transactions, error, count } = await supabase
      .from("transactions")
      .select(`
        id,
        amount,
        type,
        status,
        description,
        created_at,
        bet_id,
        sender:sender_id (username)
      `, { count: "exact" })
      .eq("user_id", requestedUserId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw error;

    return json({
      success: true,
      transactions: transactions || [],
      total: count || 0,
      limit,
      offset,
    });

  } catch (err: any) {
    console.error("user-transactions error:", err);
    return json({ error: err.message || "Failed to fetch transactions" }, 500);
  }
});
