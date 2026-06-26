// supabase/functions/settle-debts/index.ts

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

    const { otherPartyIdentifier } = await req.json();
    if (!otherPartyIdentifier) throw new Error("otherPartyIdentifier is required.");

    // Step 1: Get all debt IDs the current user is part of.
    const { data: userDebtParts, error: userPartsError } = await supabaseAdmin
        .from('debt_participants').select('debt_id').eq('user_id', user.id);
    if (userPartsError) throw userPartsError;
    const userDebtIds = userDebtParts.map(p => p.debt_id);

    // Step 2: Get all debt IDs the other party is part of.
    const otherPartyQuery = supabaseAdmin.from('debt_participants').select('debt_id');
    // The identifier could be a UUID (user_id) or a phone number
    if (otherPartyIdentifier.includes('-')) { // Basic check for UUID
        otherPartyQuery.eq('user_id', otherPartyIdentifier);
    } else {
        otherPartyQuery.eq('external_phone_number', otherPartyIdentifier);
    }
    const { data: otherPartyDebtParts, error: otherPartsError } = await otherPartyQuery;
    if (otherPartsError) throw otherPartsError;
    const otherPartyDebtIds = otherPartyDebtParts.map(p => p.debt_id);
    
    // Step 3: Find mutual debts that are active
    const mutualDebtIds = userDebtIds.filter(id => otherPartyDebtIds.includes(id));
    if (mutualDebtIds.length === 0) {
        return new Response(JSON.stringify({ success: true, message: "No mutual debts found." }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }});
    }

    const { data: mutualDebts, error: fetchDebtsError } = await supabaseAdmin
        .from('debts')
        .select('*, debt_participants(*), payments(*)')
        .in('id', mutualDebtIds)
        .in('status', ['active', 'personal_active']);
    
    if (fetchDebtsError) throw fetchDebtsError;
    if (!mutualDebts || mutualDebts.length === 0) {
        throw new Error("No active mutual debts found to settle.");
    }

    // 4. Calculate Net Balance
    let totalToMe = 0, totalByMe = 0;
    for (const debt of mutualDebts) {
        const confirmedPaid = debt.payments.filter(p => p.status === 'confirmed').reduce((sum, p) => sum + p.amount, 0);
        const remaining = debt.amount - confirmedPaid;
        const currentUserParticipant = debt.debt_participants.find(p => p.user_id === user.id);
        if (currentUserParticipant?.role === 'creditor') totalToMe += remaining;
        else totalByMe += remaining;
    }
    
    const netBalance = totalToMe - totalByMe;
    
    // 5. Archive all processed debts
    const settlementDate = new Date().toLocaleDateString('ar-EG');
    const note = `(أرشفة بسبب تسوية بتاريخ ${settlementDate})`;
    const { error: archiveError } = await supabaseAdmin
        .from('debts').update({ status: 'archived', notes: note, is_settlement: true }).in('id', mutualDebts.map(d => d.id));
    if (archiveError) throw archiveError;

    // 6. Create new settlement debt if there's a balance
    if (Math.abs(netBalance) > 0.001) {
        const otherParticipantData = mutualDebts[0].debt_participants.find(p => p.user_id !== user.id || !!p.external_phone_number);
        
        const newDebtData = {
            description: `دين ناتج عن تسوية بتاريخ ${settlementDate}`,
            amount: Math.abs(netBalance),
            due_date: new Date().toISOString().split('T')[0],
            status: otherParticipantData?.user_id ? 'active' : 'personal_active',
            creator_id: user.id,
            is_settlement: true
        };
        
        const { data: createdDebt, error: createDebtError } = await supabaseAdmin.from('debts').insert(newDebtData).select().single();
        if (createDebtError) throw createDebtError;
        if (!createdDebt) throw new Error("Failed to create settlement debt record.");

        const newParticipants = [
            { debt_id: createdDebt.id, user_id: user.id, role: netBalance > 0 ? 'creditor' : 'debtor' },
            { debt_id: createdDebt.id, user_id: otherParticipantData?.user_id || null, external_phone_number: otherParticipantData?.external_phone_number || null, role: netBalance > 0 ? 'debtor' : 'creditor' }
        ];
        
        const { error: createParticipantsError } = await supabaseAdmin.from('debt_participants').insert(newParticipants);
        if (createParticipantsError) throw createParticipantsError;
    }

    return new Response(JSON.stringify({ success: true, message: "Settlement completed." }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 });
  }
})