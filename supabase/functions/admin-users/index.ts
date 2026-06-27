import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { hash } from "npm:bcryptjs";
import { corsHeaders } from "../_shared/cors.ts";
import { extractToken, verifyToken, unauthorized } from "../_shared/jwt.ts";

const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/;

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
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

    const body = req.method === "GET" ? {} : await req.json().catch(() => ({}));
    const action = String(body.action || "list");
    const actorId = userData.userId;

    if (action === "list") {
      const { data, error } = await supabase.rpc("admin_list_users", {
        p_actor_id: actorId,
        p_search: body.search || "",
        p_limit: body.limit || 50,
        p_offset: body.offset || 0,
      });
      if (error) throw error;
      return json({ success: true, users: data || [] });
    }

    if (action === "stats") {
      const { data, error } = await supabase.rpc("admin_dashboard_stats", {
        p_actor_id: actorId,
      });
      if (error) throw error;
      return json({ success: true, stats: data || { newUsers: 0, volume: 0 } });
    }

    if (action === "transactions") {
      const { data, error } = await supabase.rpc("admin_recent_transactions", {
        p_actor_id: actorId,
        p_limit: body.limit || 50,
      });
      if (error) throw error;
      return json({ success: true, transactions: data || [] });
    }

    if (action === "update_role") {
      const { targetUserId, role } = body;
      if (!targetUserId || !role) return json({ error: "targetUserId and role are required" }, 400);

      const { data, error } = await supabase.rpc("set_user_role", {
        p_actor_id: actorId,
        p_target_user_id: targetUserId,
        p_role: role,
      });
      if (error) throw error;
      return json({ success: true, result: data });
    }

    if (action === "create_user") {
      const username = String(body.username || "").trim().toLowerCase();
      const password = String(body.password || "");
      const role = body.role || "client";
      const initialBalance = Number(body.initialBalance || 0);

      if (!USERNAME_PATTERN.test(username)) {
        return json({ error: "Username must be 3-32 chars: lowercase letters, numbers, underscores" }, 400);
      }
      if (password.length < 6) {
        return json({ error: "Password must be at least 6 characters" }, 400);
      }
      if (initialBalance < 0) {
        return json({ error: "Initial balance cannot be negative" }, 400);
      }

      const passwordHash = await hash(password, 10);
      const { data, error } = await supabase.rpc("create_profile_account", {
        p_actor_id: actorId,
        p_username: username,
        p_password_hash: passwordHash,
        p_role: role,
        p_initial_balance: initialBalance,
        p_full_name: body.fullName || null,
        p_phone: body.phone || null,
      });
      if (error) throw error;
      return json({ success: true, user: data });
    }

    if (action === "reset_password") {
      const { targetUserId } = body;
      const password = String(body.password || "");
      if (!targetUserId || password.length < 6) {
        return json({ error: "targetUserId and a 6+ character password are required" }, 400);
      }

      const passwordHash = await hash(password, 10);
      const { data, error } = await supabase.rpc("set_user_password_hash", {
        p_actor_id: actorId,
        p_target_user_id: targetUserId,
        p_password_hash: passwordHash,
      });
      if (error) throw error;
      return json({ success: true, result: data });
    }

    return json({ error: `Unknown admin action: ${action}` }, 400);
  } catch (err: any) {
    console.error("admin-users error:", err);
    return json({ error: err.message || "Admin request failed" }, 400);
  }
});
