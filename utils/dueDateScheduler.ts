import { Capacitor } from '@capacitor/core';
import { supabase } from '../supabaseClient';
import { Debt, Settings, DebtStatus } from '../types';
import { getDaysUntilDue, formatDate, formatCurrency } from './helpers';
import { scheduleDebtReminder, cancelDebtReminder, cancelAllReminders, createNotificationChannel, initializeLocalNotifications } from './localNotifications';

interface DueDebt {
  debt: any;
  daysUntilDue: number;
  isOverdue: boolean;
}

/**
 * Check debts and return those that need reminders
 */
export function checkDueDebts(debts: any[], settings: any): Array<{ debt: any; daysUntilDue: number; isOverdue: boolean; reminderType: 'upcoming' | 'due_today' | 'overdue' }> {
  const activeStatuses: string[] = ['active', 'personal_active'];
  const reminderDays = [3, 1, 0]; // 3 days before, 1 day before, on due date
  
  return debts
    .filter(debt => {
      // Only check active debts
      if (!activeStatuses.includes(debt.status)) return false;
      if (!debt.due_date) return false;
      return true;
    })
    .map(debt => {
      const { days, isOverdue } = getDaysUntilDue(debt.due_date);
      return { debt, daysUntilDue: days, isOverdue };
    })
    .filter(({ daysUntilDue, isOverdue }) => {
      // Check if we should remind based on preferences
      // For now, remind for: 3 days before, 1 day before, on due date, and overdue
      if (isOverdue) return true;
      if (reminderDays.includes(daysUntilDue)) return true;
      return false;
    })
    .map(({ debt, daysUntilDue, isOverdue }) => {
      let reminderType: 'upcoming' | 'due_today' | 'overdue' = 'upcoming';
      if (debt.isOverdue) reminderType = 'overdue';
      else if (debt.daysUntilDue === 0) reminderType = 'due_today';
      return { debt, daysUntilDue, isOverdue, reminderType };
    });
}

/**
 * Get reminder message based on type
 */
export function getReminderMessage(
  debt: any,
  daysUntilDue: number,
  isOverdue: boolean,
  settings: any
): { title: string; body: string } {
  const { formatCurrency, formatDate } = require('./helpers');
  const currency = settings?.currency || 'د.ع';
  const amount = formatCurrency(debt.amount, { currency, showDecimals: false });
  const dueDate = formatDate(debt.due_date);
  const remaining = formatCurrency(debt.remainingAmount || debt.amount, { currency, showDecimals: false });
  
  const template = getReminderTemplate(debt, daysUntilDue, isOverdue, {
    amount,
    dueDate,
    remaining,
    description: debt.description,
    currency,
  });

  return template;
}

function getReminderTemplate(debt: any, daysUntilDue: number, isOverdue: boolean, data: any): { title: string; body: string } {
  const { amount, dueDate, remaining, description, currency } = data;
  
  if (isOverdue) {
    return {
      title: '⚠️ دين متأخر',
      body: `الدين "${debt.description}" مستحق منذ ${Math.abs(debt.daysUntilDue)} يوم. المبلغ المتبقي: ${data.remaining}`,
    };
  }
  
  if (debt.daysUntilDue === 0) {
    return {
      title: '📅 دين مستحق اليوم',
      body: `الدين "${debt.description}" مستحق الدفع اليوم. المبلغ: ${debt.amount}`,
    };
  }
  
  if (debt.daysUntilDue === 1) {
    return {
      title: '🔔 تذكير: دين مستحق غداً',
      body: `الدين "${debt.description}" مستحق غداً. المبلغ: ${debt.amount}`,
    };
  }
  
  if (debt.daysUntilDue <= 3) {
    return {
      title: '🔔 تذكير: دين قريب الاستحقاق',
      body: `الدين "${debt.description}" مستحق خلال ${debt.daysUntilDue} أيام. المبلغ: ${debt.amount}`,
    };
  }
  
  return {
    title: '📋 تذكير بالدين',
    body: `الدين "${debt.description}" مستحق خلال ${debt.daysUntilDue} أيام. المبلغ: ${debt.amount}`,
  };
}

/**
 * Schedule reminders for all due debts
 */
export async function scheduleDueDateReminders(debts: any[], settings: any): Promise<void> {
  if (!window.Capacitor?.isNativePlatform?.()) return;
  
  try {
    // Get active debts
    const activeDebts = debts.filter(d => 
      ['active', 'personal_active'].includes(d.status) && d.due_date
    );
    
    // Check which debts need reminders
    const dueDebts = checkDueDebts(debts, { reminderPreferences: settings.reminderPreferences });
    
    if (dueDebts.length === 0) return;
    
    // Schedule notifications for each due debt
    for (const { debt, daysUntilDue, isOverdue, reminderType } of dueDebts) {
      const { title, body } = getReminderMessage(debt, daysUntilDue, debt.isOverdue, {});
      
      // Schedule for notification time (from settings)
      const scheduleTime = getNextNotificationTime(settings.notificationTime);
      
      await scheduleDebtReminder(
        {
          id: debt.id,
          description: debt.description,
          amount: debt.amount,
          due_date: debt.due_date,
          status: debt.status,
        },
        reminderType as 'upcoming' | 'due_today' | 'overdue',
        daysUntilDue,
        settings.notificationTime || '09:00'
      );
    }
  } catch (error) {
    console.error('Failed to schedule due date reminders:', error);
  }
}

/**
 * Get next notification time based on settings
 */
function getNextNotificationTime(notificationTime: string): Date {
  const now = new Date();
  const [hours, minutes] = notificationTime.split(':').map(Number);
  const scheduleTime = new Date();
  scheduleTime.setHours(hours, minutes, 0, 0);
  
  // If time has passed today, schedule for tomorrow
  if (scheduleTime <= now) {
    scheduleTime.setDate(scheduleTime.getDate() + 1);
  }
  
  return scheduleTime;
}

/**
 * Initialize notification scheduler
 */
export async function initializeNotificationScheduler(debts: any[], settings: any): Promise<void> {
  try {
    // Create notification channel for Android
    if (typeof window !== 'undefined' && window.Capacitor?.isNativePlatform()) {
      await createNotificationChannel();
    }
    
    // Schedule initial reminders
    await scheduleDueDateReminders(debts, {});
    
    // Set up daily check
    setupDailyCheck();
    
    console.log('Notification scheduler initialized');
  } catch (error) {
    console.error('Failed to initialize notification scheduler:', error);
  }
}

/**
 * Set up daily check for due debts
 */
function setupDailyCheck(): void {
  // Check every hour if it's time to run daily check
  setInterval(async () => {
    const now = new Date();
    const notificationTime = '09:00'; // Default
    const [hours, minutes] = notificationTime.split(':').map(Number);
    
    if (now.getHours() === hours && now.getMinutes() === minutes) {
      // Run daily check
      console.log('Running daily due date check...');
      // This would need access to debts and settings from the app context
    }
  }, 60 * 1000); // Check every minute
}

/**
 * Cancel reminder for a specific debt
 */
export async function cancelDebtReminder(debtId: number): Promise<void> {
  if (!window.Capacitor?.isNativePlatform?.()) return;
  
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.cancel({ notifications: [{ id: debtId }] });
  } catch (error) {
    console.error('Failed to cancel debt reminder:', error);
  }
}

/**
 * Cancel all debt reminders
 */
export async function cancelAllDebtReminders(): Promise<void> {
  if (!window.Capacitor?.isNativePlatform?.()) return;
  
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.cancel({ notifications: [] });
  } catch (error) {
    console.error('Failed to cancel all debt reminders:', error);
  }
}