import React, { useState, useMemo, useEffect } from 'react';
import { Debt, Payment, Settings } from '../types';
import { formatCurrency, formatDate } from '../utils/helpers';
import { numericKeyboard } from '../utils/numericKeyboard';
import type { Session } from '@supabase/supabase-js';
import { nfcService } from '../utils/nfcService';
import { Capacitor } from '@capacitor/core';

interface PaymentModalProps {
    isOpen: boolean;
    onClose: () => void;
    debt: any;
    session: Session;
    settings: Settings;
    onAddPayment: (debtId: number, paymentData: { amount: number, notes?: string }) => Promise<boolean>;
    onConfirmPayment: (paymentId: number, debtId: number) => void;
    onDeletePayment: (paymentId: number) => void;
    onForgiveDebt: (debtId: number) => void;
    onReduceDebt: (debtId: number, reductionAmount: number) => void;
}

const PaymentModal: React.FC<PaymentModalProps> = ({ isOpen, onClose, debt, session, settings, onAddPayment, onConfirmPayment, onDeletePayment, onForgiveDebt, onReduceDebt }) => {
    const [amount, setAmount] = useState('');
    const [notes, setNotes] = useState('');
    const [addPaymentMessage, setAddPaymentMessage] = useState<string | null>(null);
    const [reductionAmount, setReductionAmount] = useState('');
    const [nfcStatus, setNfcStatus] = useState<string | null>(null);
    const [nfcScanning, setNfcScanning] = useState(false);

     useEffect(() => {
        if (isOpen) {
            setAmount('');
            setNotes('');
            setReductionAmount('');
            setAddPaymentMessage(null);
        }
    }, [isOpen]);

    const { totalConfirmed, totalPending, remainingAmount, isCurrentUserCreditor, potentialRemaining } = useMemo(() => {
        if (!debt) return { totalConfirmed: 0, totalPending: 0, remainingAmount: 0, isCurrentUserCreditor: false, potentialRemaining: 0 };

        const confirmed = debt.payments
            .filter((p: Payment) => p.status === 'confirmed')
            .reduce((sum: number, p: Payment) => sum + p.amount, 0);

        const pending = debt.payments
            .filter((p: Payment) => p.status === 'pending_confirmation')
            .reduce((sum: number, p: Payment) => sum + p.amount, 0);
        
        const currentUserParticipant = debt.debt_participants.find((p: any) => p.user_id === session.user.id);

        return { 
            totalConfirmed: confirmed, 
            totalPending: pending, 
            remainingAmount: debt.amount - confirmed,
            isCurrentUserCreditor: currentUserParticipant?.role === 'creditor',
            potentialRemaining: debt.amount - confirmed - pending
        };
    }, [debt, session.user.id]);

    if (!isOpen || !debt) return null;

    const handleAddPaymentSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const paymentAmount = parseFloat(amount);
        if (!paymentAmount || paymentAmount <= 0) return;
        
        if (paymentAmount > remainingAmount + 0.001) {
             alert('مبلغ الدفعة أكبر من المبلغ المتبقي.');
             return;
        }

        const success = await onAddPayment(debt.id, { amount: paymentAmount, notes });
        if (success) {
            setAmount('');
            setNotes('');
            const successMsg = isCurrentUserCreditor ? 'تم تسجيل الدفعة المستلمة بنجاح.' : 'تمت إضافة الدفعة بنجاح، بانتظار التأكيد إذا كان الدين مشتركاً.';
            setAddPaymentMessage(successMsg);
            setTimeout(() => setAddPaymentMessage(null), 3000);
        }
    };
    
    const handleNFCShare = async () => {
        setNfcStatus(null);
        try {
            const available = await nfcService.isAvailable();
            if (!available) {
                setNfcStatus('NFC غير متاح على هذا الجهاز');
                return;
            }
            setNfcStatus('اقرب الهاتف من الطرف الآخر...');
            await nfcService.shareDebtConfirmation(debt.id);
            setNfcStatus('تم إرسال التأكيد عبر NFC');
            setTimeout(() => setNfcStatus(null), 3000);
        } catch (err: any) {
            setNfcStatus(err.message || 'خطأ في NFC');
        }
    };

    const handleNFCScanStart = async () => {
        setNfcStatus(null);
        setNfcScanning(true);
        try {
            const available = await nfcService.isAvailable();
            if (!available) {
                setNfcStatus('NFC غير متاح على هذا الجهاز');
                setNfcScanning(false);
                return;
            }
            setNfcStatus('اقرب هاتف الطرف الآخر...');
            const stopScan = await nfcService.startScanning(
                async (data) => {
                    if (data.debt_id && data.debt_id === debt.id) {
                        setNfcStatus('تم استلام التأكيد!');
                        const pendingPayment = debt.payments.find((p: Payment) => p.status === 'pending_confirmation');
                        if (pendingPayment) {
                            onConfirmPayment(pendingPayment.id, debt.id);
                        }
                        await stopScan();
                    } else {
                        setNfcStatus('بيانات NFC لا تطابق هذا الدين');
                    }
                    setNfcScanning(false);
                },
                (err) => {
                    setNfcStatus(err);
                    setNfcScanning(false);
                }
            );
        } catch (err: any) {
            setNfcStatus(err.message || 'خطأ في NFC');
            setNfcScanning(false);
        }
    };

    const handleReduceDebtSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const reduceAmt = parseFloat(reductionAmount);
        if(!reduceAmt || reduceAmt <= 0) {
            alert("الرجاء إدخال مبلغ صحيح للتخفيض.");
            return;
        }
        if (reduceAmt >= remainingAmount) {
            alert("لا يمكن تخفيض الدين بمبلغ يساوي أو يزيد عن المبلغ المتبقي. استخدم 'إسقاط الدين' بدلاً من ذلك.");
            return;
        }
        onReduceDebt(debt.id, reduceAmt);
        setReductionAmount('');
    };

    const renderPaymentItem = (p: Payment) => {
        const isPending = p.status === 'pending_confirmation';
        const canConfirm = isCurrentUserCreditor && isPending;
        const canDelete = p.payer_id === session.user.id && isPending;
        const paidBy = p.payer_id === session.user.id ? 'أنت' : 'هو';

        return (
            <div key={p.id} className={`p-2.5 rounded-md flex justify-between items-start gap-2 transition-colors duration-300 ${isPending ? 'bg-yellow-50 dark:bg-yellow-900/20 border-l-2 border-yellow-400' : 'bg-gray-100 dark:bg-gray-800'}`}>
                <div>
                    <p className="font-semibold flex items-center gap-2">{formatCurrency(p.amount, settings)} <span className="text-xs font-normal text-gray-600 dark:text-gray-400 transition-colors duration-300">({paidBy} دفع)</span></p>
                    <p className="text-xs text-gray-600 dark:text-gray-400 transition-colors duration-300">{formatDate(p.created_at)}</p>
                    {p.notes && <p className="text-xs mt-1 italic text-gray-600 dark:text-gray-300 transition-colors duration-300">"{p.notes}"</p>}
                    {isPending && <p className="text-xs font-semibold mt-1 text-yellow-600 dark:text-yellow-400 transition-colors duration-300">في انتظار التأكيد</p>}
                </div>
                <div className="flex gap-2 flex-shrink-0 items-center">
                    {canConfirm && (
                        <button onClick={() => onConfirmPayment(p.id, debt.id)} className="btn bg-green-500 hover:bg-green-600 text-white text-xs font-semibold py-1 px-2 rounded-md">
                            تأكيد
                        </button>
                    )}
                    {canDelete && (
                         <button onClick={() => onDeletePayment(p.id)} title="حذف الدفعة" className="p-1">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-500 dark:text-gray-400 hover:text-red-500" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                        </button>
                    )}
                </div>
            </div>
        );
    };
    
    const canShowPaymentForm = remainingAmount > 0 && ['personal_active', 'active'].includes(debt.status);
    const canCreditorAct = isCurrentUserCreditor && ['active', 'personal_active'].includes(debt.status) && remainingAmount > 0;

    return (
        <div className="fixed inset-0 z-50 bg-[var(--bg-color)] flex flex-col animate-page-enter" style={{ direction: 'rtl' }}>
            <div className="sticky top-0 z-10 bg-[var(--card-bg-color)] border-b border-[var(--card-border-color)] px-4 py-3 flex items-center gap-3">
                <button type="button" onClick={onClose} className="text-2xl leading-none text-gray-600 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
                    &#8594;
                </button>
                <h3 className="text-lg font-semibold truncate">سجل الدفعات لـ "{debt.description}"</h3>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
                <div className="grid grid-cols-2 gap-2 text-center text-sm p-3 rounded-lg bg-[var(--card-bg-color)] shadow-sm transition-colors duration-300">
                    <div>
                        <span className="block text-xs text-gray-600 dark:text-gray-400 transition-colors duration-300">المبلغ الإجمالي</span>
                        <span className="font-bold">{formatCurrency(debt.amount, settings)}</span>
                    </div>
                     <div>
                        <span className="block text-xs text-gray-600 dark:text-gray-400 transition-colors duration-300">المبلغ المتبقي</span>
                        <span className="font-bold text-lg text-red-500 dark:text-red-400 transition-colors duration-300">{formatCurrency(remainingAmount, settings)}</span>
                    </div>
                     <div>
                        <span className="block text-xs text-gray-600 dark:text-gray-400 transition-colors duration-300">المدفوع المؤكد</span>
                        <span className="font-bold text-green-600 dark:text-green-500 transition-colors duration-300">{formatCurrency(totalConfirmed, settings)}</span>
                    </div>
                    {totalPending > 0 && 
                        <div>
                            <span className="block text-xs text-gray-600 dark:text-gray-400 transition-colors duration-300">دفعات معلقة</span>
                            <span className="font-bold text-yellow-600 dark:text-yellow-500 transition-colors duration-300">{formatCurrency(totalPending, settings)}</span>
                        </div>
                    }
                </div>

                <div className="space-y-3">
                    {debt.payments.length === 0 ? (
                         <p className="text-center text-gray-600 dark:text-gray-400 py-8 transition-colors duration-300">لا توجد دفعات مسجلة.</p>
                    ) : (
                        [...debt.payments]
                            .sort((a: Payment, b: Payment) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                            .map(renderPaymentItem)
                    )}
                </div>
                
                {canShowPaymentForm && !isCurrentUserCreditor && (
                     <form onSubmit={handleAddPaymentSubmit} className="border-t border-[var(--card-border-color)] pt-4 transition-colors duration-300">
                        <h4 className="text-md font-semibold mb-3">
                            إضافة دفعة جديدة
                        </h4>
                        <div className="space-y-3">
                            <div>
                                <input type="number" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} onFocus={() => numericKeyboard.show("decimal")} className="form-input w-full p-2.5 rounded-md" placeholder="مبلغ الدفعة" required min="0.01" step="any" max={remainingAmount} />
                                <div className="flex gap-2 mt-2">
                                    <button type="button" onClick={() => setAmount(String(remainingAmount))} className="flex-1 text-xs py-1 px-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600">تسديد المبلغ كاملاً</button>
                                    <button type="button" onClick={() => setAmount(String(remainingAmount / 2))} className="flex-1 text-xs py-1 px-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600">تسديد النصف</button>
                                </div>
                            </div>
                            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="form-input w-full p-2.5 rounded-md" placeholder="ملاحظات (اختياري)" />
                            <button type="submit" className="w-full btn btn-primary font-semibold py-2.5 px-4 rounded-lg">إضافة الدفعة</button>
                             {addPaymentMessage && (
                                <p className="text-center text-sm text-green-600 p-2 bg-green-50 dark:bg-green-900/20 rounded-lg animate-fade-in transition-colors duration-300">{addPaymentMessage}</p>
                            )}
                            {Capacitor.isNativePlatform() && debt.isShared && (
                                <button type="button" onClick={handleNFCShare} className="w-full btn bg-teal-500 hover:bg-teal-600 text-white font-semibold py-2 px-4 rounded-lg flex items-center justify-center gap-2">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>
                                    إرسال تأكيد عبر NFC
                                </button>
                            )}
                        </div>
                    </form>
                )}
                
                {canCreditorAct && (
                     <div className="border-t-2 border-dashed border-gray-300 dark:border-gray-600 pt-4 transition-colors duration-300">
                        <h4 className="text-md font-semibold mb-3 text-center text-indigo-600 dark:text-indigo-400 transition-colors duration-300">إجراءات الدائن</h4>
                        <div className="space-y-4">
                             <form onSubmit={handleAddPaymentSubmit} className="p-3 bg-[var(--card-bg-color)] rounded-lg shadow-sm transition-colors duration-300">
                                 <label className="block mb-2 text-sm font-medium">تسجيل دفعة مستلمة</label>
                                 <div className="space-y-2">
                                     <input type="number" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} onFocus={() => numericKeyboard.show("decimal")} className="form-input w-full p-2.5 rounded-md" placeholder="المبلغ المستلم" required min="0.01" step="any" max={remainingAmount} />
                                    <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="form-input w-full p-2.5 rounded-md" placeholder="ملاحظات (اختياري)" />
                                    <button type="submit" className="w-full btn bg-green-500 hover:bg-green-600 text-white font-semibold py-2 px-3 rounded-lg">تسجيل الدفعة</button>
                                 </div>
                                  {addPaymentMessage && (
                                    <p className="text-center text-sm text-green-600 p-2 rounded-lg mt-2 transition-colors duration-300">{addPaymentMessage}</p>
                                )}
                            </form>
                            <form onSubmit={handleReduceDebtSubmit} className="p-3 bg-[var(--card-bg-color)] rounded-lg shadow-sm transition-colors duration-300">
                                 <label htmlFor="reductionAmount" className="block mb-2 text-sm font-medium">إسقاط جزء من الدين</label>
                                 <div className="flex gap-2">
                                     <input type="number" inputMode="decimal" id="reductionAmount" value={reductionAmount} onChange={(e) => setReductionAmount(e.target.value)} onFocus={() => numericKeyboard.show("decimal")} className="form-input flex-grow p-2 rounded-md" placeholder="المبلغ المراد إسقاطه" required min="0.01" step="any" max={remainingAmount - 0.01} />
                                     <button type="submit" className="btn bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold py-2 px-3 rounded-lg">تخفيض الدين</button>
                                 </div>
                            </form>
                             <button onClick={() => {if(window.confirm('هل أنت متأكد من رغبتك في إسقاط الدين المتبقي بالكامل؟ لا يمكن التراجع عن هذا الإجراء.')) onForgiveDebt(debt.id)}} className="w-full btn bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 px-4 rounded-lg">
                                 إسقاط الدين المتبقي بالكامل (مسامحة)
                             </button>
                             {Capacitor.isNativePlatform() && debt.isShared && totalPending > 0 && !nfcScanning && (
                                 <button type="button" onClick={handleNFCScanStart} className="w-full btn bg-teal-500 hover:bg-teal-600 text-white font-semibold py-2 px-4 rounded-lg flex items-center justify-center gap-2">
                                     <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"/></svg>
                                     تلقي تأكيد عبر NFC
                                 </button>
                             )}
                             {nfcScanning && (
                                 <button type="button" disabled className="w-full btn bg-teal-100 dark:bg-teal-900 text-teal-600 dark:text-teal-300 font-semibold py-2 px-4 rounded-lg cursor-wait">
                                     بانتظار القرب من هاتف الطرف الآخر...
                                 </button>
                             )}
                         </div>
                         {nfcStatus && (
                             <p className="text-center text-sm text-teal-600 dark:text-teal-400 p-2 bg-teal-50 dark:bg-teal-900/20 rounded-lg mt-2 transition-colors duration-300">{nfcStatus}</p>
                         )}
                     </div>
                 )}
                
                <button type="button" onClick={onClose} className="w-full btn btn-secondary font-semibold py-2.5 px-4 rounded-lg">إغلاق</button>
            </div>
        </div>
    );
};

export default PaymentModal;
