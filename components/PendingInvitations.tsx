import React from 'react';
import { Debt, Settings } from '../types';
import { formatCurrency, formatDate } from '../utils/helpers';

interface PendingInvitationsProps {
    invitations: Debt[];
    settings: Settings;
    onAccept: (debtId: number) => void;
    onReject: (debtId: number) => void;
}

const PendingInvitations: React.FC<PendingInvitationsProps> = ({ invitations, settings, onAccept, onReject }) => {
    if (invitations.length === 0) {
        return null;
    }

    return (
        <div className="card p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500 mb-6 animate-fade-in transition-colors duration-300">
            <h3 className="text-lg font-bold mb-3 text-blue-800 dark:text-blue-200 transition-colors duration-300">دعوات ديون معلقة</h3>
            <div className="space-y-3">
                {invitations.map(debt => {
                    const creator = debt.debt_participants.find(p => p.user_id === debt.creator_id)?.profiles;
                    const isOwedToCreator = debt.debt_participants.some(p => p.user_id === debt.creator_id && p.role === 'creditor');

                    return (
                        <div key={debt.id} className="bg-white dark:bg-gray-800 p-3 rounded-md shadow-sm flex flex-col sm:flex-row justify-between sm:items-center gap-3 transition-colors duration-300">
                            <div>
                                <p className="font-semibold">
                                    {isOwedToCreator ? `طلب دين عليك من ` : `عرض دين لك من `} 
                                    <span className="text-blue-600 dark:text-blue-400 transition-colors duration-300">{creator?.full_name || 'مستخدم'}</span>
                                </p>
                                <p className="text-sm text-gray-600 dark:text-gray-300 transition-colors duration-300">
                                    "{debt.description}" بقيمة <span className="font-bold">{formatCurrency(debt.amount, settings)}</span>
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-500 mt-1 transition-colors duration-300">
                                    مستحق بتاريخ: {formatDate(debt.due_date)}
                                </p>
                            </div>
                            <div className="flex gap-2 flex-shrink-0">
                                <button onClick={() => onReject(debt.id)} className="btn btn-danger text-xs font-semibold py-1.5 px-3 rounded-md">
                                    رفض
                                </button>
                                <button onClick={() => onAccept(debt.id)} className="btn btn-primary text-xs font-semibold py-1.5 px-3 rounded-md">
                                    موافقة
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default PendingInvitations;