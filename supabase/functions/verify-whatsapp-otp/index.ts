import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function generatePassword(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 40; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function getEmailFromPhone(phone: string): string {
  return `phone_${phone.replace(/[^0-9]/g, "")}@debtmanager.otp`;
}

async function rest(
  url: string,
  method: string,
  serviceRoleKey: string,
  body?: unknown,
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "apikey": serviceRoleKey,
    "Authorization": `Bearer ${serviceRoleKey}`,
  };
  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) {
    const msg = `${method} ${url.split("?")[0]} failed: ${res.status} => ${text.slice(0, 300)}`;
    console.error(msg);
    throw new Error(msg);
  }
  try { return JSON.parse(text); } catch { return text; }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const { phone, code, full_name } = await req.json();
    if (!phone || !code) throw new Error("Missing phone and code");

    // 1. Verify OTP
    const now = new Date().toISOString();
    const otpRows = await rest(
      `${supabaseUrl}/rest/v1/otp_codes?phone=eq.${encodeURIComponent(phone)}&code=eq.${encodeURIComponent(code)}&verified=eq.false&expires_at=gte.${encodeURIComponent(now)}&order=created_at.desc&limit=1&select=id`,
      "GET",
      serviceRoleKey,
    );

    if (!otpRows || otpRows.length === 0) {
      throw new Error("\u0627\u0644\u0631\u0645\u0632 \u063a\u064a\u0631 \u0635\u062d\u064a\u062d \u0623\u0648 \u0645\u0646\u062a\u0647\u064a \u0627\u0644\u0635\u0644\u0627\u062d\u064a\u0629");
    }

    await rest(
      `${supabaseUrl}/rest/v1/otp_codes?id=eq.${otpRows[0].id}`,
      "PATCH",
      serviceRoleKey,
      { verified: true },
    );

    // 2. Find or create user
    const email = getEmailFromPhone(phone);
    const password = generatePassword();
    let userId: string;
    let isNewUser = false;

    const profiles = await rest(
      `${supabaseUrl}/rest/v1/profiles?phone=eq.${encodeURIComponent(phone)}&select=id`,
      "GET",
      serviceRoleKey,
    );

    if (profiles && profiles.length > 0) {
      userId = profiles[0].id;
      await rest(
        `${supabaseUrl}/auth/v1/admin/users/${userId}`,
        "PUT",
        serviceRoleKey,
        { password, email_confirm: true, phone_confirm: true },
      );
      if (full_name) {
        await rest(
          `${supabaseUrl}/rest/v1/profiles?id=eq.${userId}`,
          "PATCH",
          serviceRoleKey,
          { full_name },
        );
      }
    } else {
      isNewUser = true;
      const user = await rest(
        `${supabaseUrl}/auth/v1/admin/users`,
        "POST",
        serviceRoleKey,
        {
          email,
          phone,
          password,
          email_confirm: true,
          phone_confirm: true,
          user_metadata: { full_name: full_name || null, phone },
        },
      );
      userId = user.id;
    }

    // 3. Link pending debts for this phone number
    try {
      await fetch(
        `${supabaseUrl}/functions/v1/link-pending-debts`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${serviceRoleKey}`,
          },
          body: JSON.stringify({
            record: {
              id: userId,
              phone,
              user_metadata: { full_name: full_name || null },
            },
          }),
        },
      );
    } catch (linkError) {
      console.error("Failed to link pending debts:", linkError);
    }

    // 4. Return credentials for client to sign in
    return new Response(
      JSON.stringify({ email, password, is_new: isNewUser }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      },
    );
  } catch (error) {
    console.error("Function Error:", error.message);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  }
});
