import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AppConfig {
  key: string;
  value: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { phone, creator_name, amount, description } = await req.json();
    if (!phone) throw new Error("Missing required parameter: phone");
    if (!creator_name) throw new Error("Missing required parameter: creator_name");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Do not send invitation if the user is already registered
    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('phone', phone)
      .maybeSingle();

    if (existingProfile) {
      return new Response(JSON.stringify({ success: true, skipped: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    const { data: configRows, error: configError } = await supabaseAdmin
      .from("app_config")
      .select("key, value")
      .in("key", ["evolution_api_url", "evolution_api_key", "evolution_instance"]);

    if (configError) throw new Error("Failed to read app_config");
    if (!configRows || configRows.length < 3) {
      throw new Error("Evolution API not configured. Set evolution_api_url, evolution_api_key, evolution_instance in app_config.");
    }

    const config: Record<string, string> = {};
    for (const row of configRows as AppConfig[]) {
      config[row.key] = row.value;
    }

    const amountText = amount ? `${amount} د.ع` : "مبلغ";
    const appUrl = "https://debt-manager.014tech.com";
    const messageBody =
      `مرحباً! 👋\n\n` +
      `قام ${creator_name} بدعوتك لإضافة دين مشترك في تطبيق "مدير الديون".\n\n` +
      `📋 الوصف: ${description || "دين"}\n` +
      `💰 المبلغ: ${amountText}\n\n` +
      `للتسجيل ومراجعة الدين، افتح الرابط التالي:\n${appUrl}\n\n` +
      `بعد التسجيل، ستظهر الديون المشتركة تلقائياً.`;

    const evolutionUrl = `${config.evolution_api_url}/message/sendText/${config.evolution_instance}`;
    const evoResponse = await fetch(evolutionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": config.evolution_api_key,
        "Authorization": `Bearer ${config.evolution_api_key}`,
      },
      body: JSON.stringify({
        number: phone,
        text: messageBody,
        delay: 1000,
      }),
    });

    if (!evoResponse.ok) {
      const evoError = await evoResponse.text();
      console.error("Evolution API Error:", evoError);
      throw new Error("Failed to send WhatsApp message");
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Function Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
