import { PushNotifications } from "@capacitor/push-notifications";
import { Capacitor } from "@capacitor/core";
import { supabase } from "../supabaseClient";

type NotificationCallback = (data: { type: string; notification_id: string; related_debt_id: string; related_payment_id: string }) => void;

let onNotificationTap: NotificationCallback | null = null;

export const notificationService = {
  async initialize(onTap?: NotificationCallback) {
    if (!Capacitor.isNativePlatform()) return;
    onNotificationTap = onTap || null;

    const permStatus = await PushNotifications.checkPermissions();
    if (permStatus.receive === "prompt") {
      await PushNotifications.requestPermissions();
    }

    await PushNotifications.register();

    PushNotifications.addListener("registration", async (token) => {
      const platform = Capacitor.getPlatform() as "android" | "ios";
      try {
        await supabase.rpc("add_push_token", { p_token: token.value, p_platform: platform });
      } catch (err) {
        console.error("Failed to save push token:", err);
      }
    });

    PushNotifications.addListener("registrationError", (err) => {
      console.error("Push registration error:", err);
    });

    PushNotifications.addListener("pushNotificationReceived", (notification) => {
      const data = notification.data as Record<string, string>;
      if (data?.type) {
        // In-app handling if needed
      }
    });

    PushNotifications.addListener("pushNotificationActionPerformed", (notification) => {
      const data = notification.notification.data as Record<string, string>;
      if (onNotificationTap && data?.type) {
        onNotificationTap({
          type: data.type,
          notification_id: data.notification_id || "",
          related_debt_id: data.related_debt_id || "",
          related_payment_id: data.related_payment_id || "",
        });
      }
    });
  },

  async cleanup() {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const token = (await PushNotifications.getDeliveredNotifications()).notifications[0]?.id;
      if (token) {
        await supabase.rpc("remove_push_token", { p_token: token });
      }
    } catch {
      // Ignore cleanup errors
    }
    onNotificationTap = null;
  },
};
