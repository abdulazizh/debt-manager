
// supabase/functions/generate-due-debt-notifications/index.ts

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
    // --- Get secrets from environment variables ---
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

    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const todayStr = today.toISOString().split('T')[0];
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    
    // --- 1. Fetch all debts due today or tomorrow ---
    const { data: dueDebts, error: debtsError } = await supabaseAdmin
      .from('debts')
      .select('*, debt_participants(*, profiles(full_name))')
      .in('status', ['personal_active', 'active', 'pending_acceptance'])
      .in('due_date', [todayStr, tomorrowStr]);

    if (debtsError) throw debtsError;
    if (!dueDebts || dueDebts.length === 0) {
      return new Response(JSON.stringify({ success: true, message: "No due debts to notify." }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }});
    }

    const notificationsToCreate: any[] = [];

    // --- 2. Prepare notifications for each debt ---
    for (const debt of dueDebts) {
        const debtor = debt.debt_participants.find(p => p.role === 'debtor');
        const creditor = debt.debt_participants.find(p => p.role === 'creditor');

        if (!debtor || !debtor.user_id) continue; // Cannot notify if debtor is not a user

        const isDueToday = debt.due_date === todayStr;
        const creditorName = creditor?.profiles?.full_name || 'الطرف الآخر';
        
        notificationsToCreate.push({
            user_id: debtor.user_id,
            title: isDueToday ? 'دين مستحق اليوم' : 'دين مستحق غداً',
            message: `دينك لـ "${creditorName}" بخصوص "${debt.description}" بقيمة ${debt.amount} د.ع مستحق ${isDueToday ? 'اليوم' : 'غداً'}.`,
            type: 'debt_due',
            related_debt_id: debt.id,
        });
    }

    // --- 3. Insert notifications if there are any ---
    if (notificationsToCreate.length > 0) {
        // TODO: Add logic to prevent duplicate notifications if needed.
        const { error: insertError } = await supabaseAdmin
            .from('notifications')
            .insert(notificationsToCreate);

        if (insertError) throw insertError;
    }

    const message = `Generated ${notificationsToCreate.length} due debt notifications.`;
    console.log(message);

    return new Response(JSON.stringify({ success: true, message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });

  } catch (error) {
    console.error("Function Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});
