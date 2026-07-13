import React, { useState, useEffect } from "react";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabaseClient";
import Auth from "./components/Auth";
import MainApp from "./components/MainApp";
import ProfileSetupModal from "./components/ProfileSetupModal";
import { offlineCache } from "./utils/offlineCache";

const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsProfileSetup, setNeedsProfileSetup] = useState(false);
  const [missingFields, setMissingFields] = useState<string[]>([]);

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

      const hasSkippedPhone = localStorage.getItem("phone_skipped_once") === "true";
      const needsBlocking = missing.filter(f => f !== "phone").length > 0;

      if (missing.includes("phone") && hasSkippedPhone && !needsBlocking) {
        setMissingFields([]);
        setNeedsProfileSetup(false);
      } else {
        setMissingFields(missing);
        setNeedsProfileSetup(missing.length > 0);
      }
    } catch (err) {
      console.error("checkProfile error:", err);
      const cachedProfile = offlineCache.get<{ full_name?: string; phone?: string }>("profile");
      if (cachedProfile) {
        const missing: string[] = [];
        if (!cachedProfile.full_name) missing.push("full_name");
        if (!cachedProfile.phone) missing.push("phone");
        if (user.email?.endsWith("@debtmanager.otp") && !user.user_metadata?.email) missing.push("email");
        setMissingFields(missing);
        setNeedsProfileSetup(missing.length > 0);
      } else {
        setMissingFields(["full_name", "phone", "email"]);
        setNeedsProfileSetup(true);
      }
    }
  };

  useEffect(() => {
    const handleDeepLink = async (deepLinkUrl: string) => {
      try {
        const url = new URL(deepLinkUrl);
        const hashParams = new URLSearchParams(url.hash.replace("#", "?"));
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        const code = url.searchParams.get("code");

        if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
          if (error) console.error("setSession error:", error);
        } else if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) console.error("exchangeCodeForSession error:", error);
        }

        // If the deep link is from an OAuth redirect and we received a session, fetch data
        if (accessToken || code) {
          const { data: { session: currentSession } } = await supabase.auth.getSession();
          if (currentSession?.user) {
            return;
          }
        }
      } catch (err) {
        console.error("handleDeepLink error:", err);
      }
    };

    const getSession = async () => {
      try {
        await Promise.race([
          (async () => {
            if (Capacitor.isNativePlatform()) {
              const launchUrl = await CapacitorApp.getLaunchUrl();
              if (launchUrl?.url) {
                await handleDeepLink(launchUrl.url);
              }
            }

            const {
              data: { session },
            } = await supabase.auth.getSession();
            setSession(session);
            if (session?.user) {
              await Promise.race([
                checkProfile(session.user),
                new Promise((_, reject) =>
                  setTimeout(() => reject(new Error("TIMEOUT")), 8000)
                ),
              ]);
            }
          })(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("SESSION_TIMEOUT")), 12000)
          ),
        ]);
      } catch (error: any) {
        if (error.message === "SESSION_TIMEOUT") {
          console.warn("getSession timed out, proceeding as unauthenticated");
        } else if (error.message !== "TIMEOUT") {
          console.error("Error getting session:", error);
        }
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

    // Listen for deep links (warm start: app already running in background)
    if (Capacitor.isNativePlatform()) {
      CapacitorApp.addListener("appUrlOpen", async (event) => {
        await handleDeepLink(event.url);
      });
    }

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
      onSkip={missingFields.includes("phone") ? () => {
        localStorage.setItem("phone_skipped_once", "true");
        setNeedsProfileSetup(false);
      } : undefined}
    />;
  }

  return <MainApp key={session.user.id} />;
};

export default App;
