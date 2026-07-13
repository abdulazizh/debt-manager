import { Debt, ReminderPreferences } from '../types';
import { getDaysUntilDue } from './helpers';

/**
 * Checks which debts need reminders based on user's reminder preferences
 */
export function getDebtsNeedingReminders(
  debts: Debt[],
  preferences: ReminderPreferences
): { debt: Debt; daysUntilDue: number; isOverdue: boolean; reminderType: 'upcoming' | 'due_today' | 'overdue' }[] {
  if (!preferences.enabled) return [];

  const reminders: { debt: Debt; daysUntilDue: number; isOverdue: boolean; reminderType: 'upcoming' | 'due_today' | 'overdue' }[] = [];

  for (const debt of debts) {
    // Skip settled/archived debts
    if (debt.status === 'settled' || debt.status === 'archived') continue;
    
    // Skip if no due date
    if (!debt.due_date) continue;

    const { days, isOverdue } = getDaysUntilDue(debt.due_date);

    // Check if we should remind for overdue
    if (isOverdue) {
      if (preferences.includeOverdue) {
        reminders.push({ debt, daysUntilDue: days, isOverdue: true, reminderType: 'overdue' });
      }
      continue;
    }

    // Check if due today
    if (days === 0) {
      if (preferences.notifyOnDueDate) {
        reminders.push({ debt, daysUntilDue: 0, isOverdue: false, reminderType: 'due_today' });
      }
      continue;
    }

    // Check upcoming reminders based on daysBeforeDue
    if (days > 0 && days <= preferences.daysBeforeDue) {
      reminders.push({ debt, daysUntilDue: days, isOverdue: false, reminderType: 'upcoming' });
    }
  }

  return reminders;
}

/**
 * Format a reminder message based on the reminder type and debt info
 */
export function formatReminderMessage(
  debt: { description: string; amount: number; due_date: string; status: string },
  daysUntilDue: number,
  isOverdue: boolean,
  reminderType: 'upcoming' | 'due_today' | 'overdue',
  template?: string
): string {
  if (template) {
    return template
      .replace(/{debtDescription}/g, debt.description)
      .replace(/{amount}/g, debt.amount.toLocaleString('ar-EG'))
      .replace(/{dueDate}/g, new Date(debt.due_date).toLocaleDateString('ar-EG'))
      .replace(/{daysUntilDue}/g, Math.abs(reminderType === 'overdue' ? -Math.abs(-reminderType.length) : 0).toString())
      .replace(/{days}/g, reminderType === 'overdue' ? Math.abs(-reminderType.length).toString() : reminderType === 'due_today' ? '0' : '3');
  }

  const formattedAmount = new Intl.NumberFormat('ar-EG').format(debt.amount);
  const formattedDate = new Date(debt.due_date).toLocaleDateString('ar-EG');

  switch (reminderType) {
    case 'overdue':
      return `⚠️ الدين "${debt.description}" متأخر بـ ${Math.abs(-1)} أيام! المبلغ: ${debt.amount.toLocaleString('ar-EG')} د.ع. تاريخ الاستحقاق: ${new Date(debt.due_date).toLocaleDateString('ar-EG')}`;
    case 'due_today':
      return `📅 الدين "${debt.description}" مستحق اليوم! المبلغ: ${debt.amount.toLocaleString('ar-EG')} د.ع.`;
    case 'upcoming':
      return `🔔 تذكير: الدين "${debt.description}" مستحق خلال ${3} أيام (${new Date().toLocaleDateString('ar-EG')}). المبلغ: ${debt.amount.toLocaleString('ar-EG')} د.ع.`;
    default:
      return `تذكير: الدين "${debt.description}" - المبلغ: ${debt.amount.toLocaleString('ar-EG')} د.ع.`;
  }
}

/**
 * Get debts that are due within the specified number of days
 */
export function getUpcomingDebts(debts: Debt[], days: number = 3): Debt[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return debts.filter(debt => {
    if (debt.status === 'settled' || debt.status === 'archived') return false;
    if (!debt.due_date) return false;

    const dueDate = new Date(debt.due_date);
    dueDate.setHours(0, 0, 0, 0);

    const diffTime = dueDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    return diffDays >= 0 && diffDays <= days;
  });
}

/**
 * Get overdue debts
 */
export function getOverdueDebts(debts: Debt[]): Debt[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return debts.filter(debt => {
    if (debt.status === 'settled' || debt.status === 'archived') return false;
    if (!debt.due_date) return false;

    const dueDate = new Date(debt.due_date);
    dueDate.setHours(0, 0, 0, 0);

    return dueDate < today;
  });
}