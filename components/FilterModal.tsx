import React, { useState, useEffect } from 'react';
import { Filters, DebtFilterStatus } from '../types';
import { numericKeyboard } from '../utils/numericKeyboard';

interface FilterModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentFilters: Filters;
    onApplyFilters: (newFilters: Filters) => void;
}

const statusOptions: { key: DebtFilterStatus; label: string }[] = [
    { key: 'personal_active', label: 'شخصي نشط' },
    { key: 'active', label: 'مشترك نشط' },
    { key: 'pending_acceptance', label: 'بانتظار الموافقة' },
    { key: 'rejected', label: 'مرفوض' },
    { key: 'has_pending_payments', label: 'له دفعات معلقة' },
    { key: 'settled', label: 'مسدد' },
    { key: 'partially_paid', label: 'مسدد جزئياً' },
    { key: 'unpaid', label: 'غير مسدد' },
];

const FilterModal: React.FC<FilterModalProps> = ({ isOpen, onClose, currentFilters, onApplyFilters }) => {
    const [localFilters, setLocalFilters] = useState<Filters>(currentFilters);

    useEffect(() => {
        if (isOpen) {
            setLocalFilters(currentFilters);
        }
    }, [isOpen, currentFilters]);

    if (!isOpen) return null;

    const handleStatusChange = (status: DebtFilterStatus) => {
        const newStatuses = localFilters.statuses.includes(status)
            ? localFilters.statuses.filter(s => s !== status)
            : [...localFilters.statuses, status];
        setLocalFilters(prev => ({ ...prev, statuses: newStatuses }));
    };

    const handleApply = () => {
        onApplyFilters(localFilters);
        onClose();
    };

    const handleClear = () => {
        const clearedFilters = {
            statuses: [],
            dueDateStart: '',
            dueDateEnd: '',
            amountMin: '',
            amountMax: '',
        };
        setLocalFilters(clearedFilters);
        onApplyFilters(clearedFilters);
        onClose();
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setLocalFilters(prev => ({ ...prev, [name]: value }));
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4 animate-fade-in" onClick={onClose}>
            <div className="card w-full max-w-lg p-6 rounded-lg shadow-xl flex flex-col" onClick={e => e.stopPropagation()}>
                <h3 className="text-xl font-semibold mb-4">تصفية متقدمة</h3>
                
                {/* Status Filters */}
                <div className="mb-4">
                    <label className="block mb-2 text-sm font-medium">تصفية حسب الحالة</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {statusOptions.map(({ key, label }) => (
                            <label key={key} className="flex items-center space-x-2 space-x-reverse cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-gray-300 dark:border-gray-500 text-blue-600 dark:text-blue-500 focus:ring-blue-500 dark:focus:ring-blue-600 dark:bg-gray-700"
                                    checked={localFilters.statuses.includes(key)}
                                    onChange={() => handleStatusChange(key)}
                                />
                                <span className="text-sm">{label}</span>
                            </label>
                        ))}
                    </div>
                </div>

                {/* Due Date Filters */}
                <div className="mb-4">
                     <label className="block mb-2 text-sm font-medium">تصفية حسب تاريخ الاستحقاق</label>
                     <div className="flex items-center gap-2">
                        <input type="date" name="dueDateStart" value={localFilters.dueDateStart} onChange={handleInputChange} className="form-input w-full p-2 rounded-md" />
                        <span>إلى</span>
                        <input type="date" name="dueDateEnd" value={localFilters.dueDateEnd} onChange={handleInputChange} className="form-input w-full p-2 rounded-md" />
                     </div>
                </div>

                {/* Amount Filters */}
                <div className="mb-6">
                    <label className="block mb-2 text-sm font-medium">تصفية حسب المبلغ المتبقي</label>
                    <div className="flex items-center gap-2">
                         <input type="number" inputMode="numeric" name="amountMin" value={localFilters.amountMin} onChange={handleInputChange} onFocus={() => numericKeyboard.show("decimal")} className="form-input w-full p-2 rounded-md" placeholder="من" min="0" />
                        <span>إلى</span>
                         <input type="number" inputMode="numeric" name="amountMax" value={localFilters.amountMax} onChange={handleInputChange} onFocus={() => numericKeyboard.show("decimal")} className="form-input w-full p-2 rounded-md" placeholder="إلى" min="0" />
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700 transition-colors duration-300">
                    <button onClick={handleClear} className="btn btn-danger font-semibold py-2 px-4 rounded-lg">مسح الفلاتر</button>
                    <button onClick={onClose} className="btn btn-secondary font-semibold py-2 px-4 rounded-lg">إلغاء</button>
                    <button onClick={handleApply} className="btn btn-primary font-semibold py-2 px-4 rounded-lg">تطبيق</button>
                </div>
            </div>
        </div>
    );
};

export default FilterModal;