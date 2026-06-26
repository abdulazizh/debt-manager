
import { createClient } from '@supabase/supabase-js';

// هام: استبدل هذه القيم بالقيم الحقيقية من لوحة تحكم مشروعك في Supabase
// اذهب إلى Project Settings > API
const supabaseUrl = 'https://woyjnzdewowvlkunmgre.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndveWpuemRld293dmxrdW5tZ3JlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyMTg1NzMsImV4cCI6MjA5Nzc5NDU3M30.XqYRsjDSmJvW9qfNxGOo1R_1jZA_WU42ydiEspoJ3IM';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        // By default, Supabase-js persists the session in local storage.
        // This is the recommended behavior unless you have a specific reason to disable it.
        persistSession: true,
        // By default, Supabase-js automatically refreshes the token.
        autoRefreshToken: true,
        // In the event of a page refresh, detect the session from the URL,
        // which may contain an access token and refresh token.
        detectSessionInUrl: true
    }
});