import React from 'react';
import { Settings } from '../types';
import { formatCurrency } from '../utils/helpers';

interface SummaryCardsProps {
    data: {
        totalOwedByMe: number;
        totalOwedToMe: number;
        activeDebtsCount: number;
        overdueDebtsCount: number;
    };
    settings: Settings;
}

const SummaryCards: React.FC<SummaryCardsProps> = ({ data, settings }) => {
    return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="card p-3 rounded-lg text-center">
                <h3 className="text-xs font-semibold text-gray-600 dark:text-gray-400 transition-colors duration-300">إجمالي المتبقي علي</h3>
                <p className="text-xl font-bold text-red-500 dark:text-red-400 mt-1 transition-colors duration-300">
                    {formatCurrency(data.totalOwedByMe, settings)}
                </p>
            </div>
            <div className="card p-3 rounded-lg text-center">
                <h3 className="text-xs font-semibold text-gray-600 dark:text-gray-400 transition-colors duration-300">إجمالي المتبقي لي</h3>
                <p className="text-xl font-bold text-green-600 dark:text-green-400 mt-1 transition-colors duration-300">
                    {formatCurrency(data.totalOwedToMe, settings)}
                </p>
            </div>
            <div className="card p-3 rounded-lg text-center">
                <h3 className="text-xs font-semibold text-gray-600 dark:text-gray-400 transition-colors duration-300">الديون النشطة</h3>
                <p className="text-xl font-bold text-gray-800 dark:text-gray-200 mt-1 transition-colors duration-300">{data.activeDebtsCount}</p>
            </div>
            <div className="card p-3 rounded-lg text-center">
                <h3 className="text-xs font-semibold text-gray-600 dark:text-gray-400 transition-colors duration-300">الديون المستحقة</h3>
                <p className="text-xl font-bold text-yellow-500 dark:text-yellow-400 mt-1 transition-colors duration-300">{data.overdueDebtsCount}</p>
            </div>
        </div>
    );
};

export default SummaryCards;