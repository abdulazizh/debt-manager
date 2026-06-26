// supabase/functions/create-or-update-debt/index.ts

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const formatIraqiPhoneNumber = (phoneNumber: string): string => {
    if (!phoneNumber) return '';
    let cleanNumber = phoneNumber.trim().replace(/\s+/g, '');
    
    if (cleanNumber.startsWith('+9647') && cleanNumber.length === 14) return cleanNumber;
    if (cleanNumber.startsWith('9647') && cleanNumber.length === 13) return `+${cleanNumber}`;
    if (cleanNumber.startsWith('07') && cleanNumber.length === 11) return `+964${cleanNumber.substring(1)}`;
    if (cleanNumber.startsWith('7') && cleanNumber.length === 10) return `+964${cleanNumber}`;
    if (cleanNumber.length > 10 && !cleanNumber.startsWith('+')) return `+${cleanNumber}`;

    return phoneNumber;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // 1. Setup Supabase client
    // @ts-ignore
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    // @ts-ignore
    const service_role_key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    
    const supabaseAdmin = createClient(supabaseUrl, service_role_key, {
        auth: { autoRefreshToken: false, persistSession: false }
    });

    // 2. Authenticate user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) throw new Error("Missing auth header.");
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(authHeader.replace('Bearer ', ''));
    if (userError || !user) throw new Error("Authentication failed.");

    // 3. Parse request body
    const { debtData, otherPartyPhone, debtDirection } = await req.json();
    const { id: debtId, ...updates } = debtData;
    const isEditing = !!debtId;

    if (isEditing) {
        // --- UPDATE LOGIC ---
        const { data: existingDebt, error: fetchError } = await supabaseAdmin
            .from('debts').select('*, debt_participants(*)').eq('id', debtId).single();
        
        if (fetchError) throw new Error("Debt not found.");
        if (existingDebt.creator_id !== user.id) throw new Error("Permission denied. You are not the creator.");
        
        const editableStatuses = ['personal_active', 'pending_acceptance', 'rejected'];
        if (!editableStatuses.includes(existingDebt.status)) throw new Error(`Cannot edit a debt with status: ${existingDebt.status}`);

        const { error: updateDebtError } = await supabaseAdmin.from('debts').update(updates).eq('id', debtId);
        if (updateDebtError) throw updateDebtError;

        const otherParticipant = existingDebt.debt_participants.find(p => p.user_id !== user.id || !!p.external_phone_number);
        const currentPhone = otherParticipant?.external_phone_number || '';
        
        if (otherParticipant && otherPartyPhone !== currentPhone) {
            const formattedPhone = formatIraqiPhoneNumber(otherPartyPhone);
            const { data: existingUser } = await supabaseAdmin.from('profiles').select('id').eq('phone', formattedPhone).single();

            const participantUpdates = {
                user_id: existingUser?.id || null,
                external_phone_number: existingUser ? null : (formattedPhone || null)
            };
            
            const { error: updateParticipantError } = await supabaseAdmin.from('debt_participants').update(participantUpdates).eq('id', otherParticipant.id);
            if (updateParticipantError) throw updateParticipantError;

            if (existingUser) {
                const { error: updateStatusError } = await supabaseAdmin.from('debts').update({ status: 'pending_acceptance' }).eq('id', debtId);
                if (updateStatusError) throw updateStatusError;
            }
        }
        
        if (existingDebt.status === 'rejected') {
             const { error: updateStatusError } = await supabaseAdmin.from('debts').update({ status: 'pending_acceptance' }).eq('id', debtId);
             if (updateStatusError) throw updateStatusError;
        }

    } else {
        // --- CREATE LOGIC ---
        let status: 'personal_active' | 'pending_acceptance' = 'personal_active';
        let otherParticipantUserId: string | null = null;
        let otherParticipantPhone: string | null = null;
        
        const formattedPhone = formatIraqiPhoneNumber(otherPartyPhone);

        if (formattedPhone) {
            const { data: existingUser } = await supabaseAdmin.from('profiles').select('id').eq('phone', formattedPhone).single();
            if (existingUser) {
                status = 'pending_acceptance';
                otherParticipantUserId = existingUser.id;
            } else {
                otherParticipantPhone = formattedPhone;
            }
        }

        const { data: newDebt, error: insertDebtError } = await supabaseAdmin.from('debts').insert({ ...updates, status, creator_id: user.id }).select().single();
        if (insertDebtError) throw insertDebtError;
        if (!newDebt) throw new Error("Failed to create debt record or retrieve it after creation.");

        const participantsToInsert = [
            { debt_id: newDebt.id, user_id: user.id, role: debtDirection === 'to-me' ? 'creditor' : 'debtor' },
            { debt_id: newDebt.id, user_id: otherParticipantUserId, external_phone_number: otherParticipantPhone, role: debtDirection === 'to-me' ? 'debtor' : 'creditor' }
        ];
        const { error: insertParticipantsError } = await supabaseAdmin.from('debt_participants').insert(participantsToInsert);
        if (insertParticipantsError) throw insertParticipantsError;

        if (status === 'pending_acceptance' && otherParticipantUserId) {
            const { data: creatorProfile } = await supabaseAdmin.from('profiles').select('full_name').eq('id', user.id).single();
            await supabaseAdmin.from('notifications').insert({
                user_id: otherParticipantUserId,
                title: 'طلب دين جديد',
                message: `قام ${creatorProfile?.full_name || 'مستخدم'} بإضافة دين مشترك معك بخصوص "${updates.description}".`,
                type: 'new_shared_debt',
                related_debt_id: newDebt.id,
            });
        }
    }

    return new Response(JSON.stringify({ success: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 });
  }
})