import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { compare } from "npm:bcryptjs";
import { corsHeaders } from "../_shared/cors.ts";
import { generateToken } from "../_shared/jwt.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }


  try {
    const { identifier, password } = await req.json();
    if (!identifier || !password) {
      return new Response(
        JSON.stringify({ error: "Username and password required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const username = String(identifier).trim().toLowerCase();

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: profile, error: fetchErr } = await supabase
      .from("profiles")
      .select("id, username, password_hash, balance, role, is_active")
      .eq("username", username)
      .maybeSingle();

    if (fetchErr) {
      console.error("User lookup error:", fetchErr);
      return new Response(
        JSON.stringify({ error: "Database error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!profile || !profile.password_hash || !profile.is_active) {
      return new Response(
        JSON.stringify({ error: "Invalid username or password" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const passwordValid = await compare(password, profile.password_hash);
    if (!passwordValid) {
      return new Response(
        JSON.stringify({ error: "Invalid username or password" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = await generateToken(profile.id, profile.username);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Login successful",
        token,
        user: {
          id: profile.id,
          username: profile.username,
          balance: profile.balance,
          role: profile.role,
        },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("Login error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Login failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
