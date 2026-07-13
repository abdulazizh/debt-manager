import React, { useState, useMemo } from 'react';
import { Debt, Settings, DebtStatus } from '../types';
import { formatCurrency, getDaysUntilDue, formatDate } from '../utils/helpers';
import type { Session } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';

interface DebtItemProps {
    debt: any;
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
}

const StatusBadge: React.FC<{ status: DebtStatus }> = ({ status }) => {
    const statusInfo = useMemo(() => {
        switch (status) {
            case 'personal_active':
                 return { text: 'شخصي', color: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300' };
            case 'pending_acceptance':
                return { text: 'بانتظار الموافقة', color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300' };
            case 'active':
                return { text: 'نشط', color: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' };
            case 'rejected':
                return { text: 'مرفوض', color: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300' };
            case 'settled':
                return { text: 'مسدد', color: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300' };
            default:
                return null;
        }
    }, [status]);

    if (!statusInfo) return null;

    return (
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${statusInfo.color}`}>
            {statusInfo.text}
        </span>
    );
};


const DebtItem: React.FC<DebtItemProps> = ({ debt, session, settings, onEdit, onArchive, onPayments, onWhatsAppReminder, onCancel, onResend, onSendWhatsAppInvite, onAcceptViaNFC, onScanViaNFC }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    
    // Derived properties from the new unified debt object
    const { 
        type, 
        isShared,
        otherPartyName, 
        otherPartyPhone,
        remainingAmount, 
        totalPaid,
        progressPercentage,
        isOverdue,
        days,
        isCreator,
        isEditable,
        isArchivable,
        canBeCanceled,
        canBeResent
    } = debt;
    const isPendingSync = debt._isPendingSync === true;

    const isOwedToMe = type === 'to-me';
    const amountColor = isOwedToMe ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400';
    const progressBgColor = isOwedToMe ? 'bg-green-500 dark:bg-green-600' : 'bg-red-500 dark:bg-red-600';
    const borderColorClass = isOverdue && remainingAmount > 0 ? 'border-yellow-400 dark:border-yellow-500' : 'border-transparent';

    const handleActionClick = (e: React.MouseEvent, action?: () => void) => {
        e.stopPropagation();
        action?.();
    };
    
    // --- Icon Components for clarity ---
    const WhatsAppIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.487 5.235 3.487 8.413 0 6.557-5.338 11.892-11.894 11.892-1.99 0-3.903-.52-5.613-1.476l-6.238 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.886-.001 2.225.651 4.315 1.731 6.086l.001.004 1.544 2.443-1.223 4.545 4.554-1.201z" /></svg>);
    const EditIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z" /><path fillRule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clipRule="evenodd" /></svg>);
    const ArchiveIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 4a2 2 0 012-2h6a2 2 0 012 2v2h2a2 2 0 012 2v8a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h2V4zm2 2v2h6V6H7zm-2 4h10v6H5v-6z" clipRule="evenodd" /></svg>);
    const PaymentsIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" /></svg>);
    
    const mainText = isShared ? `مع ${otherPartyName}` : debt.description;

    return (
        <div 
            onClick={() => setIsExpanded(prev => !prev)}
            role="button" 
            tabIndex={0}
            aria-expanded={isExpanded}
            aria-label={`عرض تفاصيل الدين: ${mainText}`}
            className={`card w-full p-3 rounded-lg shadow-sm transition-all duration-300 border-l-4 cursor-pointer hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-opacity-50 ${borderColorClass}`}
        >
            <div className="flex justify-between items-center gap-4">
                {/* Left section: Info */}
                <div className="flex-grow min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-md truncate flex items-center gap-2">
                            {isShared && 
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-blue-500 dark:text-blue-400 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                                    <title>دين مشترك</title>
                                    <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z" />
                                </svg>
                            }
                            {mainText}
                        </h3>
                        {debt.status && <StatusBadge status={debt.status} />}
                        {isPendingSync && (
                            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                                ⏳ قيد المزامنة
                            </span>
                        )}
                    </div>
                     {isShared && <p className="text-sm text-gray-600 dark:text-gray-400 truncate transition-colors duration-300">{debt.description}</p>}
                    
                    {debt.due_date && remainingAmount > 0 && (
                        <div className={`mt-1 text-xs font-semibold transition-colors duration-300 ${isOverdue ? 'text-yellow-600 dark:text-yellow-400' : 'text-gray-600 dark:text-gray-400'}`}>
                            {isOverdue ? `مستحق منذ ${days} يوم` : `مستحق خلال ${days} يوم`}
                        </div>
                    )}
                    
                    <div className="mt-2" title={`تم دفع ${progressPercentage.toFixed(0)}%`}>
                        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5 transition-colors duration-300">
                            <div className={`h-1.5 rounded-full ${progressBgColor}`} style={{ width: `${progressPercentage}%` }}></div>
                        </div>
                    </div>
                </div>

                {/* Right section: Amount */}
                <div className="flex flex-col items-end flex-shrink-0 text-right" style={{ minWidth: '100px' }}>
                    <p className={`font-bold text-lg ${amountColor} transition-colors duration-300`}>
                        {formatCurrency(remainingAmount, settings)}
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-400 -mt-1 transition-colors duration-300">
                        المتبقي
                    </p>
                </div>
            </div>

            {/* --- Expanded Section --- */}
            {isExpanded && (
                <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700 animate-fade-in transition-colors duration-300">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-gray-600 dark:text-gray-400 mb-4 transition-colors duration-300">
                       <p><strong>المبلغ الإجمالي:</strong> {formatCurrency(debt.amount, settings)}</p>
                       <p><strong>المبلغ المدفوع:</strong> {formatCurrency(totalPaid, settings)}</p>
                       {debt.created_at && <p><strong>تاريخ الإنشاء:</strong> {formatDate(debt.created_at)}</p>}
                       {debt.due_date && <p><strong>تاريخ الاستحقاق:</strong> {formatDate(debt.due_date)}</p>}
                       {otherPartyPhone && <p><strong>رقم الهاتف:</strong> <span dir="ltr">{otherPartyPhone}</span></p>}
                    </div>
                    
                    {isCreator && ['pending_acceptance', 'rejected'].includes(debt.status) ? (
                         <div className={`p-3 rounded-lg text-center transition-colors duration-300 ${debt.status === 'rejected' ? 'bg-red-50 dark:bg-red-900/20' : 'bg-blue-50 dark:bg-blue-900/20'}`}>
                             {debt.status === 'pending_acceptance' && <p className="text-sm font-semibold text-blue-700 dark:text-blue-300 transition-colors duration-300">بانتظار موافقة الطرف الآخر.</p>}
                             {debt.status === 'rejected' && <p className="text-sm font-semibold text-red-700 dark:text-red-300 transition-colors duration-300">تم رفض هذا الدين من قبل الطرف الآخر.</p>}
                             
                             <div className="flex flex-wrap justify-center gap-2 mt-3">
                                {isEditable && (
                                    <button onClick={(e) => handleActionClick(e, () => onEdit(debt))} className="btn bg-gray-500 hover:bg-gray-600 text-white text-xs font-semibold py-1.5 px-4 rounded-lg">
                                        {debt.status === 'rejected' ? 'تعديل وإعادة الإرسال' : 'تعديل'}
                                    </button>
                                )}
                                {canBeCanceled && (
                                     <button onClick={(e) => handleActionClick(e, () => onCancel(debt.id))} className="btn btn-danger text-xs font-semibold py-1.5 px-4 rounded-lg">
                                        إلغاء
                                    </button>
                                )}
                                {canBeResent && (
                                    <button onClick={(e) => handleActionClick(e, () => onResend(debt.id))} className="btn bg-blue-500 hover:bg-blue-600 text-white text-xs font-semibold py-1.5 px-4 rounded-lg">
                                        إعادة إرسال
                                    </button>
                                )}
                                {otherPartyPhone && onSendWhatsAppInvite && (
                                    <button onClick={(e) => handleActionClick(e, () => onSendWhatsAppInvite(debt))} className="flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded-lg transition-colors bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/40 dark:text-green-300 dark:hover:bg-green-900/60">
                                        <WhatsAppIcon />
                                        <span>إرسال عبر واتساب</span>
                                    </button>
                                )}
                                {debt.status === 'pending_acceptance' && isCreator && Capacitor.isNativePlatform() && onScanViaNFC && (
                                    <button onClick={(e) => handleActionClick(e, () => onScanViaNFC(debt.id))} className="btn bg-teal-500 hover:bg-teal-600 text-white text-xs font-semibold py-1.5 px-4 rounded-lg flex items-center gap-1">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a2 2 0 01-2-2V5a2 2 0 012-2h10a2 2 0 012 2v14a2 2 0 01-2 2H7z"/></svg>
                                        مسح NFC للقبول
                                    </button>
                                )}
                             </div>
                        </div>
                    ) : (
                        <div className="flex flex-wrap items-center gap-2">
                            <button onClick={(e) => handleActionClick(e, () => onPayments(debt))} className="flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded-lg transition-colors bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600">
                                <PaymentsIcon />
                                <span>عرض الدفعات</span>
                            </button>
                            
                            {isOwedToMe && remainingAmount > 0 && (
                                 <button onClick={(e) => handleActionClick(e, () => onWhatsAppReminder(debt))} className="flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded-lg transition-colors bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/40 dark:text-green-300 dark:hover:bg-green-900/60">
                                    <WhatsAppIcon />
                                    <span>تذكير واتساب</span>
                                </button>
                            )}
                            
                            {isEditable && (
                                 <button onClick={(e) => handleActionClick(e, () => onEdit(debt))} className="flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded-lg transition-colors bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600">
                                    <EditIcon/>
                                    <span>تعديل</span>
                                </button>
                            )}

                            {isShared && remainingAmount > 0 && Capacitor.isNativePlatform() && (
                                <button onClick={(e) => handleActionClick(e, () => onPayments(debt))} className="flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded-lg transition-colors bg-teal-100 text-teal-700 hover:bg-teal-200 dark:bg-teal-900/40 dark:text-teal-300 dark:hover:bg-teal-900/60">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a2 2 0 01-2-2V5a2 2 0 012-2h10a2 2 0 012 2v14a2 2 0 01-2 2H7z"/></svg>
                                    <span>NFC</span>
                                </button>
                            )}

                            {isArchivable && (
                                 <button onClick={(e) => handleActionClick(e, () => onArchive(debt.id))} className="flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded-lg transition-colors bg-yellow-100 text-yellow-800 hover:bg-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-300 dark:hover:bg-yellow-900/60">
                                    <ArchiveIcon/>
                                    <span>أرشفة</span>
                                </button>
                            )}
                            {debt.status === 'pending_acceptance' && !isCreator && Capacitor.isNativePlatform() && onAcceptViaNFC && (
                                <button onClick={(e) => handleActionClick(e, () => onAcceptViaNFC(debt.id))} className="flex items-center gap-1.5 text-xs font-semibold py-1.5 px-3 rounded-lg transition-colors bg-teal-100 text-teal-700 hover:bg-teal-200 dark:bg-teal-900/40 dark:text-teal-300 dark:hover:bg-teal-900/60">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>
                                    <span>قبول عبر NFC</span>
                                </button>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default DebtItem;