import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { extractToken, verifyToken, unauthorized } from "../_shared/jwt.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }


  try {
    const token = extractToken(req.headers.get("authorization"));
    if (!token) return unauthorized();

    const { valid, data, error } = await verifyToken(token);
    if (!valid) return unauthorized(error || "Invalid token");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: profile, error: fetchErr } = await supabase
      .from("profiles")
      .select("id, username, full_name, phone, avatar_url, balance, role, is_active")
      .eq("id", data.userId)
      .single();

    if (fetchErr || !profile || !profile.is_active) {
      return new Response(
        JSON.stringify({ error: "Profile not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, profile }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
