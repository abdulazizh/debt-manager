
// supabase/functions/link-pending-debts/index.ts

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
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

    const { record: newUser } = await req.json();

    if (!newUser || !newUser.id || !newUser.phone) {
      return new Response(JSON.stringify({ message: "No user data provided." }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200,
      });
    }

    const newUserId = newUser.id;
    const newUserPhone = newUser.phone;

    // 1. Find participant entries that match the new user's phone number
    const { data: matchingParticipants, error: fetchError } = await supabaseAdmin
        .from('debt_participants')
        .select('*, debts(*, creator:profiles(full_name))')
        .eq('external_phone_number', newUserPhone)
        .is('user_id', null);

    if (fetchError) throw fetchError;

    if (!matchingParticipants || matchingParticipants.length === 0) {
      return new Response(JSON.stringify({ message: "No personal debts to convert." }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200,
      });
    }
    
    const debtIdsToUpdate: number[] = [];
    const participantIdsToUpdate: number[] = [];
    const notificationsToCreate: any[] = [];

    for (const participant of matchingParticipants) {
        const debt = participant.debts;
        if (debt.status !== 'personal_active') continue;

        debtIdsToUpdate.push(debt.id);
        participantIdsToUpdate.push(participant.id);
        
        // Notify the new user
        notificationsToCreate.push({
            user_id: newUserId,
            title: 'تم العثور على دين مشترك',
            message: `وجدنا ديناً مسجلاً باسمك من طرف ${debt.creator?.full_name || 'مستخدم'}. الرجاء مراجعته وقبوله.`,
            type: 'new_shared_debt',
            related_debt_id: debt.id,
        });

        // Notify the original creator
        notificationsToCreate.push({
            user_id: debt.creator_id,
            title: 'انضمام مستخدم لدين شخصي',
            message: `انضم ${newUser.user_metadata?.full_name || 'مستخدم جديد'} للتطبيق وتم تحويل دينك بخصوص "${debt.description}" إلى دين مشترك.`,
            type: 'user_joined_for_debt',
            related_debt_id: debt.id,
        });
    }
    
    if (participantIdsToUpdate.length > 0) {
        // 2. Update participant entries with the new user_id
        const { error: participantUpdateError } = await supabaseAdmin
            .from('debt_participants')
            .update({ user_id: newUserId, external_phone_number: null })
            .in('id', participantIdsToUpdate);
        if (participantUpdateError) throw participantUpdateError;

        // 3. Update debt statuses to pending_acceptance
        const { error: debtUpdateError } = await supabaseAdmin
            .from('debts')
            .update({ status: 'pending_acceptance' })
            .in('id', debtIdsToUpdate);
        if (debtUpdateError) throw debtUpdateError;

        // 4. Create all notifications
        const { error: notificationError } = await supabaseAdmin
            .from('notifications')
            .insert(notificationsToCreate);
        if (notificationError) throw notificationError;
    }

    return new Response(JSON.stringify({ success: true, message: `Converted ${participantIdsToUpdate.length} debts.` }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200,
    });

  } catch (error) {
    console.error("Function Error:", error.message);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500,
    });
  }
})
