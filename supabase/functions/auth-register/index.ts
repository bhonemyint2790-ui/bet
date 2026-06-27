import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { hash } from "npm:bcryptjs";
import { corsHeaders } from "../_shared/cors.ts";
import { generateToken } from "../_shared/jwt.ts";

const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }


  try {
    const { username: rawUsername, password } = await req.json();
    const username = String(rawUsername || "").trim().toLowerCase();

    if (!USERNAME_PATTERN.test(username)) {
      return new Response(
        JSON.stringify({ error: "Username must be 3-32 chars: lowercase letters, numbers, underscores" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (!password || password.length < 6) {
      return new Response(
        JSON.stringify({ error: "Password must be at least 6 characters" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Check if username exists
    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (existing) {
      return new Response(
        JSON.stringify({ error: "Username already taken" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const passwordHash = await hash(password, 10);
    const userId = crypto.randomUUID();

    const { data: profile, error: insertErr } = await supabase
      .from("profiles")
      .insert({
        id: userId,
        username,
        password_hash: passwordHash,
        full_name: "",
        balance: 0.0,
        role: "client",
        is_active: true,
      })
      .select()
      .single();

    if (insertErr) {
      console.error("Profile insert error:", insertErr);
      return new Response(
        JSON.stringify({ error: "Registration failed: " + insertErr.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = await generateToken(userId, username);

    return new Response(
      JSON.stringify({
        success: true,
        message: "User registered successfully",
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
    console.error("Registration error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Registration failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
