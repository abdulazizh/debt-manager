import { LocalNotifications, LocalNotificationSchema } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { ReminderPreferences } from '../types';
import { Debt } from '../types';

export interface DueDateNotificationData {
  type: 'due_reminder' | 'overdue_reminder' | 'due_today';
  debtId: number;
  debtDescription: string;
  amount: number;
  dueDate: string;
  daysUntilDue: number;
}

/**
 * Request permission for local notifications
 */
/**
 * Create notification channel for Android
 */
export async function createNotificationChannel(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  await LocalNotifications.createChannel({
    id: 'debt_reminders',
    name: 'تذكيرات الديون',
    description: 'تذكيرات للديون المستحقة والقادمة',
    importance: 4,
    visibility: 1,
    sound: 'default',
    vibration: true,
    lights: true,
  });
}

export async function requestLocalNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  
  const permStatus = await LocalNotifications.checkPermissions();
  if (permStatus.display === 'prompt') {
    const result = await LocalNotifications.requestPermissions();
    return result.display === 'granted';
  }
  return permStatus.display === 'granted';
}

/**
 * Initialize local notifications
 */
export async function initializeLocalNotifications(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  await LocalNotifications.register();
}

/**
 * Schedule a reminder for a debt
 */
export async function scheduleDebtReminder(
  debt: {
    id: number;
    description: string;
    amount: number;
    due_date: string;
    status: string;
  },
  reminderType: 'upcoming' | 'due_today' | 'overdue',
  daysUntilDue: number,
  reminderTime: string = '09:00'
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  const [hours, minutes] = reminderTime.split(':').map(Number);
  
  // Calculate the reminder date
  const dueDate = new Date(debt.due_date);
  let reminderDate: Date;

  if (daysUntilDue === 0) {
    // Due today - schedule for today at reminder time
    reminderDate = new Date();
    reminderDate.setHours(0, 0, 0, 0);
  } else if (reminderType === 'overdue') {
    // Overdue - schedule for today at reminder time
    reminderDate = new Date();
    reminderDate.setHours(0, 0, 0, 0);
  } else {
    // Upcoming - schedule daysBeforeDue days before due date
    const dueDate = new Date(debt.due_date);
    reminderDate = new Date(dueDate);
    reminderDate.setDate(dueDate.getDate() - daysUntilDue);
  }

  // Set the reminder time
  reminderDate.setHours(reminderTime.split(':')[0], reminderTime.split(':')[1], 0, 0);

  // Don't schedule if the time has already passed
  if (reminderDate < new Date()) return;

  const notification: LocalNotificationSchema = {
    title: getNotificationTitle(debt.description, reminderType),
    body: getNotificationBody(debt.description, debt.amount, reminderType),
    id: debt.id + (reminderType === 'overdue' ? 10000 : reminderType === 'due_today' ? 20000 : 30000),
    schedule: { at: reminderDate },
    extra: {
      type: 'due_reminder',
      debtId: debt.id.toString(),
      debtDescription: debt.description,
      amount: debt.amount.toString(),
      dueDate: debt.due_date,
      reminderType: 'due_reminder',
    },
  };

  await LocalNotifications.schedule({
    notifications: [notification],
  });
}

/**
 * Cancel a scheduled reminder for a debt
 */
export async function cancelDebtReminder(debtId: number): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  await LocalNotifications.cancel({
    notifications: [
      { id: debtId + 10000 }, // overdue
      { id: debtId + 20000 }, // due today
      { id: debtId + 30000 }, // upcoming
    ],
  });
}

/**
 * Schedule all reminders for all debts based on user preferences
 */
export async function scheduleAllDebtReminders(
  debts: any[],
  preferences: {
    enabled: boolean;
    daysBeforeDue: number;
    remindOnDueDate: boolean;
    includeOverdue: boolean;
    reminderTime: string;
  }
): Promise<void> {
  if (!preferences.enabled) return;

  for (const debt of debts) {
    // Skip settled/archived debts
    if (debt.status === 'settled' || debt.status === 'archived') continue;
    if (!debt.due_date) continue;

    // Cancel existing reminders for this debt
    await cancelDebtReminder(debt.id);

    const dueDate = new Date(debt.due_date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    dueDate.setHours(0, 0, 0, 0);

    const diffTime = dueDate.getTime() - today.getTime();
    const daysUntilDue = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // Overdue
    if (daysUntilDue < 0 && true) {
      await scheduleDebtReminder(
        { id: debt.id, description: debt.description, amount: debt.amount, due_date: debt.due_date, status: debt.status },
        'overdue',
        daysUntilDue,
        '09:00'
      );
    }
    // Due today
    else if (daysUntilDue === 0 && true) {
      await scheduleDebtReminder(
        { id: debt.id, description: debt.description, amount: debt.amount, due_date: debt.due_date, status: debt.status },
        'due_today',
        0,
        '09:00'
      );
    }
    // Upcoming - schedule based on daysBeforeDue
    else if (daysUntilDue > 0 && daysUntilDue <= 7) {
      await scheduleDebtReminder(
        { id: debt.id, description: debt.description, amount: debt.amount, due_date: debt.due_date, status: debt.status },
        'upcoming',
        daysUntilDue,
        '09:00'
      );
    }
  }
}

/**
 * Cancel all scheduled reminders
 */
export async function cancelAllReminders(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  await LocalNotifications.cancel({ notifications: [] });
}

/**
 * Get notification title based on reminder type
 */
function getNotificationTitle(description: string, type: 'upcoming' | 'due_today' | 'overdue'): string {
  switch (type) {
    case 'overdue':
      return '⚠️ دين متأخر';
    case 'due_today':
      return '📅 مستحق اليوم';
    case 'upcoming':
      return '🔔 تذكير بدين قادم';
    default:
      return 'تذكير بدين';
  }
}

/**
 * Get notification body based on reminder type
 */
function getNotificationBody(description: string, amount: number, type: 'upcoming' | 'due_today' | 'overdue'): string {
  const formattedAmount = new Intl.NumberFormat('ar-EG').format(amount);
  switch (type) {
    case 'overdue':
      return `الدين "${description}" متأخر! المبلغ: ${amount.toLocaleString('ar-EG')} د.ع.`;
    case 'due_today':
      return `الدين "${description}" مستحق اليوم! المبلغ: ${amount.toLocaleString('ar-EG')} د.ع.`;
    case 'upcoming':
      return `تذكير: الدين "${description}" مستحق قريباً. المبلغ: ${amount.toLocaleString('ar-EG')} د.ع.`;
    default:
      return `تذكير: الدين "${description}" - المبلغ: ${amount.toLocaleString('ar-EG')} د.ع.`;
  }
}

/**
 * Check and schedule reminders for all debts
 */
export async function checkAndScheduleReminders(
  debts: any[],
  preferences: {
    enabled: boolean;
    daysBeforeDue: number;
    remindOnDueDate: boolean;
    includeOverdue: boolean;
    reminderTime: string;
  }
): Promise<void> {
  await scheduleAllDebtReminders(
    debts,
    {
      enabled: preferences.enabled,
      daysBeforeDue: preferences.daysBeforeDue,
      remindOnDueDate: preferences.remindOnDueDate,
      includeOverdue: preferences.includeOverdue,
      reminderTime: preferences.time,
    }
  );
}