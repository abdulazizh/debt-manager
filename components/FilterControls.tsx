import React from 'react';
import { SortType, Filters } from '../types';

interface FilterControlsProps {
    searchTerm: string;
    setSearchTerm: (term: string) => void;
    sortBy: SortType;
    setSortBy: (sort: SortType) => void;
    onOpenSettlementPage: () => void;
    onOpenFilterModal: () => void;
    activeFilterCount: number;
}

const FilterControls: React.FC<FilterControlsProps> = ({ searchTerm, setSearchTerm, sortBy, setSortBy, onOpenSettlementPage, onOpenFilterModal, activeFilterCount }) => {
    
    const SearchIcon = () => (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
    );

    return (
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full">
            {/* Search Bar */}
            <div className="flex-grow relative w-full">
                 <label htmlFor="search-input" className="sr-only">ابحث</label>
                 <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                    <SearchIcon />
                 </div>
                 <input
                    type="text"
                    id="search-input"
                    className="form-input w-full p-2 pr-10 rounded-md"
                    placeholder="ابحث بالوصف أو اسم الطرف الآخر..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                 />
            </div>
            
            {/* Action Buttons */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto flex-shrink-0">
                {/* Advanced Filter Button */}
                <button 
                    onClick={onOpenFilterModal} 
                    className="relative btn bg-gray-600 hover:bg-gray-700 dark:bg-gray-700 dark:hover:bg-gray-600 text-white text-sm font-semibold py-2 px-3 rounded-lg flex-grow"
                >
                    تصفية
                    {activeFilterCount > 0 && (
                         <span className="absolute -top-1 -right-1 inline-flex items-center justify-center h-5 w-5 text-xs font-bold text-white bg-blue-500 rounded-full">
                            {activeFilterCount}
                        </span>
                    )}
                </button>
                {/* Sort Dropdown */}
                <div className="flex-grow">
                    <label htmlFor="sort-by" className="sr-only">فرز حسب</label>
                    <select
                        id="sort-by"
                        className="form-select w-full p-2 rounded-md h-full"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortType)}
                    >
                        <option value="due-date-asc">تاريخ الاستحقاق (الأقرب)</option>
                        <option value="due-date-desc">تاريخ الاستحقاق (الأبعد)</option>
                        <option value="amount-desc">المبلغ (الأعلى)</option>
                        <option value="amount-asc">المبلغ (الأدنى)</option>
                        <option value="creation-date-desc">تاريخ الإنشاء (الأحدث)</option>
                    </select>
                </div>
                 {/* Settlement Button */}
                <button 
                    onClick={onOpenSettlementPage} 
                    className="btn bg-indigo-500 hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-sm font-semibold py-2 px-3 rounded-lg col-span-2 sm:col-auto sm:flex-shrink-0"
                >
                    مقاصة
                </button>
            </div>
        </div>
    );
};

export default FilterControls;