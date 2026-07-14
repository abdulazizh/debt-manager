import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.debtminder.app",
  appName: "DEBT MINDER",
  webDir: "dist",
  server: {
    androidScheme: "https",
    allowNavigation: [
      "woyjnzdewowvlkunmgre.supabase.co",
      "accounts.google.com",
      "google.com",
      "googleapis.com",
    ],
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: "#4F46E5",
      showSpinner: true,
      spinnerColor: "#ffffff",
      androidSpinnerStyle: "large",
      iosSpinnerStyle: "small",
    },
    StatusBar: {
      style: "default",
      backgroundColor: "#4F46E5",
    },
    App: {
      // Allow tracking of launch URL (needed for deep link handling)
    },
    // Android 15: Enhanced Contacts support
    Contacts: {
      androidPermissionLevel: "normal",
    },
    // Android 15: Notification enhancements
    LocalNotifications: {
      smallIcon: "ic_stat_icon_config_sample",
      iconColor: "#4F46E5",
      sound: "beep.wav",
    },
  },
  android: {
    allowMixedContent: false,
    captureInput: false,
    webContentsDebuggingEnabled: true,
    // تحسينات Android 15 مع دعم 16KB page size
    minWebViewVersion: 120, // Updated for Android 15
    appendUserAgent: "DebtMinder/1.0 Android15Compatible 16KB-Optimized",
    overrideUserAgent: null,
    backgroundColor: "#4F46E5",
  },
  ios: {
    contentInset: "automatic",
    scrollEnabled: true,
    allowsLinkPreview: false,
    handleApplicationNotifications: true,
  },
};

export default config;
