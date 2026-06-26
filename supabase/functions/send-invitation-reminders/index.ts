// supabase/functions/send-invitation-reminders/index.ts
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

        const threeDaysAgo = new Date();
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

        const { data: pendingDebts, error: debtsError } = await supabaseAdmin
            .from('shared_debts')
            .select('*')
            .eq('status', 'pending_invitation')
            .lt('created_at', threeDaysAgo.toISOString());

        if (debtsError) throw debtsError;

        if (!pendingDebts || pendingDebts.length === 0) {
            return new Response(JSON.stringify({ success: true, message: "No pending invitations to remind." }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
        }

        const creatorIds = [...new Set(pendingDebts.map(d => d.creator_id))];
        const { data: profilesData, error: profilesError } = await supabaseAdmin
            .from('profiles')
            .select('id, full_name')
            .in('id', creatorIds);

        if (profilesError) throw profilesError;
        
        const profilesMap = new Map((profilesData || []).map(p => [p.id, p.full_name]));
        
        const reminderPromises = pendingDebts.map(async (debt) => {
            const phoneNumber = debt.debtor_phone_number;
            if (!phoneNumber) return;
            
            const creatorName = profilesMap.get(debt.creator_id) || 'أحدهم';
            const messageBody = `مرحباً، هذا تذكير بأن لديك دعوة معلقة من ${creatorName} بخصوص دين بقيمة ${debt.amount} د.ع في تطبيق "مدير الديون". الرجاء مراجعة الدعوة.`;

            const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Messages.json`;
            await fetch(twilioUrl, {
                method: 'POST',
                headers: {
                    'Authorization': 'Basic ' + btoa(`${twilioAccountSid}:${twilioAuthToken}`),
                    'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
                },
                body: new URLSearchParams({
                    'To': `whatsapp:${phoneNumber}`,
                    'From': twilioWhatsAppFrom,
                    'Body': messageBody,
                }),
            });
        });
        
        await Promise.all(reminderPromises);

        return new Response(JSON.stringify({ success: true, message: `Sent ${pendingDebts.length} invitation reminders.` }), {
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