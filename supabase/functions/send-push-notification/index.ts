import { SignJWT, importPKCS8 } from "jose";
import { createClient } from "@supabase/supabase-js";

interface ServiceAccount {
  type: string;
  project_id: string;
  private_key_id: string;
  private_key: string;
  client_email: string;
  client_id: string;
  auth_uri: string;
  token_uri: string;
}

interface NotificationRecord {
  id: number;
  user_id: string;
  title: string;
  message: string;
  type: string;
  related_debt_id: number | null;
  related_payment_id: number | null;
  created_at: string;
}

interface WebhookBody {
  type: string;
  table: string;
  record: NotificationRecord;
  schema: string;
}

async function getOAuthToken(sa: ServiceAccount): Promise<string> {
  const privateKey = await importPKCS8(
    sa.private_key.replace(/\\n/g, "\n"),
    "RS256",
  );

  const now = Math.floor(Date.now() / 1000);
  const jwt = await new SignJWT({
    iss: sa.client_email,
    sub: sa.client_email,
    aud: "https://oauth2.googleapis.com/token",
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    iat: now,
    exp: now + 3600,
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .sign(privateKey);

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OAuth token failed: ${res.status} ${err}`);
  }

  const data = await res.json();
  return data.access_token;
}

async function sendFcmMessage(
  accessToken: string,
  projectId: string,
  token: string,
  title: string,
  body: string,
  data: Record<string, string>,
): Promise<void> {
  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        message: {
          token,
          notification: { title, body },
          data,
          android: { priority: "high" },
          apns: {
            payload: { aps: { sound: "default", badge: 1 } },
          },
        },
      }),
    },
  );

  if (!res.ok) {
    const err = await res.text();
    console.error(`FCM send failed for token ${token.slice(0, 8)}...: ${res.status} ${err}`);
  }
}

Deno.serve(async (req: Request) => {
  try {
    const body: WebhookBody = await req.json();

    if (body.type !== "INSERT" || body.table !== "notifications") {
      return new Response("Ignored", { status: 200 });
    }

    const record = body.record;
    if (!record.user_id || !record.title || !record.message) {
      return new Response("Missing fields", { status: 200 });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: config, error: configError } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", "fcm_service_account")
      .single();

    if (configError || !config) {
      console.error("FCM service account not found in app_config");
      return new Response("Server config error", { status: 500 });
    }

    const sa: ServiceAccount = JSON.parse(config.value);

    const accessToken = await getOAuthToken(sa);

    const { data: tokens, error: dbError } = await supabase
      .from("push_tokens")
      .select("token, platform")
      .eq("user_id", record.user_id);

    if (dbError) {
      console.error("DB query error:", dbError);
      return new Response("DB error", { status: 500 });
    }

    if (!tokens || tokens.length === 0) {
      return new Response("No tokens", { status: 200 });
    }

    const fcmData: Record<string, string> = {
      type: record.type,
      notification_id: String(record.id),
    };
    if (record.related_debt_id) fcmData.related_debt_id = String(record.related_debt_id);
    if (record.related_payment_id) fcmData.related_payment_id = String(record.related_payment_id);

    const results = await Promise.allSettled(
      tokens.map((t) =>
        sendFcmMessage(
          accessToken,
          sa.project_id,
          t.token,
          record.title,
          record.message,
          fcmData,
        )
      ),
    );

    const sent = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.filter((r) => r.status === "rejected").length;

    console.log(`Push: ${sent} sent, ${failed} failed for user ${record.user_id}`);

    return new Response(JSON.stringify({ sent, failed }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Unhandled error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
