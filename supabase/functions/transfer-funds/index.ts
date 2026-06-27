import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4"
import { extractToken, verifyToken, unauthorized } from "../_shared/jwt.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const token = extractToken(req.headers.get('Authorization'))
    if (!token) return unauthorized()

    const { valid, data: userData, error: authError } = await verifyToken(token)
    if (!valid) return unauthorized(authError)

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { targetUserId, amount, type } = await req.json()

    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('role')
      .eq('id', userData.userId)
      .single()

    if (!profile || !['super_admin', 'admin', 'agent'].includes(profile.role)) {
      throw new Error('Only superadmins, admins or agents can transfer funds')
    }

    // 2. Perform Transaction
    const { data, error: txError } = await supabaseClient.rpc('transfer_balance', {
      p_sender_id: userData.userId,
      p_receiver_id: targetUserId,
      p_amount: amount,
      p_type: type // 'deposit' or 'withdrawal'
    })

    if (txError) throw txError

    return new Response(
      JSON.stringify({ success: true, balance: data }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
    )
  }
})
