import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../supabaseClient";
import {
  Debt,
  Settings,
  Profile,
  Notification,
  SortType,
  Filters,
  Payment,
  DebtFilterStatus,
  LocalPendingDebt,
} from "../types";
import { useLocalStorage } from "../hooks/useLocalStorage";
// FIX: Import `formatDate` and `formatCurrency` to make them available for use in the component.
import {
  getDaysUntilDue,
  formatDate,
  formatCurrency,
  formatDateForWhatsapp,
  formatCurrencyForWhatsapp,
} from "../utils/helpers";

// Components
import Header from "./Header";
import SummaryCards from "./SummaryCards";
import FilterControls from "./FilterControls";
import DebtList from "./DebtList";
import ArchivedDebts from "./ArchivedDebts";
import FAB from "./FAB";
import DebtModal from "./DebtModal";
import PaymentModal from "./PaymentModal";
import ProfileModal from "./ProfileModal";
import SettingsModal from "./SettingsModal";
import ConfirmModal from "./ConfirmModal";
import Snackbar from "./Snackbar";
import SettlementPage from "./SettlementPage";
import NotificationsPage from "./NotificationsPage";
import NotificationPanel from "./NotificationPanel";
import PendingInvitations from "./PendingInvitations";
import FilterModal from "./FilterModal";
import { nfcService } from "../utils/nfcService";
import { hapticFeedback } from "../utils/haptics";
import { offlineCache } from "../utils/offlineCache";
import { syncQueue } from "../utils/syncQueue";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import PullToRefresh from "./PullToRefresh";
import { notificationService } from "../utils/notificationService";
import { scheduleDueDateReminders } from "../utils/dueDateScheduler";

type View =
  | "dashboard"
  | "debt_form"
  | "profile"
  | "settings"
  | "notifications"
  | "settlement";

const MainApp: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState(false);
  const [showPhoneReminder, setShowPhoneReminder] = useState(false);

  const [debts, setDebts] = useState<Debt[]>([]);
  const [localPendingDebts, setLocalPendingDebts] = useState<LocalPendingDebt[]>([]);
  const [syncingCount, setSyncingCount] = useState(0);
  const [settings, setSettings] = useLocalStorage<Settings>("settings", {
    showDecimals: false,
    currency: "د.ع",
    theme: "light",
    notificationTime: "09:00",
    notificationMessageTemplate:
      "تذكير: الدين لـ {debtDescription} مستحق قريباً.",
    whatsappReminderTemplate: `مرحباً {otherPartyName} ،\n\nأود تذكيرك بالدين المستحق، وهذه تفاصيله:\n\n💰 المبلغ الإجمالي: {amount}\n💳 المبلغ المدفوع: {totalPaid}\n--------------------\n📊 المبلغ المتبقي: {remainingAmount}\n\n🗓️ تاريخ الدين: {creationDate}\n⌛ تاريخ الاستحقاق: {dueDate}\n\nيمكنك تتبع ديوننا المشتركة باستخدام تطبيق "مدير الديون":\nhttps://debt-manager.014tech.com/\n\nشكراً جزيلاً!`,
    groupNotifications: true,
  });
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const [view, setView] = useState<View>("dashboard");
  const [snackbar, setSnackbar] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);
  const [debtToEdit, setDebtToEdit] = useState<any | null>(null); // Augmented debt object
  const [scannedProfile, setScannedProfile] = useState<{ full_name: string; phone: string } | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [now, setNow] = useState(Date.now());
  const realtimeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const channelRef = useRef<any>(null);
  const pollRef = useRef(false);
  const nfcStopScanRef = useRef<(() => Promise<void>) | null>(null);
  const [selectedDebtForPayments, setSelectedDebtForPayments] = useState<
    any | null
  >(null); // Augmented debt object
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    body: string;
    onConfirm: () => void;
  }>({ isOpen: false, title: "", body: "", onConfirm: () => {} });
  const [isNotificationPanelOpen, setIsNotificationPanelOpen] = useState(false);
  const [nfcScanningDebtId, setNfcScanningDebtId] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState<"to-me" | "by-me">("to-me");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useLocalStorage<SortType>(
    "sort_by",
    "due-date-asc"
  );

  // New advanced filtering state
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [filters, setFilters] = useLocalStorage<Filters>("debt_filters", {
    statuses: [],
    dueDateStart: "",
    dueDateEnd: "",
    amountMin: "",
    amountMax: "",
  });

  const lastBackPressRef = useRef(0);
  const viewRef = useRef(view);
  viewRef.current = view;
  const selectedDebtRef = useRef(selectedDebtForPayments);
  selectedDebtRef.current = selectedDebtForPayments;
  const confirmModalRef = useRef(confirmModal);
  confirmModalRef.current = confirmModal;
  const filterModalRef = useRef(isFilterModalOpen);
  filterModalRef.current = isFilterModalOpen;
  const backHandlerRef = useRef<any>(null);
  const viewHistoryRef = useRef<View[]>([]);

  // --- Navigation Logic ---
  useEffect(() => {
    const syncViewFromHash = () => {
      const hash = (window.location.hash.substring(1) as View) || "dashboard";
      const validViews: View[] = [
        "dashboard",
        "debt_form",
        "profile",
        "settings",
        "notifications",
        "settlement",
      ];
      setView(validViews.includes(hash) ? hash : "dashboard");
    };

    window.addEventListener("hashchange", syncViewFromHash, false);
    syncViewFromHash(); // Initial sync on load

    return () => window.removeEventListener("hashchange", syncViewFromHash);
  }, []);

  const navigateTo = (newView: View) => {
    if (newView !== view) {
      viewHistoryRef.current.push(view);
      window.location.hash = newView;
    }
  };

  const goBack = () => {
    if (viewHistoryRef.current.length > 0) {
      const prev = viewHistoryRef.current.pop()!;
      window.location.hash = prev;
    } else {
      const hash = (window.location.hash.substring(1) as View) || "dashboard";
      const validViews: View[] = [
        "dashboard",
        "debt_form",
        "profile",
        "settings",
        "notifications",
        "settlement",
      ];
      if (validViews.includes(hash)) {
        window.location.hash = "dashboard";
      } else {
        window.history.back();
      }
    }
  };

  // Cleanup logic for when leaving the debt form
  useEffect(() => {
    if (view !== "debt_form") {
      setDebtToEdit(null);
      setScannedProfile(null);
    }
  }, [view]);

  useEffect(() => {
    document.documentElement.classList.toggle(
      "dark",
      settings.theme === "dark"
    );
  }, [settings.theme]);

  const showSnackbar = useCallback(
    (message: string, type: "success" | "error" | "info" = "success", duration = 3000) => {
      setSnackbar({ message, type });
      setTimeout(() => setSnackbar(null), duration);
    },
    []
  );

  const PAGE_SIZE = 20;
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const fetchDebts = useCallback(
    async (user: User, append: boolean, offset: number) => {
      const { data: participantEntries, error: participantError } =
        await supabase
          .from("debt_participants")
          .select("debt_id")
          .eq("user_id", user.id);
      if (participantError) throw participantError;

      const debtIds = participantEntries.map((p) => p.debt_id);
      if (debtIds.length === 0) {
        if (!append) setDebts([]);
        setHasMore(false);
        return;
      }

      const { data: debtsData, error: debtsError } = await supabase
        .from("debts")
        .select("*, payments(*), debt_participants(*, profiles(*))")
        .in("id", debtIds)
        .order("created_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      if (debtsError) throw debtsError;

      if (append) {
        setDebts((prev) => [...prev, ...(debtsData || [])]);
      } else {
        setDebts(debtsData || []);
        offlineCache.set("debts", debtsData || []);
      }
      setHasMore((debtsData?.length || 0) >= PAGE_SIZE);
    },
    []
  );

  const loadingRef = useRef(true);
  const fetchAllData = useCallback(
    async (user: User) => {
      console.log("[fetchAllData] start");
      setLoading(true);
      loadingRef.current = true;
      setConnectionError(false);

      const timeoutId = setTimeout(() => {
        console.log("[fetchAllData] timeout fired, loadingRef:", loadingRef.current);
        setConnectionError(true);
        if (loadingRef.current) {
          setLoading(false);
          loadingRef.current = false;
        }
      }, 15000);

      try {
        console.log("[fetchAllData] fetching profile");
        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        if (profileData) {
          console.log("[fetchAllData] profile found");
          setProfile(profileData);
          offlineCache.set("profile", profileData);
        } else {
          console.log("[fetchAllData] no profile found");
        }

        console.log("[fetchAllData] fetching debts");
        await fetchDebts(user, false, 0);

        console.log("[fetchAllData] fetching notifications");
        const { data: notificationsData, error: notificationsError } =
          await supabase
            .from("notifications")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false });
        if (notificationsError) throw notificationsError;
        setNotifications(notificationsData || []);
        offlineCache.set("notifications", notificationsData || []);

        setConnectionError(false);
        console.log("[fetchAllData] all data fetched successfully");
      } catch (error: any) {
        console.log("[fetchAllData] error:", error.message);
        if (error.message !== "TIMEOUT") {
          showSnackbar(`فشل جلب البيانات: ${error.message}`, "error");
        }
      } finally {
        clearTimeout(timeoutId);
        setLoading(false);
        loadingRef.current = false;
        setLastUpdatedAt(new Date());
        console.log("[fetchAllData] done");
      }
    },
    [showSnackbar, fetchDebts]
  );

  const loadMore = useCallback(async () => {
    if (!user || loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      await fetchDebts(user, true, debts.length);
    } catch (error: any) {
      showSnackbar(`فشل تحميل المزيد: ${error.message}`, "error");
    } finally {
      setLoadingMore(false);
    }
  }, [user, loadingMore, hasMore, fetchDebts, debts.length, showSnackbar]);

  useEffect(() => {
    if (!sentinelRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore) {
          loadMore();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loadMore]);

  useEffect(() => {
    const getSessionAndData = async () => {
      try {
        const {
          data: { session: currentSession },
        } = await supabase.auth.getSession();
        setSession(currentSession);
        setUser(currentSession?.user ?? null);
        if (currentSession?.user) {
          const cachedDebts = offlineCache.get<any[]>("debts");
          const cachedProfile = offlineCache.get<any>("profile");
          const cachedNotifications = offlineCache.get<any[]>("notifications");
          if (cachedDebts) setDebts(cachedDebts);
          if (cachedProfile) setProfile(cachedProfile);
          if (cachedNotifications) setNotifications(cachedNotifications);
          if (cachedProfile) {
            setLoading(false);
            fetchAllData(currentSession.user).catch(console.error);
          } else {
            await fetchAllData(currentSession.user);
          }
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error("getSessionAndData error:", err);
        setLoading(false);
      }
    };
    getSessionAndData();
  }, [fetchAllData]);

  useEffect(() => {
    if (profile) {
      if (profile.phone) {
        setShowPhoneReminder(false);
      } else {
        setShowPhoneReminder(true);
      }
    }
  }, [profile]);

  // Load locally stored pending debts
  useEffect(() => {
    if (!user) return;
    const local = syncQueue.getLocalDebts(user.id);
    setLocalPendingDebts(local);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    notificationService.initialize((data) => {
      if (data.related_debt_id) {
        const debt = debts.find((d) => d.id === Number(data.related_debt_id));
        if (debt) {
          setSelectedDebtForPayments(debt);
          setPaymentModalOpen(true);
        }
      }
    });
    
    // Initialize due date reminders
    if (Capacitor.isNativePlatform()) {
      scheduleDueDateReminders(debts, settings);
    }
    
    return () => {
      notificationService.cleanup();
      if (nfcStopScanRef.current) {
        nfcStopScanRef.current();
        nfcStopScanRef.current = null;
      }
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }

    const debouncedRefetch = () => {
      if (realtimeTimeoutRef.current) clearTimeout(realtimeTimeoutRef.current);
      realtimeTimeoutRef.current = setTimeout(() => {
        fetchAllData(user);
      }, 1500);
    };

    const channel = supabase.channel('db-changes')
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'debts' },
        () => debouncedRefetch()
      )
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'payments' },
        () => debouncedRefetch()
      )
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        () => debouncedRefetch()
      )
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'debt_participants',
          filter: `user_id=eq.${user.id}` },
        () => debouncedRefetch()
      )
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED' && status !== 'CHANNEL_ERROR') return;
        if (status === 'CHANNEL_ERROR') {
          pollRef.current = true;
        }
      });

    channelRef.current = channel;

    return () => {
      if (realtimeTimeoutRef.current) clearTimeout(realtimeTimeoutRef.current);
      if (channelRef.current) supabase.removeChannel(channelRef.current);
    };
  }, [user, fetchAllData]);

  // Re-schedule reminders when debts or settings change
  useEffect(() => {
    if (!user) return;
    if (!Capacitor.isNativePlatform()) return;
    scheduleDueDateReminders(debts, settings);
  }, [debts, settings, user]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const setupBackButton = async () => {
      await CapacitorApp.toggleBackButtonHandler({ enabled: true });
      backHandlerRef.current = await CapacitorApp.addListener("backButton", () => {
        // Close modals first
        if (confirmModalRef.current.isOpen) {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
          return;
        }
        if (selectedDebtRef.current) {
          setSelectedDebtForPayments(null);
          return;
        }
        if (filterModalRef.current) {
          setIsFilterModalOpen(false);
          return;
        }
        const currentView = viewRef.current;
        if (currentView === "dashboard") {
          const now = Date.now();
          if (now - lastBackPressRef.current < 2000) {
            CapacitorApp.exitApp();
          } else {
            lastBackPressRef.current = now;
            showSnackbar("اضغط مرة أخرى للخروج", "info", 2000);
          }
        } else if (viewHistoryRef.current.length > 0) {
          const prev = viewHistoryRef.current.pop()!;
          window.location.hash = prev;
        } else {
          window.location.hash = "dashboard";
        }
      });
    };

    setupBackButton();

    return () => {
      if (backHandlerRef.current) {
        backHandlerRef.current.remove();
        backHandlerRef.current = null;
      }
      CapacitorApp.toggleBackButtonHandler({ enabled: true }).catch(() => {});
    };
  }, []);

  useEffect(() => {
    const handleOnline = async () => {
      const pending = syncQueue.getPendingCount();
      if (pending > 0) {
        setSyncingCount(pending);
        showSnackbar(`جارٍ مزامنة ${pending} دين محلي...`, "info", 5000);
        const result = await syncQueue.processQueue(supabase, user!, (synced, total) => {
          setSyncingCount(total - synced);
        });
        setSyncingCount(0);
        if (result.synced > 0) {
          showSnackbar(`تمت مزامنة ${result.synced} دين بنجاح.`, "success");
        }
        if (result.failed > 0) {
          showSnackbar(`فشلت مزامنة ${result.failed} دين.`, "error");
        }
        await fetchAllData(user!);
        // Refresh local pending debts list
        if (user) {
          const local = syncQueue.getLocalDebts(user.id);
          setLocalPendingDebts(local);
        }
      } else {
        showSnackbar("تم استعادة الاتصال بالإنترنت.", "success");
        if (user) fetchAllData(user);
      }
    };
    const handleOffline = () => {
      showSnackbar("انقطع الاتصال بالإنترنت. يتم حفظ الديون محلياً.", "info");
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [user, fetchAllData, showSnackbar]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!user) return;
    const interval = setInterval(async () => {
      if (!navigator.onLine) return;
      const pending = syncQueue.getPendingCount();
      if (pending > 0) {
        setSyncingCount(pending);
        const result = await syncQueue.processQueue(supabase, user, (synced, total) => {
          setSyncingCount(total - synced);
        });
        setSyncingCount(0);
        if (result.synced > 0) {
          await fetchAllData(user);
          const local = syncQueue.getLocalDebts(user.id);
          setLocalPendingDebts(local);
        }
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [user, fetchAllData]);

  useEffect(() => {
    if (selectedDebtForPayments) {
      const updatedDebt = debts.find(
        (d) => d.id === selectedDebtForPayments.id
      );
      if (updatedDebt) {
        const augmentedDebt = augmentedDebtList.find(
          (d) => d.id === updatedDebt.id
        );
        setSelectedDebtForPayments(augmentedDebt || null);
      } else {
        setSelectedDebtForPayments(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debts]);

  // Close PaymentModal on browser back/edge swipe instead of navigating away
  useEffect(() => {
    if (!selectedDebtForPayments) return;
    const handlePopState = () => {
      setSelectedDebtForPayments(null);
      window.history.pushState(null, '', window.location.href);
    };
    window.history.pushState(null, '', window.location.href);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [selectedDebtForPayments]);

  const createNotification = async (
    notification: Omit<Notification, "id" | "created_at" | "is_read">
  ) => {
    try {
      const { error } = await supabase.functions.invoke("create-notification", {
        body: notification,
      });
      if (error) throw error;
    } catch (e: any) {
      console.error("Error creating notification:", e);
    }
  };

  const handleSaveDebt = async (data: {
    description: string;
    phone: string;
    amount: number;
    dueDate: string;
    notes: string;
    debtDirection: "to-me" | "by-me";
  }) => {
    if (!user || !profile) {
      showSnackbar("بيانات المستخدم غير متاحة. يرجى إعادة تحميل الصفحة.", "error");
      goBack();
      return;
    }
    const { description, phone, amount, dueDate, notes, debtDirection } = data;

    // Editing an existing debt
    if (debtToEdit) {
      const saveEditLocally = () => {
        const opId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
        syncQueue.add({
          id: opId,
          type: "update_debt",
          data: { description, phone, amount, dueDate, notes, debtDirection, debtId: debtToEdit.id },
          localId: String(debtToEdit.id),
          createdAt: new Date().toISOString(),
          retryCount: 0,
        });
        offlineCache.set("debts", debts.map((d: Debt) =>
          d.id === debtToEdit.id
            ? {
                ...d,
                description,
                amount,
                due_date: dueDate,
                notes,
                debt_participants: phone
                  ? d.debt_participants.map((p: any) =>
                      p.user_id !== user.id
                        ? { ...p, external_phone_number: phone }
                        : p
                    )
                  : d.debt_participants,
              }
            : d
        ));
        setDebts((prev) =>
          prev.map((d) =>
            d.id === debtToEdit.id
              ? {
                  ...d,
                  description,
                  amount,
                  due_date: dueDate,
                  notes,
                  debt_participants: phone
                    ? d.debt_participants.map((p: any) =>
                        p.user_id !== user.id
                          ? { ...p, external_phone_number: phone }
                          : p
                      )
                    : d.debt_participants,
                }
              : d
          )
        );
        showSnackbar("تم حفظ التعديل محلياً وسيتم المزامنة تلقائياً.", "info", 4000);
        hapticFeedback.success();
        goBack();
      };

      if (!offlineCache.isOnline()) {
        saveEditLocally();
        return;
      }

      try {
        const { error } = await supabase.rpc("upsert_debt", {
          p_debt_data: {
            id: debtToEdit.id,
            description,
            amount,
            due_date: dueDate,
            notes,
          },
          p_other_party_phone: phone,
          p_debt_direction: debtDirection,
        });
        if (error) throw error;
        showSnackbar("تم تحديث الدين بنجاح.");
        hapticFeedback.success();
        await fetchAllData(user);
        goBack();
      } catch (error: any) {
        const isNetworkError = error.message?.includes("Failed to fetch") ||
          error.message?.includes("NetworkError") ||
          error.message?.includes("network") ||
          !navigator.onLine;
        if (isNetworkError) {
          saveEditLocally();
        } else {
          console.error("Error saving debt:", error);
          showSnackbar(`خطأ في حفظ الدين: ${error.message}`, "error");
        }
      }
      return;
    }

    // Save locally for later sync (shared logic for offline fallback)
    const saveLocally = () => {
      const localId = String(-Date.now());
      const opId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
      const now = new Date().toISOString();

      syncQueue.add({
        id: opId,
        type: "create_debt",
        data: { description, phone, amount, dueDate, notes, debtDirection },
        localId,
        createdAt: now,
        retryCount: 0,
      });

      const localDebt = syncQueue._toLocalDebt(
        { id: opId, type: "create_debt", data: { description, phone, amount, dueDate, notes, debtDirection }, localId, createdAt: now, retryCount: 0 },
        user.id
      );
      if (localDebt) {
        setLocalPendingDebts((prev) => [...prev, localDebt]);
      }

      showSnackbar("تم حفظ الدين محلياً وسيتم المزامنة تلقائياً عند توفر الاتصال.", "info", 4000);
      hapticFeedback.success();
      goBack();
    };

    if (!offlineCache.isOnline()) {
      saveLocally();
      return;
    }

    // Online - save directly
    try {
      const { error } = await supabase.rpc("upsert_debt", {
        p_debt_data: {
          id: null,
          description,
          amount,
          due_date: dueDate,
          notes,
        },
        p_other_party_phone: phone,
        p_debt_direction: debtDirection,
      });

      if (error) throw error;

      showSnackbar(
        debtToEdit ? "تم تحديث الدين بنجاح." : "تم إنشاء الدين بنجاح."
      );
      hapticFeedback.success();

      if (phone) {
        supabase.functions.invoke("send-invitation", {
          body: {
            phone,
            creator_name: profile?.full_name || description || "المستخدم",
            amount,
            description,
          },
        }).then(({ data, error: inviteError }) => {
          if (inviteError) {
            showSnackbar("فشل إرسال دعوة واتساب للطرف الآخر", "error");
          } else if (data?.skipped) {
            // Already registered, no need to notify
          } else {
            showSnackbar("تم إرسال دعوة واتساب للطرف الآخر بنجاح.", "success");
          }
        }).catch(() => {
          showSnackbar("فشل إرسال دعوة واتساب للطرف الآخر", "error");
        });
      }

      await fetchAllData(user);
      goBack();
    } catch (error: any) {
      const isNetworkError = error.message?.includes("Failed to fetch") ||
        error.message?.includes("NetworkError") ||
        error.message?.includes("network") ||
        !navigator.onLine;
      if (isNetworkError) {
        saveLocally();
      } else {
        console.error("Error saving debt:", error);
        showSnackbar(`خطأ في حفظ الدين: ${error.message}`, "error");
      }
    }
  };

  const handleDebtStatusChange = async (
    debtId: number,
    newStatus: Debt["status"],
    successMessage: string
  ) => {
    if (!user || !profile) return;
    const debt = debts.find((d) => d.id === debtId);
    if (!debt) return;

    if (!offlineCache.isOnline()) {
      const opId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
      syncQueue.add({
        id: opId,
        type: "change_debt_status",
        data: { debtId, newStatus },
        localId: String(debtId),
        createdAt: new Date().toISOString(),
        retryCount: 0,
      });
      offlineCache.set("debts", debts.map((d: Debt) =>
        d.id === debtId ? { ...d, status: newStatus } : d
      ));
      setDebts((prev) =>
        prev.map((d) =>
          d.id === debtId ? { ...d, status: newStatus } : d
        )
      );
      showSnackbar("تم الحفظ محلياً وسيتم المزامنة لاحقاً.", "info", 4000);
      return;
    }

    const { error } = await supabase
      .from("debts")
      .update({ status: newStatus })
      .eq("id", debtId);
    if (error) {
      const isNetworkError = error.message?.includes("Failed to fetch") ||
        error.message?.includes("NetworkError") || error.message?.includes("network") || !navigator.onLine;
      if (isNetworkError) {
        const opId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
        syncQueue.add({
          id: opId,
          type: "change_debt_status",
          data: { debtId, newStatus },
          localId: String(debtId),
          createdAt: new Date().toISOString(),
          retryCount: 0,
        });
        offlineCache.set("debts", debts.map((d: Debt) =>
          d.id === debtId ? { ...d, status: newStatus } : d
        ));
        setDebts((prev) =>
          prev.map((d) =>
            d.id === debtId ? { ...d, status: newStatus } : d
          )
        );
        showSnackbar("تم الحفظ محلياً وسيتم المزامنة لاحقاً.", "info", 4000);
      } else {
        showSnackbar(`خطأ: ${error.message}`, "error");
      }
    } else {
      showSnackbar(successMessage);
      await fetchAllData(user);
    }
  };

  const handleAcceptInvitation = (debtId: number) => {
    hapticFeedback.medium();
    handleDebtStatusChange(debtId, "active", "تم قبول الدين بنجاح.");
  };

  const handleScanViaNFC = async (debtId: number) => {
    if (!user) return;
    try {
      const available = await nfcService.isAvailable();
      if (!available) {
        showSnackbar("NFC غير متاح على هذا الجهاز", "error");
        return;
      }
      setNfcScanningDebtId(debtId);
      showSnackbar("اقرب الهاتف من الطرف الآخر...", "success");
      const stopScan = await nfcService.startScanning(
        async (data) => {
          if (data.debt_id === debtId) {
            await stopScan();
            nfcStopScanRef.current = null;
            setNfcScanningDebtId(null);
            handleAcceptInvitation(debtId);
          } else {
            showSnackbar("بيانات NFC لا تطابق هذا الدين", "error");
          }
        },
        (err) => {
          showSnackbar(err, "error");
          setNfcScanningDebtId(null);
        }
      );
      nfcStopScanRef.current = stopScan;
    } catch (err: any) {
      showSnackbar(err.message || "خطأ في NFC", "error");
      setNfcScanningDebtId(null);
    }
  };

  const handleRejectInvitation = (debtId: number) => {
    handleDebtStatusChange(debtId, "rejected", "تم رفض الدين.");
  };
  const handleArchiveDebt = (debtId: number, customMessage?: string) => {
    handleDebtStatusChange(
      debtId,
      "archived",
      customMessage || "تمت أرشفة الدين."
    );
  };
  const handleRestoreDebt = async (debtId: number) => {
    if (!user) return;
    const debt = debts.find((d) => d.id === debtId);
    if (!debt) return;

    const isShared = debt.debt_participants.some(
      (p) => p.user_id && p.user_id !== user.id
    );
    const newStatus = isShared ? "active" : "personal_active";

    await handleDebtStatusChange(debtId, newStatus, "تم استعادة الدين بنجاح.");
  };

  const handleDeleteForever = (debtId: number) => {
    setConfirmModal({
      isOpen: true,
      title: "حذف نهائي",
      body: "هل أنت متأكد من رغبتك في حذف هذا الدين نهائياً؟ لا يمكن التراجع عن هذا الإجراء.",
      onConfirm: async () => {
      if (!offlineCache.isOnline()) {
          const opId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
          syncQueue.add({
            id: opId,
            type: "delete_debt",
            data: { debtId },
            localId: String(debtId),
            createdAt: new Date().toISOString(),
            retryCount: 0,
          });
          offlineCache.set("debts", debts.filter((d: Debt) => d.id !== debtId));
          setDebts((prev) => prev.filter((d) => d.id !== debtId));
          showSnackbar("سيتم حذف الدين عند توفر الاتصال.", "info", 4000);
          hapticFeedback.heavy();
          setConfirmModal({ ...confirmModal, isOpen: false });
          return;
        }

        const { error } = await supabase
          .from("debts")
          .delete()
          .eq("id", debtId);
        if (error) {
          const isNetworkError = error.message?.includes("Failed to fetch") ||
            error.message?.includes("NetworkError") || error.message?.includes("network") || !navigator.onLine;
          if (isNetworkError) {
            const opId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
            syncQueue.add({
              id: opId,
              type: "delete_debt",
              data: { debtId },
              localId: String(debtId),
              createdAt: new Date().toISOString(),
              retryCount: 0,
            });
            offlineCache.set("debts", debts.filter((d: Debt) => d.id !== debtId));
            setDebts((prev) => prev.filter((d) => d.id !== debtId));
            showSnackbar("سيتم حذف الدين عند توفر الاتصال.", "info", 4000);
          } else {
            showSnackbar(`خطأ في الحذف: ${error.message}`, "error");
            hapticFeedback.error();
          }
        } else {
          showSnackbar("تم حذف الدين نهائياً.");
          hapticFeedback.heavy();
          if (user) await fetchAllData(user);
        }
        setConfirmModal({ ...confirmModal, isOpen: false });
      },
    });
  };

  const handleCancelDebt = async (debtId: number) => {
    try {
      const { error } = await supabase.rpc("cancel_debt", { p_debt_id: debtId });
      if (error) throw error;
      showSnackbar("تم إلغاء الدين بنجاح.");
      hapticFeedback.light();
      if (user) await fetchAllData(user);
    } catch (error: any) {
      showSnackbar(`خطأ في الإلغاء: ${error.message}`, "error");
    }
  };

  const handleResendInvitation = async (debtId: number) => {
    try {
      const { error } = await supabase.rpc("resend_invitation", { p_debt_id: debtId });
      if (error) throw error;
      showSnackbar("تمت إعادة إرسال الدعوة.");
      if (user) await fetchAllData(user);
    } catch (error: any) {
      showSnackbar(`خطأ: ${error.message}`, "error");
    }
  };

  const handleSendWhatsAppInvite = (debt: any) => {
    const { otherPartyPhone, otherPartyName, amount, description, due_date } = debt;
    if (!otherPartyPhone) {
      showSnackbar("لا يوجد رقم هاتف مسجل للطرف الآخر.", "error");
      return;
    }
    const amountText = amount ? `${formatCurrencyForWhatsapp(amount, settings)}` : "";
    const dueDateText = due_date ? formatDateForWhatsapp(due_date) : "";
    const message =
      `مرحباً ${otherPartyName || ""}! 👋\n\n` +
      `لقد قمت بإنشاء دين مشترك في تطبيق "مدير الديون":\n\n` +
      `📋 الوصف: ${description || "دين"}\n` +
      (amountText ? `💰 المبلغ: ${amountText}\n` : "") +
      (dueDateText ? `🗓️ تاريخ الاستحقاق: ${dueDateText}\n` : "") +
      `\nللتسجيل ومراجعة الدين، افتح الرابط:\nhttps://debt-manager.014tech.com\n\n` +
      `بعد التسجيل، ستظهر الديون المشتركة تلقائياً.`;

    const whatsappUrl = `https://wa.me/${otherPartyPhone.replace("+", "")}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, "_blank");
  };

  const handleSettleDebts = async (otherPartyIdentifier: string) => {
    try {
      const { error } = await supabase.rpc("settle_debts", { p_other_party_identifier: otherPartyIdentifier });
      if (error) throw error;
      showSnackbar("تمت عملية المقاصة بنجاح.");
      if (user) await fetchAllData(user);
      goBack();
    } catch (error: any) {
      showSnackbar(`خطأ في التسوية: ${error.message}`, "error");
    }
  };

  const handleAddPayment = async (
    debtId: number,
    paymentData: { amount: number; notes?: string }
  ) => {
    if (!user || !profile) return false;
    const debt = augmentedDebtList.find((d) => d.id === debtId);
    if (!debt) return false;

    const isCreditor = debt.currentUserParticipant?.role === "creditor";

    const newRemainingAmount = debt.remainingAmount - paymentData.amount;
    const isFullyPaid = newRemainingAmount < 0.001;

    const savePaymentLocally = () => {
      const opId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
      const newPayment = {
        id: -Date.now(),
        debt_id: debtId,
        payer_id: user!.id,
        created_at: new Date().toISOString(),
        amount: paymentData.amount,
        notes: paymentData.notes || null,
        status: isCreditor ? 'confirmed' : (debt.status === "personal_active" ? 'confirmed' : 'pending_confirmation'),
      };
      const updatedDebts = debts.map((d: Debt) =>
        d.id === debtId
          ? { ...d, payments: [...(d.payments || []), newPayment] }
          : d
      );
      offlineCache.set("debts", updatedDebts);
      setDebts(updatedDebts);
      syncQueue.add({
        id: opId,
        type: "add_payment",
        data: { debtId, paymentAmount: paymentData.amount, paymentNotes: paymentData.notes, paymentIsCreditor: isCreditor },
        localId: String(debtId),
        createdAt: new Date().toISOString(),
        retryCount: 0,
      });
      showSnackbar("تم حفظ الدفعة محلياً وسيتم المزامنة لاحقاً.", "info", 4000);
      hapticFeedback.medium();
    };

    if (isCreditor) {
      try {
        const { data: result, error } = await supabase.rpc("log_payment_by_creditor", {
          p_debt_id: debtId,
          p_amount: paymentData.amount,
          p_notes: paymentData.notes || null,
        });
        if (error) throw error;

        const newPayment = {
          id: result?.payment_id || -Date.now(),
          debt_id: debtId,
          payer_id: user.id,
          created_at: new Date().toISOString(),
          amount: paymentData.amount,
          notes: paymentData.notes || null,
          status: 'confirmed',
        };

        setDebts((prev: Debt[]) =>
          prev.map((d) =>
            d.id === debtId
              ? { ...d, payments: [...(d.payments || []), newPayment] }
              : d
          )
        );
        setSelectedDebtForPayments((prev: any) =>
          prev?.id === debtId
            ? { ...prev, payments: [...(prev.payments || []), newPayment] }
            : prev
        );

        if (isFullyPaid) {
          handleArchiveDebt(debtId, "تم تسجيل الدفعة وأرشفة الدين بالكامل.");
        } else {
          showSnackbar("تم تسجيل الدفعة المستلمة بنجاح.");
          hapticFeedback.medium();
        }
        return true;
      } catch (error: any) {
        const isNetworkError = error.message?.includes("Failed to fetch") ||
          error.message?.includes("NetworkError") ||
          error.message?.includes("network") ||
          !navigator.onLine;
        if (isNetworkError) {
          savePaymentLocally();
          return true;
        }
        showSnackbar(`خطأ في تسجيل الدفعة: ${error.message}`, "error");
        return false;
      }
    } else {
      try {
        const { data: result, error } = await supabase
          .rpc("add_payment", {
            p_debt_id: debtId,
            p_amount: paymentData.amount,
            p_notes: paymentData.notes || null,
          });

        if (error) throw error;

        const isPersonal = debt.status === "personal_active";
        const newStatus = isPersonal ? 'confirmed' : 'pending_confirmation';
        const newPayment = {
          id: result?.payment_id || -Date.now(),
          debt_id: debtId,
          payer_id: user.id,
          created_at: new Date().toISOString(),
          amount: paymentData.amount,
          notes: paymentData.notes || null,
          status: newStatus,
        };

        setDebts((prev: Debt[]) =>
          prev.map((d) =>
            d.id === debtId
              ? { ...d, payments: [...(d.payments || []), newPayment] }
              : d
          )
        );
        setSelectedDebtForPayments((prev: any) =>
          prev?.id === debtId
            ? { ...prev, payments: [...(prev.payments || []), newPayment] }
            : prev
        );

        if (isPersonal && isFullyPaid) {
          handleDebtStatusChange(
            debtId,
            "archived",
            "تمت إضافة الدفعة وأرشفة الدين بالكامل."
          );
        } else {
          if (!isPersonal) {
            const creditor = debt.debt_participants.find(
              (p: any) => p.role === "creditor"
            );
            const paymentId = newPayment.id;
            if (creditor && creditor.user_id) {
              createNotification({
                user_id: creditor.user_id,
                title: "دفعة جديدة بانتظار التأكيد",
                message: `قام ${
                  profile?.full_name || "المدين"
                } بإضافة دفعة جديدة بخصوص "${debt.description}".`,
                type: "payment_confirmation_request",
                related_debt_id: debtId,
                related_payment_id: paymentId,
              });
            }
          }
          showSnackbar(
            isPersonal
              ? "تمت إضافة الدفعة بنجاح."
              : "تمت إضافة الدفعة، وهي الآن بانتظار تأكيد الدائن."
          );
          hapticFeedback.medium();
        }
        return true;
      } catch (error: any) {
        const isNetworkError = error.message?.includes("Failed to fetch") ||
          error.message?.includes("NetworkError") ||
          error.message?.includes("network") ||
          !navigator.onLine;
        if (isNetworkError) {
          savePaymentLocally();
          return true;
        }
        showSnackbar(`خطأ في إضافة الدفعة: ${error.message}`, "error");
        hapticFeedback.error();
        return false;
      }
    }
  };

  const handleConfirmPayment = async (
    paymentId: number,
    debtId: number,
    notificationId?: string
  ) => {
    if (!user) return;

    const debt = augmentedDebtList.find((d) => d.id === debtId);
    const payment = debt?.payments.find((p: Payment) => p.id === paymentId);

    if (!debt || !payment) {
      showSnackbar("لم يتم العثور على الدين أو الدفعة.", "error");
      return;
    }

    const { error } = await supabase
      .from("payments")
      .update({ status: "confirmed" })
      .eq("id", paymentId);

    if (error) {
      showSnackbar(`خطأ: ${error.message}`, "error");
      return;
    }

    hapticFeedback.medium();

    if (notificationId) {
      await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notificationId);
    }

    // Recalculate remaining amount after this payment is confirmed
    const totalPaidAfterConfirmation = debt.totalPaid + payment.amount;
    const newRemainingAmount = debt.amount - totalPaidAfterConfirmation;

    if (newRemainingAmount < 0.001) {
      handleDebtStatusChange(
        debtId,
        "archived",
        "تم تأكيد الدفعة وأرشفة الدين بالكامل."
      );
    } else {
      showSnackbar("تم تأكيد الدفعة.");
      await fetchAllData(user);
    }
  };

  const handleForgiveDebt = async (debtId: number) => {
    if (!user) return;
    try {
      const { error } = await supabase.rpc("forgive_debt", { p_debt_id: debtId });
      if (error) throw error;
      showSnackbar("تم إسقاط الدين بنجاح وأرشفته.");
      hapticFeedback.heavy();
      await fetchAllData(user);
      setSelectedDebtForPayments(null);
    } catch (error: any) {
      showSnackbar(`خطأ: ${error.message}`, "error");
    }
  };

  const handleReduceDebtAmount = async (
    debtId: number,
    reductionAmount: number
  ) => {
    if (!user) return;
    try {
      const { error } = await supabase.rpc("reduce_debt_amount", {
        p_debt_id: debtId,
        p_reduction_amount: reductionAmount,
      });
      if (error) throw error;
      showSnackbar("تم تخفيض مبلغ الدين بنجاح.");
      await fetchAllData(user);
    } catch (error: any) {
      showSnackbar(`خطأ: ${error.message}`, "error");
    }
  };

  const handleWhatsAppReminder = (debt: any) => {
    const {
      otherPartyPhone,
      otherPartyName,
      remainingAmount,
      due_date,
      created_at,
      amount,
      totalPaid,
    } = debt;
    if (!otherPartyPhone) {
      showSnackbar("لا يوجد رقم هاتف مسجل لهذا الطرف.", "error");
      return;
    }
    const message = settings.whatsappReminderTemplate
      .replace(/{otherPartyName}/g, otherPartyName || debt.description)
      .replace(/{debtDescription}/g, debt.description)
      .replace(/{dueDate}/g, formatDateForWhatsapp(due_date))
      .replace(/{creationDate}/g, formatDateForWhatsapp(created_at))
      .replace(
        /{remainingAmount}/g,
        formatCurrencyForWhatsapp(remainingAmount, settings)
      )
      .replace(/{amount}/g, formatCurrencyForWhatsapp(amount, settings))
      .replace(/{totalPaid}/g, formatCurrencyForWhatsapp(totalPaid, settings));

    const whatsappUrl = `https://wa.me/${otherPartyPhone.replace(
      "+",
      ""
    )}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, "_blank");
  };

  const handleImportData = (data: { debts: Debt[]; settings: Settings }) => {
    if (!user) return;

    setConfirmModal({
      isOpen: true,
      title: "تأكيد الاستيراد",
      body: "هل أنت متأكد؟ سيؤدي هذا إلى حذف جميع ديونك الحالية واستبدالها بالبيانات الموجودة في الملف. لا يمكن التراجع عن هذا الإجراء.",
      onConfirm: async () => {
        setConfirmModal({ ...confirmModal, isOpen: false });
        setLoading(true);
        try {
          const { error: deleteError } = await supabase.rpc(
            "delete_user_debts"
          );
          if (deleteError)
            throw new Error(`فشل حذف البيانات القديمة: ${deleteError.message}`);

          const { debts: importedDebts, settings: importedSettings } = data;

          const debtsToInsert = importedDebts.map(
            ({ id, payments, debt_participants, ...rest }) => ({
              ...rest,
              creator_id: user.id,
            })
          );
          const { data: newDebts, error: debtInsertError } = await supabase
            .from("debts")
            .insert(debtsToInsert)
            .select();
          if (debtInsertError)
            throw new Error(`فشل استيراد الديون: ${debtInsertError.message}`);

          const participantsToInsert: any[] = [];
          const paymentsToInsert: any[] = [];

          newDebts.forEach((newDebt, index) => {
            const originalDebt = importedDebts[index];
            originalDebt.debt_participants.forEach((p) => {
              participantsToInsert.push({
                ...p,
                id: undefined,
                debt_id: newDebt.id,
              });
            });
            originalDebt.payments.forEach((p) => {
              paymentsToInsert.push({
                ...p,
                id: undefined,
                debt_id: newDebt.id,
              });
            });
          });

          if (participantsToInsert.length > 0) {
            const { error: pError } = await supabase
              .from("debt_participants")
              .insert(participantsToInsert);
            if (pError)
              throw new Error(`فشل استيراد المشاركين: ${pError.message}`);
          }
          if (paymentsToInsert.length > 0) {
            const { error: payError } = await supabase
              .from("payments")
              .insert(paymentsToInsert);
            if (payError)
              throw new Error(`فشل استيراد الدفعات: ${payError.message}`);
          }

          setSettings(importedSettings);
          showSnackbar("تم استيراد البيانات بنجاح!");
        } catch (error: any) {
          showSnackbar(`حدث خطأ أثناء الاستيراد: ${error.message}`, "error");
        } finally {
          await fetchAllData(user); // Refetch all data from DB
          setLoading(false);
        }
      },
    });
  };

  const augmentedDebtList = useMemo(() => {
    if (!user) return [];
    // Prepend local pending debts to server debts
    const localAugmented = localPendingDebts.map((d) => {
      const currentUserParticipant = d.debt_participants.find(
        (p) => p.user_id === user.id
      );
      const otherParticipant = d.debt_participants.find(
        (p) => p.user_id !== user.id
      );
      const type =
        currentUserParticipant?.role === "creditor" ? "to-me" : "by-me";
      const isShared = !!otherParticipant?.user_id;
      const otherPartyName =
        otherParticipant?.profiles?.full_name || d.description;
      const otherPartyPhone =
        otherParticipant?.profiles?.phone ||
        otherParticipant?.external_phone_number;
      const totalPaid = 0;
      const remainingAmount = d.amount;
      const progressPercentage = 0;
      const { days, isOverdue } = getDaysUntilDue(d.due_date);
      const isCreator = true;
      const isEditable = false;
      const isArchivable = false;
      const canBeCanceled = false;
      const canBeResent = false;
      return {
        ...d,
        type,
        isShared,
        otherPartyName,
        otherPartyPhone,
        totalPaid,
        remainingAmount,
        progressPercentage,
        days,
        isOverdue,
        isCreator,
        isEditable,
        isArchivable,
        canBeCanceled,
        canBeResent,
        currentUserParticipant,
      };
    });
    const serverAugmented = debts.map((d) => {
      const currentUserParticipant = d.debt_participants.find(
        (p) => p.user_id === user.id
      );
      const otherParticipant = d.debt_participants.find(
        (p) => p.user_id !== user.id
      );

      const type =
        currentUserParticipant?.role === "creditor" ? "to-me" : "by-me";
      const isShared = !!otherParticipant?.user_id;

      const otherPartyName =
        otherParticipant?.profiles?.full_name || d.description;
      const otherPartyPhone =
        otherParticipant?.profiles?.phone ||
        otherParticipant?.external_phone_number;

      const totalPaid = d.payments
        .filter((p) => p.status === "confirmed")
        .reduce((sum, p) => sum + p.amount, 0);
      const remainingAmount = d.amount - totalPaid;
      const progressPercentage =
        d.amount > 0 ? (totalPaid / d.amount) * 100 : 100;

      const { days, isOverdue } = getDaysUntilDue(d.due_date);
      const isCreator = d.creator_id === user.id;

      const isEditable =
        isCreator &&
        ["personal_active", "pending_acceptance", "rejected"].includes(
          d.status
        );
      const isArchivable =
        remainingAmount <= 0 &&
        d.status !== "archived" &&
        ["personal_active", "active", "settled"].includes(d.status);
      const canBeCanceled = isCreator && d.status === "pending_acceptance";
      const canBeResent = isCreator && d.status === "rejected";

      return {
        ...d,
        type,
        isShared,
        otherPartyName,
        otherPartyPhone,
        totalPaid,
        remainingAmount,
        progressPercentage,
        days,
        isOverdue,
        isCreator,
        isEditable,
        isArchivable,
        canBeCanceled,
        canBeResent,
        currentUserParticipant,
      };
    });
    return [...localAugmented, ...serverAugmented];
  }, [debts, localPendingDebts, user]);

  const filteredAndSortedDebts = useMemo(() => {
    const activeDebts = augmentedDebtList.filter(
      (d) => d.status !== "archived"
    );

    const filtered = activeDebts.filter((d) => {
      const isMyDebt =
        (activeTab === "to-me" && d.type === "to-me") ||
        (activeTab === "by-me" && d.type === "by-me");
      if (!isMyDebt) return false;

      const matchesSearch =
        searchTerm === "" ||
        d.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (d.otherPartyName &&
          d.otherPartyName.toLowerCase().includes(searchTerm.toLowerCase()));
      if (!matchesSearch) return false;

      const { statuses, dueDateStart, dueDateEnd, amountMin, amountMax } =
        filters;

      // Status filter
      if (statuses.length > 0) {
        const debtConditions: { [key in DebtFilterStatus]: boolean } = {
          personal_active: d.status === "personal_active",
          active: d.status === "active",
          pending_acceptance: d.status === "pending_acceptance",
          rejected: d.status === "rejected",
          settled: d.status === "settled" || d.remainingAmount <= 0,
          archived: d.status === "archived", // This won't be hit due to pre-filter, but good for completeness
          has_pending_payments: d.payments.some(
            (p: Payment) => p.status === "pending_confirmation"
          ),
          partially_paid: d.totalPaid > 0 && d.remainingAmount > 0,
          unpaid: d.totalPaid === 0 && d.remainingAmount > 0,
        };
        if (!statuses.some((s) => debtConditions[s])) {
          return false;
        }
      }

      // Due date filter
      if (dueDateStart && new Date(d.due_date) < new Date(dueDateStart)) {
        return false;
      }
      if (dueDateEnd) {
        const endDate = new Date(dueDateEnd);
        endDate.setHours(23, 59, 59, 999); // Include the whole end day
        if (new Date(d.due_date) > endDate) return false;
      }

      // Amount filter
      const min = parseFloat(amountMin);
      const max = parseFloat(amountMax);
      if (!isNaN(min) && d.remainingAmount < min) {
        return false;
      }
      if (!isNaN(max) && d.remainingAmount > max) {
        return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "due-date-asc":
          return (
            new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
          );
        case "due-date-desc":
          return (
            new Date(b.due_date).getTime() - new Date(a.due_date).getTime()
          );
        case "amount-desc":
          return b.remainingAmount - a.remainingAmount;
        case "amount-asc":
          return a.remainingAmount - b.remainingAmount;
        case "creation-date-desc":
          return (
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
        default:
          return 0;
      }
    });
  }, [augmentedDebtList, activeTab, searchTerm, filters, sortBy]);

  const summaryData = useMemo(
    () => ({
      totalOwedByMe: augmentedDebtList
        .filter((d) => d.type === "by-me" && d.status !== "archived")
        .reduce((sum, d) => sum + d.remainingAmount, 0),
      totalOwedToMe: augmentedDebtList
        .filter((d) => d.type === "to-me" && d.status !== "archived")
        .reduce((sum, d) => sum + d.remainingAmount, 0),
      activeDebtsCount: augmentedDebtList.filter(
        (d) => d.status === "active" || d.status === "personal_active"
      ).length,
      overdueDebtsCount: augmentedDebtList.filter(
        (d) => d.isOverdue && d.remainingAmount > 0 && d.status !== "archived"
      ).length,
    }),
    [augmentedDebtList]
  );

  const archivedDebts = useMemo(
    () => debts.filter((d) => d.status === "archived"),
    [debts]
  );
  const pendingInvitations = useMemo(
    () =>
      debts.filter(
        (d) => d.status === "pending_acceptance" && d.creator_id !== user?.id
      ),
    [debts, user]
  );
  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.statuses.length > 0) count++;
    if (filters.dueDateStart || filters.dueDateEnd) count++;
    if (filters.amountMin || filters.amountMax) count++;
    return count;
  }, [filters]);

  const renderView = () => {
    switch (view) {
      case "debt_form":
        return (
          <DebtModal
            onGoBack={() => { goBack(); }}
            onSave={(data) => { handleSaveDebt(data); }}
            debtToEdit={debtToEdit}
            scannedProfile={scannedProfile}
          />
        );
      case "profile":
        return (
          <PullToRefresh onRefresh={() => { if (user) fetchAllData(user); }}>
            <ProfileModal
              onGoBack={goBack}
              profile={profile}
              onScanProfile={(data) => {
                setScannedProfile(data);
                setDebtToEdit(null);
                navigateTo('debt_form');
              }}
              onSave={async (updates) => {
                if (!user) {
                  throw new Error("المستخدم غير مسجل دخوله.");
                }

                const { email, ...profileUpdates } = updates;

                if (email && user.email !== email) {
                  const { error: emailError } = await supabase.auth.updateUser({
                    email,
                  });
                  if (emailError) {
                    throw new Error(
                      `خطأ في تحديث البريد الإلكتروني: ${emailError.message}`
                    );
                  }
                }

                const { error: profileError } = await supabase
                  .from("profiles")
                  .update(profileUpdates)
                  .eq("id", user.id);

                if (profileError) {
                  throw new Error(profileError.message);
                }

                if (profileUpdates.phone) {
                  supabase.functions.invoke("link-pending-debts", {
                    body: {
                      record: {
                        id: user.id,
                        phone: profileUpdates.phone,
                        user_metadata: { full_name: profileUpdates.full_name || undefined },
                      },
                    },
                  }).then(({ error: linkError }) => {
                    if (linkError) console.error("Failed to link pending debts:", linkError);
                  });
                }

                await fetchAllData(user);
              }}
            />
          </PullToRefresh>
        );
      case "settings":
        return (
          <PullToRefresh onRefresh={() => { if (user) fetchAllData(user); }}>
            <SettingsModal
              onGoBack={goBack}
              settings={settings}
              onSave={setSettings}
              onImport={handleImportData}
              allData={{ debts: debts, settings, profile: profile as Profile }}
              onDeleteAll={() => {}}
            />
          </PullToRefresh>
        );
      case "notifications":
        return (
          <PullToRefresh onRefresh={() => { if (user) fetchAllData(user); }}>
            <NotificationsPage
              notifications={notifications}
              onGoBack={goBack}
              onMarkAsRead={async (ids) => {
                if (!user) return;
                await supabase
                  .from("notifications")
                  .update({ is_read: true })
                  .in("id", ids);
                await fetchAllData(user);
              }}
              onConfirmPayment={async (debtId, paymentId, notificationId) => {
                await handleConfirmPayment(paymentId, debtId, notificationId);
              }}
              onNotificationClick={() => {}}
            />
          </PullToRefresh>
        );
      case "settlement":
        return (
          <PullToRefresh onRefresh={() => { if (user) fetchAllData(user); }}>
            <SettlementPage
              debts={augmentedDebtList}
              onGoBack={goBack}
              onSettle={handleSettleDebts}
              settings={settings}
            />
          </PullToRefresh>
        );
      default:
        return (
          <PullToRefresh onRefresh={() => { if (user) fetchAllData(user); }}>
            <div className="container mx-auto p-4 max-w-4xl space-y-6">
            <SummaryCards data={summaryData} settings={settings} />
            <PendingInvitations
              invitations={pendingInvitations}
              settings={settings}
              onAccept={handleAcceptInvitation}
              onReject={handleRejectInvitation}
            />

            {nfcScanningDebtId && (
              <div className="card p-3 rounded-lg bg-teal-50 dark:bg-teal-900/20 border-l-4 border-teal-500 animate-fade-in flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
                  <span className="text-sm font-medium text-teal-700 dark:text-teal-300">بانتظار القرب من هاتف الطرف الآخر...</span>
                </div>
                <button onClick={async () => {
                  if (nfcStopScanRef.current) {
                    await nfcStopScanRef.current();
                    nfcStopScanRef.current = null;
                  }
                  setNfcScanningDebtId(null);
                  showSnackbar('تم إلغاء مسح NFC', 'success');
                }} className="text-xs font-semibold text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300">
                  إلغاء
                </button>
              </div>
            )}

            <div className="card p-4 rounded-lg sticky top-[80px] z-20">
              <FilterControls
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                sortBy={sortBy}
                setSortBy={setSortBy}
                onOpenSettlementPage={() => navigateTo("settlement")}
                onOpenFilterModal={() => setIsFilterModalOpen(true)}
                activeFilterCount={activeFilterCount}
              />
            </div>

            {(syncingCount > 0 || localPendingDebts.length > 0) && (
              <div className="card p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500">
                <div className="flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-300">
                  {syncingCount > 0 ? (
                    <>
                      <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      جاري مزامنة {syncingCount} دين...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {localPendingDebts.length} دين {localPendingDebts.length === 1 ? 'محلي' : 'ديون محلية'} في انتظار المزامنة
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="card p-4 rounded-lg">
              {lastUpdatedAt && (
                <div className="text-xs text-gray-500 dark:text-gray-500 text-center mb-3 transition-colors duration-300">
                  آخر تحديث: {(() => {
                    const diff = now - lastUpdatedAt.getTime();
                    const secs = Math.floor(diff / 1000);
                    if (secs < 60) return `منذ ${secs} ثانية`;
                    const mins = Math.floor(secs / 60);
                    if (mins < 60) return `منذ ${mins} دقيقة`;
                    const hours = Math.floor(mins / 60);
                    return `منذ ${hours} ساعة`;
                  })()}
                </div>
              )}
              <div className="mb-4">
                <div className="tabs-container max-w-sm mx-auto">
                  <button
                    onClick={() => setActiveTab("to-me")}
                    className={`tab-btn ${
                      activeTab === "to-me" ? "active" : ""
                    }`}
                  >
                    ديون لك
                  </button>
                  <button
                    onClick={() => setActiveTab("by-me")}
                    className={`tab-btn ${
                      activeTab === "by-me" ? "active" : ""
                    }`}
                  >
                    ديون عليك
                  </button>
                </div>
              </div>

              {session && (
                <DebtList
                  debts={filteredAndSortedDebts}
                  session={session}
                  settings={settings}
                  onEdit={(debt) => {
                    setDebtToEdit(debt);
                    navigateTo("debt_form");
                  }}
                  onArchive={(debtId) => handleArchiveDebt(debtId)}
                  onPayments={(debt) => setSelectedDebtForPayments(debt)}
                  onWhatsAppReminder={handleWhatsAppReminder}
                  onCancel={handleCancelDebt}
                  onResend={handleResendInvitation}
                  onSendWhatsAppInvite={handleSendWhatsAppInvite}
                  onAcceptViaNFC={async (debtId) => {
                    if (!user) return;
                    try {
                      const available = await nfcService.isAvailable();
                      if (!available) {
                        showSnackbar('NFC غير متاح على هذا الجهاز', 'error');
                        return;
                      }
                      await nfcService.shareDebtConfirmation(debtId);
                      handleAcceptInvitation(debtId);
                    } catch (err: any) {
                      showSnackbar(err.message || 'خطأ في NFC', 'error');
                    }
                  }}
                  onScanViaNFC={handleScanViaNFC}
                  sentinelRef={sentinelRef}
                  loadingMore={loadingMore}
                />
              )}
            </div>

            <ArchivedDebts
              debts={archivedDebts}
              settings={settings}
              onRestore={handleRestoreDebt}
              onDelete={handleDeleteForever}
              onPayments={(debt: any) => setSelectedDebtForPayments(debt)}
            />
          </div>
          </PullToRefresh>
        );
    }
  };

  if (connectionError && !profile && debts.length === 0 && localPendingDebts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-screen p-8 text-center">
        <svg className="w-16 h-16 text-amber-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18.364 5.636a9 9 0 11-12.728 0M12 2v4M6 6l2 2m8-2l-2 2m-6 8h8" />
        </svg>
        <h2 className="text-xl font-bold mb-2">لا يوجد اتصال</h2>
        <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-sm">
          لا توجد بيانات محفوظة مسبقاً. يرجى الاتصال بالإنترنت لاستخدام التطبيق لأول مرة.
        </p>
        <button
          onClick={() => { if (user) fetchAllData(user); }}
          className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  if (loading && !profile && !connectionError) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-xl font-semibold">جاري تحميل بياناتك...</div>
      </div>
    );
  }

  return (
    <div>
      {connectionError && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800 p-2 text-center text-sm text-amber-700 dark:text-amber-300 flex items-center justify-center gap-2 flex-wrap">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>وضع عدم الاتصال - البيانات من التخزين المحلي</span>
          <button onClick={() => { if (user) fetchAllData(user); }} className="underline font-semibold hover:text-amber-900 dark:hover:text-amber-100 whitespace-nowrap">
            إعادة المحاولة
          </button>
        </div>
      )}
      {showPhoneReminder && profile && !profile.phone && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border-b border-blue-200 dark:border-blue-800 p-2 text-center text-sm text-blue-700 dark:text-blue-300 flex items-center justify-center gap-2 flex-wrap">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
          </svg>
          <span>رقم الهاتف غير مضاف. أضفه من الملف الشخصي لتتمكن من استقبال الديون المشتركة.</span>
          <button onClick={() => { navigateTo("profile"); setShowPhoneReminder(false); }} className="underline font-semibold hover:text-blue-900 dark:hover:text-blue-100 whitespace-nowrap">
            إضافة رقم الهاتف
          </button>
          <button onClick={() => setShowPhoneReminder(false)} className="text-blue-600 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-100">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
      <Header
        profile={profile}
        unreadNotificationsCount={unreadNotificationsCount}
        onProfileClick={() => navigateTo("profile")}
        onSettingsClick={() => navigateTo("settings")}
        onNotificationsClick={() => setIsNotificationPanelOpen((prev) => !prev)}
      />
      {isNotificationPanelOpen && (
        <NotificationPanel
          notifications={notifications}
          onClose={() => setIsNotificationPanelOpen(false)}
          onViewAll={() => {
            navigateTo("notifications");
            setIsNotificationPanelOpen(false);
          }}
          onMarkAsRead={async (id) => {
            if (!user) return;
            await supabase
              .from("notifications")
              .update({ is_read: true })
              .eq("id", id);
            await fetchAllData(user);
          }}
          onNotificationClick={() => {}}
        />
      )}

      <main className="pb-20">{renderView()}</main>

      {view === "dashboard" && <FAB onClick={() => navigateTo("debt_form")} />}

      <FilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        currentFilters={filters}
        onApplyFilters={setFilters}
      />

      {selectedDebtForPayments && (
        <PaymentModal
          isOpen={!!selectedDebtForPayments}
          onClose={() => setSelectedDebtForPayments(null)}
          debt={selectedDebtForPayments}
          session={session as Session}
          settings={settings}
          onAddPayment={handleAddPayment}
          onConfirmPayment={handleConfirmPayment}
          onDeletePayment={() => {}}
          onForgiveDebt={handleForgiveDebt}
          onReduceDebt={handleReduceDebtAmount}
        />
      )}

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        body={confirmModal.body}
      />

      {snackbar && <Snackbar message={snackbar.message} type={snackbar.type} />}
    </div>
  );
};

export default MainApp;
