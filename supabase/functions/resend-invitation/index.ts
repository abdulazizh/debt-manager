
// supabase/functions/resend-invitation/index.ts

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // 1. Get Supabase client with admin privileges
    // @ts-ignore
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    // @ts-ignore
    const service_role_key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    
    const supabaseAdmin = createClient(supabaseUrl, service_role_key, {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    });

    // 2. Authenticate user from Authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) throw new Error("Missing Authorization header.");
    
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(authHeader.replace('Bearer ', ''));
    if (userError || !user) throw new Error("Authentication failed.");

    // 3. Get debtId from request body
    const { debtId } = await req.json()
    if (!debtId) throw new Error("debtId is required.");

    // 4. Fetch the debt
    const { data: debt, error: fetchError } = await supabaseAdmin
        .from('debts')
        .select('*')
        .eq('id', debtId)
        .single();

    if (fetchError) throw new Error("Debt not found.");

    // 5. SECURITY CHECK: Verify permissions and state on the server
    if (debt.creator_id !== user.id) {
        throw new Error("Permission denied: You are not the creator of this debt.");
    }
    if (debt.status !== 'rejected') {
        throw new Error(`Invalid state: Debt is in '${debt.status}' state, not 'rejected'.`);
    }

    // 6. Perform the update
    const { data: updatedDebt, error: updateError } = await supabaseAdmin
        .from('debts')
        .update({ status: 'pending_acceptance' })
        .eq('id', debtId)
        .select()
        .single();

    if (updateError) throw new Error("Failed to update debt status.");

    // 7. Return success response
    return new Response(JSON.stringify({ success: true, updatedDebt }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error) {
    console.error("Function Error:", error.message);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
})
