import { PushNotifications } from "@capacitor/push-notifications";
import { LocalNotifications } from "@capacitor/local-notifications";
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

    // Initialize local notifications for due date reminders
    try {
      await LocalNotifications.requestPermissions();
      await LocalNotifications.createChannel({
        id: 'debt_reminders',
        name: 'تذكيرات الديون',
        description: 'تذكيرات للديون المستحقة والقادمة',
        importance: 4,
        visibility: 1,
        sound: 'default',
        vibration: true,
        lights: true,
        lightColor: '#2196F3',
      });
    } catch (error) {
      console.error('Failed to initialize local notifications:', error);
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

    // Handle local notification actions
    LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
      const data = notification.notification.extra;
      if (onNotificationTap && data?.type === 'debt_reminder') {
        onNotificationTap({
          type: 'debt_reminder',
          notification_id: data.notification_id || "",
          related_debt_id: data.debtId || "",
          related_payment_id: data.related_payment_id || "",
        });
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

  // Schedule a debt reminder notification
  async scheduleDebtReminder(
    debtId: number,
    title: string,
    body: string,
    scheduleAt: Date,
    extraData?: Record<string, string>
  ) {
    if (!Capacitor.isNativePlatform()) return;

    try {
      await LocalNotifications.schedule({
        notifications: [{
          id: debtId,
          title,
          body,
          schedule: { at: scheduleAt },
          extra: {
            type: 'debt_reminder',
            debtId: debtId.toString(),
            ...extraData
          },
          smallIcon: 'ic_stat_icon',
          iconColor: '#2196F3',
          sound: 'default',
          channelId: 'debt_reminders',
        }]
      });
    } catch (error) {
      console.error('Failed to schedule local notification:', error);
    }
  },

  // Cancel a scheduled debt reminder
  async cancelDebtReminder(debtId: number): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;
    try {
      await LocalNotifications.cancel({ notifications: [{ id: debtId }] });
    } catch (error) {
      console.error('Failed to cancel local notification:', error);
    }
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
  },
};
