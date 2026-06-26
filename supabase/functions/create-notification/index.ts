
// supabase/functions/create-notification/index.ts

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
    // Get secrets from environment variables
    // @ts-ignore
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    // @ts-ignore
    const service_role_key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    
    // Create a Supabase client with service_role key to bypass RLS
    const supabaseAdmin = createClient(supabaseUrl, service_role_key, {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    });

    // Extract notification data from the request body
    const notificationData = await req.json()

    // Validate required fields
    if (!notificationData.user_id || !notificationData.title || !notificationData.message || !notificationData.type) {
      throw new Error("Missing required notification fields: user_id, title, message, type");
    }

    const { error } = await supabaseAdmin
        .from('notifications')
        .insert(notificationData);

    if (error) {
        console.error("Insert Error:", error)
        throw error;
    }

    return new Response(JSON.stringify({ success: true, message: "Notification created." }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error) {
    console.error("Function Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    })
  }
})
