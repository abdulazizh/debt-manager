const CACHE_KEYS = {
  debts: "offline_debts",
  profile: "offline_profile",
  notifications: "offline_notifications",
  legacyDebts: "offline_legacy_debts",
  timestamp: "offline_timestamp",
  queue: "offline_queue",
};

export const offlineCache = {
  get: <T>(key: keyof typeof CACHE_KEYS): T | null => {
    try {
      const raw = localStorage.getItem(CACHE_KEYS[key]);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  set: (key: keyof typeof CACHE_KEYS, data: any) => {
    try {
      localStorage.setItem(CACHE_KEYS[key], JSON.stringify(data));
      if (key !== "timestamp") {
        localStorage.setItem(CACHE_KEYS.timestamp, new Date().toISOString());
      }
    } catch {
      /* storage full or unavailable */
    }
  },
  clear: () => {
    Object.values(CACHE_KEYS).forEach((k) => localStorage.removeItem(k));
  },
  isOnline: () => navigator.onLine,
  getLastSyncTime: (): string | null => {
    return localStorage.getItem(CACHE_KEYS.timestamp);
  },
};
