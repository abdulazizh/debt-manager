// supabase/functions/reduce-debt-amount/index.ts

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

    const { debtId, reductionAmount } = await req.json();
    if (!debtId || !reductionAmount) {
        throw new Error("debtId and reductionAmount are required.");
    }
    if (typeof reductionAmount !== 'number' || reductionAmount <= 0) {
        throw new Error("Reduction amount must be a positive number.");
    }

    // --- Server-side Validation ---
    const { data: debt, error: fetchError } = await supabaseAdmin
        .from('debts')
        .select('*, payments(*), debt_participants(*)')
        .eq('id', debtId)
        .single();
    
    if (fetchError) throw new Error("Debt not found.");

    // 1. Check status
    if (debt.status !== 'active' && debt.status !== 'personal_active') {
        throw new Error("This action is only for active debts.");
    }
    
    // 2. Check role
    const isCreditor = debt.debt_participants.some(p => p.user_id === user.id && p.role === 'creditor');
    if (!isCreditor) {
        throw new Error("Permission denied: You are not the creditor.");
    }

    // 3. Check if reduction is valid
    const totalPaid = debt.payments.reduce((sum: number, p: any) => sum + (p.status === 'confirmed' ? p.amount : 0), 0);
    const newAmount = debt.amount - reductionAmount;
    if (newAmount < totalPaid) {
        throw new Error("Cannot reduce debt amount below the total already paid.");
    }
     if (newAmount <= 0) {
        throw new Error("Final amount must be greater than zero. Use 'Forgive Debt' to settle it completely.");
    }

    // 4. Perform the update
    const reductionNote = `تم تخفيض أصل الدين بمقدار ${reductionAmount} من قبل الدائن بتاريخ ${new Date().toLocaleDateString('ar-EG')}.`;
    const { error: updateError } = await supabaseAdmin
        .from('debts')
        .update({ 
            amount: newAmount,
            notes: debt.notes ? `${debt.notes}\n${reductionNote}` : reductionNote
        })
        .eq('id', debtId);
    
    if (updateError) throw updateError;

    return new Response(JSON.stringify({ success: true, message: 'Debt amount reduced successfully.' }), { 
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
