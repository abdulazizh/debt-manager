import React, { useState, useMemo } from 'react';
import { Debt, DebtLegacy, Settings, Payment } from '../types';
import { formatCurrency, formatDate } from '../utils/helpers';

interface ArchivedDebtItemProps {
    debt: Debt | DebtLegacy; // Handle both for transition if needed
    settings: Settings;
    onRestore: (id: number) => void;
    onDelete: (id: number) => void;
    onPayments: (debt: Debt | DebtLegacy) => void;
}

const ArchivedDebtItem: React.FC<ArchivedDebtItemProps> = ({ debt, settings, onRestore, onDelete, onPayments }) => {
    // FIX: Removed the explicit generic type argument from `reduce`.
    // On a union-typed array (`Payment[] | any[]`), TypeScript can fail to resolve
    // overloads if a generic is provided, causing a compilation error. The accumulator's
    // type is correctly inferred from the initial value (0).
    // ADDED FIX: Cast `debt.payments` to `any[]` to resolve TS overload issue with `reduce` on a union-typed array.
    const totalPaid = useMemo(() => (debt.payments as any[]).reduce((sum, p: any) => sum + (p?.amount || 0), 0), [debt.payments]);
    const isSettled = 'is_settlement' in debt ? debt.is_settlement : debt.notes?.includes('(ناتج عن تسوية بتاريخ');
    const creationDate = 'created_at' in debt ? debt.created_at : debt.creationDate;

    const bgColor = isSettled ? 'bg-indigo-50 dark:bg-indigo-900/20' : 'bg-gray-100 dark:bg-gray-800';

    return (
        <div className={`card p-3 rounded-lg ${bgColor} flex justify-between items-center transition-colors`}>
            <div>
                <p className="font-semibold flex items-center gap-2">
                     {isSettled && (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-indigo-500 dark:text-indigo-400 flex-shrink-0 transition-colors duration-300" viewBox="0 0 20 20" fill="currentColor">
                            <title>تمت تسويته</title>
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.414-1.414L11 10.586V6zM4 10a1 1 0 011-1h2.586l-1.293-1.293a1 1 0 011.414-1.414l3 3a1 1 0 010 1.414l-3 3a1 1 0 01-1.414-1.414L7.586 11H5a1 1 0 01-1-1zm12 0a1 1 0 00-1-1h-2.586l1.293-1.293a1 1 0 00-1.414-1.414l-3 3a1 1 0 000 1.414l3 3a1 1 0 001.414-1.414L12.414 11H15a1 1 0 001-1z" clipRule="evenodd" transform="scale(1.2) translate(-1.5, -2) rotate(15 10 10)" />
                             <path d="M16.5 9a.5.5 0 00-.5-.5h-12a.5.5 0 000 1h12a.5.5 0 00.5-.5zM3.5 6a.5.5 0 01.5-.5h8a.5.5 0 010 1h-8a.5.5 0 01-.5-.5zm9.5 5a.5.5 0 00-.5-.5h-6a.5.5 0 000 1h6a.5.5 0 00.5-.5z" transform="scale(1.2) translate(-2, -2)" opacity="0.6"/>
                        </svg>
                    )}
                    {debt.description}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400 transition-colors duration-300">
                    {formatCurrency(debt.amount, settings)} - تم دفع {formatCurrency(totalPaid, settings)} - تاريخ الإنشاء: {formatDate(creationDate)}
                </p>
            </div>
            <div className="flex gap-2">
                <button onClick={() => onPayments(debt)} className="btn btn-secondary text-xs font-semibold py-1 px-2 rounded-md">الدفعات</button>
                <button onClick={() => onRestore(debt.id)} className="btn btn-primary text-xs font-semibold py-1 px-2 rounded-md">استعادة</button>
                <button onClick={() => onDelete(debt.id)} className="btn btn-danger text-xs font-semibold py-1 px-2 rounded-md">حذف</button>
            </div>
        </div>
    );
};

interface ArchivedDebtsProps {
    debts: Debt[];
    settings: Settings;
    onRestore: (id: number) => void;
    onDelete: (id: number) => void;
    onPayments: (debt: Debt) => void;
}

const ArchivedDebts: React.FC<ArchivedDebtsProps> = ({ debts, settings, onRestore, onDelete, onPayments }) => {
    const [isArchiveVisible, setArchiveVisible] = useState(false);

    const sortedDebts = useMemo(() => {
        return [...debts].sort((a, b) => {
            const aIsSettled = a.is_settlement;
            const bIsSettled = b.is_settlement;
            if (aIsSettled && !bIsSettled) return -1;
            if (!aIsSettled && bIsSettled) return 1;
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
    }, [debts]);

    return (
        <div className="mt-10">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold">الأرشيف</h2>
                <button onClick={() => setArchiveVisible(!isArchiveVisible)} className="btn btn-secondary text-sm font-semibold py-2 px-4 rounded-lg">
                    {isArchiveVisible ? 'إخفاء' : 'إظهار'}
                </button>
            </div>
            {isArchiveVisible && (
                <div>
                    {sortedDebts.length > 0 ? (
                        <div className="space-y-4">
                            {sortedDebts.map(debt => (
                                <ArchivedDebtItem 
                                    key={debt.id}
                                    debt={debt}
                                    settings={settings}
                                    onRestore={onRestore}
                                    onDelete={onDelete}
                                    onPayments={onPayments}
                                />
                            ))}
                        </div>
                    ) : (
                        <p className="text-center text-gray-500 dark:text-gray-400 py-8 transition-colors duration-300">الأرشيف فارغ.</p>
                    )}
                </div>
            )}
        </div>
    );
};

export default ArchivedDebts;