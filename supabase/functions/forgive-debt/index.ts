// supabase/functions/forgive-debt/index.ts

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

    const { debtId } = await req.json();
    if (!debtId) throw new Error("debtId is required.");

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

    // 3. Perform the update to settle the debt
    const settlementNote = `تمت تسوية هذا الدين من قبل الدائن بتاريخ ${new Date().toLocaleDateString('ar-EG')}.`;
    const { error: updateError } = await supabaseAdmin
        .from('debts')
        .update({ 
            status: 'settled',
            notes: debt.notes ? `${debt.notes}\n${settlementNote}` : settlementNote 
        })
        .eq('id', debtId);
    
    if (updateError) throw updateError;

    return new Response(JSON.stringify({ success: true, message: 'Debt forgiven successfully.' }), { 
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
