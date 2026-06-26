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
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { phone } = await req.json();
    if (!phone) throw new Error("Missing required parameter: phone");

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

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    const { error: insertError } = await supabaseAdmin
      .from("otp_codes")
      .insert({ phone, code, expires_at: expiresAt });

    if (insertError) throw new Error("Failed to store OTP: " + insertError.message);

    const evolutionUrl = `${config.evolution_api_url}/message/sendText/${config.evolution_instance}`;
    const messageBody = `رمز التحقق الخاص بتطبيق مدير الديون هو: ${code}\n\nالرمز صالح لمدة 5 دقائق.`;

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
