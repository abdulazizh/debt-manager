
import React from 'react';
import { Debt, Settings } from '../types';
import DebtItem from './DebtItem';
import type { Session } from '@supabase/supabase-js';

interface DebtListProps {
    debts: any[];
    session: Session;
    settings: Settings;
    onEdit: (debt: Debt) => void;
    onArchive: (debtId: number) => void;
    onPayments: (debt: Debt) => void;
    onWhatsAppReminder: (debt: Debt) => void;
    onCancel: (debtId: number) => void;
    onResend: (debtId: number) => void;
    onSendWhatsAppInvite?: (debt: any) => void;
    onAcceptViaNFC?: (debtId: number) => void;
    onScanViaNFC?: (debtId: number) => void;
    sentinelRef?: React.RefObject<HTMLDivElement | null>;
    loadingMore?: boolean;
}

const DebtList: React.FC<DebtListProps> = ({ debts, session, settings, onEdit, onArchive, onPayments, onWhatsAppReminder, onCancel, onResend, onSendWhatsAppInvite, onAcceptViaNFC, onScanViaNFC, sentinelRef, loadingMore }) => {
    
    if (debts.length === 0) {
        return (
            <div className="text-center py-16">
                <p className="text-lg text-gray-600 dark:text-gray-400">لا توجد ديون تطابق الفلتر الحالي.</p>
                <p className="text-sm text-gray-500 dark:text-gray-500 mt-2">جرب تغيير خيارات البحث أو التصفية.</p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
             {debts.map(debt => (
                  <DebtItem
                     key={debt.id}
                     debt={debt}
                     session={session}
                     settings={settings}
                     onEdit={onEdit}
                     onArchive={onArchive}
                     onPayments={onPayments}
                     onWhatsAppReminder={onWhatsAppReminder}
                     onCancel={onCancel}
                      onResend={onResend}
                      onSendWhatsAppInvite={onSendWhatsAppInvite}
                      onAcceptViaNFC={onAcceptViaNFC}
                     onScanViaNFC={onScanViaNFC}
                 />
             ))}
             <div ref={sentinelRef} className="h-4" />
             {loadingMore && (
               <div className="text-center py-4">
                 <div className="inline-block w-6 h-6 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
               </div>
             )}
        </div>
    );
};

export default DebtList;
