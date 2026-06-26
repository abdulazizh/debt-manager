import React, { useState, useEffect, useRef } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabaseClient";
import Auth from "./components/Auth";
import MainApp from "./components/MainApp";
import ProfileSetupModal from "./components/ProfileSetupModal";

const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsProfileSetup, setNeedsProfileSetup] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const exchangingRef = useRef(false);

  const checkProfile = async (user: { id: string; email?: string; user_metadata?: { full_name?: string } }) => {
    try {
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", user.id)
        .maybeSingle();

      const missing: string[] = [];

      if (!profile?.full_name) {
        missing.push("full_name");
      }

      if (!profile?.phone) {
        missing.push("phone");
      }

      if (user.email?.endsWith("@debtmanager.otp") && !user.user_metadata?.email) {
        missing.push("email");
      }

      setMissingFields(missing);
      setNeedsProfileSetup(missing.length > 0);
    } catch (err) {
      console.error("checkProfile error:", err);
      setMissingFields(["full_name", "phone", "email"]);
      setNeedsProfileSetup(true);
    }
  };

  useEffect(() => {
    const getSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        setSession(session);
        if (session?.user) {
          await checkProfile(session.user);
        }
      } catch (error) {
        console.error("Error getting session:", error);
      } finally {
        setLoading(false);
      }
    };

    getSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      if (session?.user) {
        await checkProfile(session.user);
      }
    });

    const handleCallback = async (url: string) => {
      if (exchangingRef.current) return;
      exchangingRef.current = true;
      try {
        const { data, error } = await supabase.auth.exchangeCodeForSession(url);
        if (error) throw error;
      } catch (err) {
        console.error("exchangeCodeForSession failed:", err);
      } finally {
        exchangingRef.current = false;
      }
    };

    const setupDeepLink = async () => {
      try {
        const { App } = await import("@capacitor/app");
        const launchUrl = await App.getLaunchUrl().catch(() => null);
        if (launchUrl?.url?.startsWith("com.debtmanager.app://callback")) {
          await handleCallback(launchUrl.url);
        }
        App.addListener("appUrlOpen", (data) => {
          if (data.url?.startsWith("com.debtmanager.app://callback")) {
            handleCallback(data.url);
          }
        });
      } catch {
        // Not running in Capacitor (web)
      }
    };
    setupDeepLink();

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-xl font-semibold">جاري التحميل...</div>
      </div>
    );
  }

  if (!session) {
    return <Auth />;
  }

  if (needsProfileSetup) {
    return <ProfileSetupModal
      defaultName={session.user.user_metadata?.full_name}
      missingFields={missingFields}
      onComplete={() => {
        setNeedsProfileSetup(false);
      }}
    />;
  }

  return <MainApp key={session.user.id} />;
};

export default App;
