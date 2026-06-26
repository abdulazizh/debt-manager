// supabase/functions/log-payment-by-creditor/index.ts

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
    const supabaseAdmin = createClient(
      // @ts-ignore
      Deno.env.get('SUPABASE_URL')!,
      // @ts-ignore
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) throw new Error("Missing auth header.");
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(authHeader.replace('Bearer ', ''));
    if (userError || !user) throw new Error("Authentication failed.");

    const { debtId, amount, notes } = await req.json();
    if (!debtId || !amount) {
        throw new Error("debtId and amount are required.");
    }
    if (amount <= 0) {
        throw new Error("Amount must be positive.");
    }

    // --- Server-side Validation ---
    const { data: debt, error: fetchError } = await supabaseAdmin
        .from('debts')
        .select('*, debt_participants(*)')
        .eq('id', debtId)
        .single();
    
    if (fetchError) throw new Error("Debt not found.");

    // 1. Check if the debt is in an active state
    if (debt.status !== 'active' && debt.status !== 'personal_active') {
        throw new Error("This action is only for active debts.");
    }
    
    // 2. Check if the authenticated user is the creditor
    const isCreditor = debt.debt_participants.some(p => p.user_id === user.id && p.role === 'creditor');
    if (!isCreditor) {
        throw new Error("Permission denied: You are not the creditor of this debt.");
    }

    let payerIdForDb: string;
    
    if (debt.status === 'personal_active') {
        // For personal debts, the debtor isn't a user, so we log it against the creditor as a stand-in.
        // This is safe because RLS on payments table checks for payer_id. This function has admin rights.
        payerIdForDb = user.id;
    } else { // It's an 'active' shared debt
        const debtorParticipant = debt.debt_participants.find(p => p.role === 'debtor');
        if (!debtorParticipant || !debtorParticipant.user_id) {
            throw new Error("Could not find a registered debtor for this shared debt.");
        }
        payerIdForDb = debtorParticipant.user_id;
    }


    // 3. Insert the payment, bypassing RLS.
    const { error: insertError } = await supabaseAdmin.from('payments').insert({
        debt_id: debtId,
        payer_id: payerIdForDb, // Logged against the actual debtor for shared debts
        amount: amount,
        notes: notes,
        status: 'confirmed', // Payments logged by the creditor are always auto-confirmed.
    });
    
    if (insertError) throw insertError;

    return new Response(JSON.stringify({ success: true }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }, 
      status: 200 
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }, 
      status: 400 
    });
  }
})