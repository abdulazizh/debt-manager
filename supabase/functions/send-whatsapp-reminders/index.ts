
// supabase/functions/send-whatsapp-reminders/index.ts

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const formatDate = (dateString: string): string => {
    const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('ar-EG', options);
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
    // @ts-ignore
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    // @ts-ignore
    const service_role_key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    // @ts-ignore
    const twilioAccountSid = Deno.env.get('TWILIO_ACCOUNT_SID')!
    // @ts-ignore
    const twilioAuthToken = Deno.env.get('TWILIO_AUTH_TOKEN')!
    // @ts-ignore
    const twilioWhatsAppFrom = Deno.env.get('TWILIO_WHATSAPP_FROM')!
    
    const supabaseAdmin = createClient(supabaseUrl, service_role_key);

    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const todayStr = today.toISOString().split('T')[0];
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    
    // Fetch debts due in the next 2 days
    const { data: dueDebts, error: debtsError } = await supabaseAdmin
      .from('debts')
      .select('*, debt_participants(*, profiles(full_name, phone))')
      .in('status', ['personal_active', 'active', 'pending_acceptance'])
      .in('due_date', [todayStr, tomorrowStr]);

    if (debtsError) throw debtsError;

    if (!dueDebts || dueDebts.length === 0) {
      return new Response(JSON.stringify({ success: true, message: "No debts to remind." }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200,
      });
    }

    const reminderPromises = dueDebts.map(async (debt) => {
      const debtor = debt.debt_participants.find(p => p.role === 'debtor');
      const creditor = debt.debt_participants.find(p => p.role === 'creditor');

      const toPhoneNumber = debtor?.profiles?.phone || debtor?.external_phone_number;
      if (!toPhoneNumber) {
        console.warn(`Skipping debt ID ${debt.id}: missing debtor phone number.`);
        return;
      }

      const creditorName = creditor?.profiles?.full_name || 'الطرف الآخر';
      const messageBody = `مرحباً، هذا تذكير بأن دينك لـ "${creditorName}" بقيمة ${debt.amount} د.ع مستحق بتاريخ ${formatDate(debt.due_date)}.`;

      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Messages.json`;
      
      await fetch(twilioUrl, {
        method: 'POST',
        headers: {
          'Authorization': 'Basic ' + btoa(`${twilioAccountSid}:${twilioAuthToken}`),
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: new URLSearchParams({
          'To': `whatsapp:${toPhoneNumber}`,
          'From': twilioWhatsAppFrom,
          'Body': messageBody,
        }),
      });
    });

    await Promise.all(reminderPromises);

    return new Response(JSON.stringify({ success: true, message: `Sent ${dueDebts.length} reminders.` }), {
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
