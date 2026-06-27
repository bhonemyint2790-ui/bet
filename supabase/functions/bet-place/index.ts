import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { extractToken, verifyToken, unauthorized } from "../_shared/jwt.ts";

function generateIdempotencyKey(selections: any[], stake: number, total_odds: number): string {
  const str = JSON.stringify({ selections, stake, total_odds });
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(16, '0');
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

    const userId = userData.userId;
    const { selections, stake, total_odds } = await req.json();
    const totalOdds = Number(total_odds);
    const stakeAmount = Number(stake);

    if (!Array.isArray(selections) || !selections.length || !stakeAmount || stakeAmount <= 0 || !totalOdds || totalOdds <= 1) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const betType = selections.length === 1 ? "single" : "accumulator";
    const idempotencyKey = generateIdempotencyKey(selections, stakeAmount, totalOdds);

    const { data, error } = await supabase.rpc("place_bet", {
      p_match_name: selections.map((s: any) => s.matchName).join(" + "),
      p_bet_type: betType,
      p_market: selections.map((s: any) => s.market).join(", "),
      p_selection: selections.map((s: any) => `${s.market}:${s.type}@${s.value}`).join(", "),
      p_odds: totalOdds,
      p_stake: stakeAmount,
      p_fixture_id: selections.length === 1 ? selections[0].matchId : null,
      p_idempotency_key: idempotencyKey,
      p_user_id: userId,
      p_selections: selections,
      p_total_odds: totalOdds,
    });

    if (error) {
      return new Response(
        JSON.stringify({ error: error.message || "Failed to place bet" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        code: data?.code,
        bet_id: data?.bet_id,
        potential_win: Number(data?.potential_win ?? stakeAmount * totalOdds),
        new_balance: data?.new_balance ?? null,
        idempotent: Boolean(data?.idempotent),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("Bet place error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Failed to place bet" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
