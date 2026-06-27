/**
 * settle-bets Edge Function
 *
 * Automated bet settlement worker. Intended to be called:
 * 1. By a server cron job (POST with no body → auto-detects recently finished fixtures)
 * 2. By admin manually (POST with { fixture_id, home_score, away_score })
 *
 * Auth: Requires service_role or admin JWT token.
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

    // Verify caller is admin or super_admin
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userData.userId)
      .single();

    if (!profile || !["super_admin", "admin"].includes(profile.role)) {
      return json({ error: "Only admins can settle bets" }, 403);
    }

    const body = req.method === "GET" ? {} : await req.json().catch(() => ({}));

    // Mode A: Manual settlement for a specific fixture with known score
    if (body.fixture_id && body.home_score !== undefined && body.away_score !== undefined) {
      const { data, error } = await supabase.rpc("settle_bets_auto", {
        p_fixture_id: body.fixture_id,
        p_home_score: body.home_score,
        p_away_score: body.away_score,
      });
      if (error) throw error;
      return json({ success: true, result: data });
    }

    // Mode B: Auto-detect finished fixtures with pending bets and real scores
    // Find fixtures that finished recently (within last 6 hours) with real scores
    const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
    const { data: finishedFixtures, error: fetchErr } = await supabase
      .from("fixtures")
      .select("id, score_h, score_a, home_team, away_team")
      .eq("status", "finished")
      .gte("updated_at", sixHoursAgo);

    if (fetchErr) throw fetchErr;

    if (!finishedFixtures || finishedFixtures.length === 0) {
      return json({ success: true, message: "No recently finished fixtures to settle", settled: [] });
    }

    const results: any[] = [];
    for (const fixture of finishedFixtures) {
      // Check if there are pending bets for this fixture
      const { count } = await supabase
        .from("bets")
        .select("id", { count: "exact", head: true })
        .eq("fixture_id", fixture.id)
        .eq("status", "pending");

      if (!count || count === 0) continue;

      try {
        const { data: settlResult, error: settlErr } = await supabase.rpc("settle_bets_auto", {
          p_fixture_id: fixture.id,
          p_home_score: fixture.score_h || 0,
          p_away_score: fixture.score_a || 0,
        });

        if (settlErr) {
          console.error(`Settlement error for fixture ${fixture.id}:`, settlErr.message);
          results.push({ fixture_id: fixture.id, error: settlErr.message });
        } else {
          results.push({ fixture_id: fixture.id, ...settlResult });
        }
      } catch (e: any) {
        results.push({ fixture_id: fixture.id, error: e.message });
      }
    }

    return json({
      success: true,
      fixtures_processed: results.length,
      results,
    });

  } catch (err: any) {
    console.error("settle-bets error:", err);
    return json({ error: err.message || "Settlement failed" }, 500);
  }
});
