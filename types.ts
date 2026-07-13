
// FIX: Define DebtFilterStatus and Filters to support advanced filtering, and remove the now-obsolete FilterStatus type.
export interface Profile {
    id: string;
    full_name: string | null;
    phone: string | null;
    username: string | null;
    avatar_url: string | null;
    updated_at?: string;
}

export interface Participant {
    id: number;
    debt_id: number;
    user_id: string | null;
    role: 'creditor' | 'debtor';
    external_phone_number: string | null;
    profiles?: Profile | null; // Supabase can expand this
}

export interface Payment {
    id: number;
    debt_id: number;
    payer_id: string;
    created_at: string;
    amount: number;
    notes?: string;
    status: 'pending_confirmation' | 'confirmed';
}

export type DebtStatus = 'personal_active' | 'pending_acceptance' | 'active' | 'rejected' | 'settled' | 'archived';

export interface Debt {
    id: number;
    created_at: string;
    description: string;
    amount: number;
    due_date: string;
    notes?: string;
    status: DebtStatus;
    creator_id: string;
    is_settlement: boolean;
    payments: Payment[];
    debt_participants: Participant[];
}

export interface ReminderPreferences {
    enabled: boolean;
    daysBeforeDue: number; // Days before due date to send reminder (e.g., 3, 1, 0)
    time: string; // Time of day to send reminder (HH:mm format)
    includeOverdue: boolean; // Also notify for overdue debts
    notifyOnDueDate: boolean; // Notify on the due date itself
    notificationTypes: {
        push: boolean; // Local push notification
        inApp: boolean; // In-app notification
        whatsapp: boolean; // WhatsApp reminder (if enabled)
    };
}

export interface Settings {
    showDecimals: boolean;
    currency: string;
    theme: 'light' | 'dark';
    notificationTime: string;
    notificationMessageTemplate: string;
    whatsappReminderTemplate: string; // Added for custom WhatsApp reminders
    groupNotifications: boolean;
    reminderPreferences: ReminderPreferences;
}

export interface Notification {
    id: string;
    user_id: string;
    created_at: string;
    title: string;
    message: string;
    is_read: boolean;
    type: string;
    related_debt_id?: number;
    related_payment_id?: number;
}

export type SortType = 'due-date-asc' | 'due-date-desc' | 'amount-desc' | 'amount-asc' | 'creation-date-desc';

// New types for advanced filtering
export type DebtFilterStatus = DebtStatus | 'has_pending_payments' | 'partially_paid' | 'unpaid' | 'settled';

export interface Filters {
    statuses: DebtFilterStatus[];
    dueDateStart: string;
    dueDateEnd: string;
    amountMin: string;
    amountMax: string;
}

// NFC data protocol
export interface NFCData {
  v: 1;
  t: 'nfc_confirm';
  debt_id: number;
}

// QR & NFC types
export interface QRProfileData {
  v: 1;
  t: 'p';
  i: string;
  n: string;
  p: string;
}

export interface QRDebtData {
  v: 1;
  t: 'd';
  i: number;
  d: string;
  a: number;
}

export type QRData = QRProfileData | QRDebtData;

// Offline/sync types
export type PendingOperationType = 'create_debt' | 'update_debt' | 'add_payment' | 'change_debt_status' | 'delete_debt';

export interface PendingSyncOperation {
  id: string;
  type: PendingOperationType;
  data: {
    description?: string;
    phone?: string;
    amount?: number;
    dueDate?: string;
    notes?: string;
    debtDirection?: 'to-me' | 'by-me';
    debtId?: number;
    paymentAmount?: number;
    paymentNotes?: string;
    paymentIsCreditor?: boolean;
    newStatus?: string;
  };
  localId: string;
  createdAt: string;
  retryCount: number;
  lastError?: string;
}

export interface LocalPendingDebt {
  id: number;
  created_at: string;
  description: string;
  amount: number;
  due_date: string;
  notes?: string;
  status: DebtStatus;
  creator_id: string;
  is_settlement: boolean;
  payments: Payment[];
  debt_participants: Participant[];
  _isPendingSync: true;
  _pendingOpId: string;
}

// Legacy types no longer in use
export type SupabaseProfile = Profile; // for backwards compatibility in some components
export interface DebtLegacy {
    id: number;
    description: string;
    amount: number;
    type: 'to-me' | 'by-me';
    creationDate: string;
    dueDate: string;
    isArchived: boolean;
    payments: any[]; // Simplified for this type
    notes?: string;
}
