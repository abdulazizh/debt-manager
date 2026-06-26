// supabase/functions/send-payment-confirmation/index.ts

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

// @ts-ignore
const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID")!
// @ts-ignore
const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN")!
// @ts-ignore
const TWILIO_WHATSAPP_FROM = Deno.env.get("TWILIO_WHATSAPP_FROM")!

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { debtor_phone, creditor_name, amount, debt_description } = await req.json()

    if (!debtor_phone || !creditor_name || !amount || !debt_description) {
      throw new Error("Missing required parameters.");
    }
    
    const formattedToNumber = debtor_phone;

    const messageBody = `مرحباً! قام ${creditor_name} بتأكيد استلام دفعتك بقيمة ${amount} د.ع بخصوص الدين "${debt_description}".`;

    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;

    const response = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`),
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: new URLSearchParams({
        'To': `whatsapp:${formattedToNumber}`,
        'From': TWILIO_WHATSAPP_FROM,
        'Body': messageBody,
      }),
    });

    const responseData = await response.json();
    if (!response.ok) {
        console.error("Twilio Error:", responseData);
        throw new Error(responseData.message || "Failed to send message via Twilio.");
    }

    return new Response(JSON.stringify({ success: true, message: "Confirmation sent!" }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error) {
    console.error("Function Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})