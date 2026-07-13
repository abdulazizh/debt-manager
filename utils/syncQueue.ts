import type { PendingSyncOperation, LocalPendingDebt, Participant, DebtStatus, Payment } from "../types";
import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

const STORAGE_KEY = "offline_queue";
const LOCAL_DEBTS_KEY = "offline_local_debts";

type Listener = () => void;
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((fn) => fn());
}

export const syncQueue = {
  subscribe(fn: Listener) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  getAll(): PendingSyncOperation[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  getPendingCount(): number {
    return syncQueue.getAll().length;
  },

  add(op: PendingSyncOperation) {
    const queue = syncQueue.getAll();
    queue.push(op);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
    // Also store a display-friendly copy of local debts
    syncQueue._saveLocalDebt(op);
    notify();
  },

  remove(opId: string) {
    const queue = syncQueue.getAll();
    const removedOp = queue.find((op) => op.id === opId);
    const filtered = queue.filter((op) => op.id !== opId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    if (removedOp) syncQueue._removeLocalDebt(removedOp.localId);
    notify();
  },

  _saveLocalDebt(op: PendingSyncOperation) {
    try {
      const all = JSON.parse(localStorage.getItem(LOCAL_DEBTS_KEY) || "{}");
      all[op.localId] = op;
      localStorage.setItem(LOCAL_DEBTS_KEY, JSON.stringify(all));
    } catch {}
  },

  _removeLocalDebt(opId: string) {
    try {
      const all = JSON.parse(localStorage.getItem(LOCAL_DEBTS_KEY) || "{}");
      delete all[opId];
      localStorage.setItem(LOCAL_DEBTS_KEY, JSON.stringify(all));
    } catch {}
  },

  getLocalDebts(userId: string): LocalPendingDebt[] {
    try {
      const all = JSON.parse(localStorage.getItem(LOCAL_DEBTS_KEY) || "{}");
      return Object.values(all).map((op: PendingSyncOperation) =>
        syncQueue._toLocalDebt(op, userId)
      ).filter(Boolean) as LocalPendingDebt[];
    } catch {
      return [];
    }
  },

  _toLocalDebt(op: PendingSyncOperation, userId: string): LocalPendingDebt | null {
    if (!op || !op.data) return null;
    if (op.type === 'update_debt' || op.type === 'add_payment' || op.type === 'change_debt_status' || op.type === 'delete_debt') return null;
    const now = new Date().toISOString();
    const localDebtId = Number(op.localId);
    const participantSelf: Participant = {
      id: localDebtId * 2 - 1,
      debt_id: localDebtId,
      user_id: userId,
      role: op.data.debtDirection === "to-me" ? "creditor" : "debtor",
      external_phone_number: null,
      profiles: null,
    };
    const participantOther: Participant = {
      id: localDebtId * 2,
      debt_id: localDebtId,
      user_id: null,
      role: op.data.debtDirection === "to-me" ? "debtor" : "creditor",
      external_phone_number: op.data.phone || null,
      profiles: null,
    };
    return {
      id: Number(op.localId),
      created_at: op.createdAt,
      description: op.data.description!,
      amount: op.data.amount!,
      due_date: op.data.dueDate!,
      notes: op.data.notes,
      status: "personal_active",
      creator_id: userId,
      is_settlement: false,
      payments: [],
      debt_participants: op.data.phone ? [participantSelf, participantOther] : [participantSelf],
      _isPendingSync: true,
      _pendingOpId: op.id,
    };
  },

  async processQueue(supabase: SupabaseClient, user: User, onProgress?: (synced: number, total: number) => void) {
    const queue = syncQueue.getAll();
    if (queue.length === 0) return { synced: 0, failed: 0 };

    let synced = 0;
    let failed = 0;

    for (let i = 0; i < queue.length; i++) {
      const op = queue[i];
      try {
        if (op.type === 'delete_debt') {
          const { error } = await supabase
            .from("debts")
            .delete()
            .eq("id", op.data.debtId);
          if (error) throw error;
        } else if (op.type === 'change_debt_status') {
          const { error } = await supabase
            .from("debts")
            .update({ status: op.data.newStatus })
            .eq("id", op.data.debtId);
          if (error) throw error;
        } else if (op.type === 'add_payment') {
          const { error } = await supabase.rpc("add_payment", {
            p_debt_id: op.data.debtId,
            p_amount: op.data.paymentAmount,
            p_notes: op.data.paymentNotes || null,
          });
          if (error) throw error;

          // Update local debt payments to reflect the synced payment
          const cachedDebts = JSON.parse(localStorage.getItem("offline_debts") || "[]");
          const updatedDebts = cachedDebts.map((d: any) => {
            if (d.id === op.data.debtId) {
              return {
                ...d,
                payments: [
                  ...(d.payments || []),
                  { id: 0, debt_id: op.data.debtId, payer_id: user.id, created_at: new Date().toISOString(), amount: op.data.paymentAmount, notes: op.data.paymentNotes || null, status: 'pending_confirmation' },
                ],
              };
            }
            return d;
          });
          localStorage.setItem("offline_debts", JSON.stringify(updatedDebts));
        } else {
          const { error } = await supabase.rpc("upsert_debt", {
            p_debt_data: {
              id: op.type === 'update_debt' ? op.data.debtId : null,
              description: op.data.description,
              amount: op.data.amount,
              due_date: op.data.dueDate,
              notes: op.data.notes,
            },
            p_other_party_phone: op.data.phone,
            p_debt_direction: op.data.debtDirection,
          });
          if (error) throw error;
        }

        syncQueue.remove(op.id);
        synced++;
      } catch (err: any) {
        op.retryCount = (op.retryCount || 0) + 1;
        op.lastError = err.message;
        // Update the queue with retry info
        const all = syncQueue.getAll();
        const idx = all.findIndex((x) => x.id === op.id);
        if (idx >= 0) {
          all[idx] = op;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
        }
        failed++;
      }

      if (onProgress) onProgress(synced, queue.length);
    }

    return { synced, failed };
  },

  clearSynced() {
    try {
      localStorage.removeItem(LOCAL_DEBTS_KEY);
      localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
      notify();
    } catch {}
  },
};
