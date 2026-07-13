import React, { useState, useMemo } from 'react';
import { Settings } from '../types';
import { formatCurrency } from '../utils/helpers';

interface SettlementPageProps {
    debts: any[]; // Augmented debt list
    onGoBack: () => void;
    onSettle: (otherPartyIdentifier: string) => void;
    settings: Settings;
}

const SettlementPage: React.FC<SettlementPageProps> = ({ debts, onGoBack, onSettle, settings }) => {
    const [selectedPersonIdentifier, setSelectedPersonIdentifier] = useState<string | null>(null);

    const getRemaining = (debt: any) => debt.amount - debt.payments.filter((p: any) => p.status === 'confirmed').reduce((sum: number, p: any) => sum + p.amount, 0);

    const settlementCandidates = useMemo(() => {
        const debtsByPerson = debts.reduce<Record<string, { name: string; toMe: number; byMe: number; toMeCount: number; byMeCount: number }>>((acc, debt) => {
            if (debt.status !== 'personal_active' && debt.status !== 'active') return acc;

            const otherParticipant = debt.debt_participants.find((p: any) => p.user_id !== debt.currentUserParticipant.user_id || !!p.external_phone_number);
            if (!otherParticipant) return acc;

            const identifier = otherParticipant.user_id || otherParticipant.external_phone_number;
            if (!identifier) return acc;
            
            if (!acc[identifier]) {
                const name = otherParticipant.profiles?.full_name || debt.description || otherParticipant.external_phone_number;
                acc[identifier] = { name, toMe: 0, byMe: 0, toMeCount: 0, byMeCount: 0 };
            }

            const remaining = getRemaining(debt);
            if (debt.type === 'to-me') {
                acc[identifier].toMe += remaining;
                acc[identifier].toMeCount++;
            } else {
                acc[identifier].byMe += remaining;
                acc[identifier].byMeCount++;
            }
            return acc;
        }, {});

        return Object.entries(debtsByPerson)
            .filter(([_, data]) => data.toMeCount > 0 && data.byMeCount > 0)
            .map(([identifier, data]) => ({ identifier, ...data }));
    }, [debts]);
    
    const handleSettle = () => {
        if (selectedPersonIdentifier) {
            onSettle(selectedPersonIdentifier);
        }
    };

    const renderSelectionScreen = () => (
        <>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold">تسوية الديون المتبادلة (مقاصة)</h3>
            </div>
            {settlementCandidates.length > 0 ? (
                <div className="space-y-3">
                    <p className="text-sm text-gray-600 dark:text-gray-300 transition-colors duration-300">اختر شخصًا لتسوية الديون المتبادلة معه:</p>
                    {settlementCandidates.map(person => (
                        <button key={person.identifier} onClick={() => setSelectedPersonIdentifier(person.identifier)} className="w-full text-right card p-4 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500">
                            <p className="font-semibold text-lg">{person.name}</p>
                            <div className="flex flex-col sm:flex-row justify-between text-sm mt-1 gap-1">
                                <span className="text-red-500 dark:text-red-400">أنت مدين له بـ: {formatCurrency(person.byMe, settings)} ({person.byMeCount} دين)</span>
                                <span className="text-green-600 dark:text-green-400">هو مدين لك بـ: {formatCurrency(person.toMe, settings)} ({person.toMeCount} دين)</span>
                            </div>
                        </button>
                    ))}
                </div>
            ) : (
                <p className="text-center text-gray-600 dark:text-gray-400 py-12 transition-colors duration-300">لا يوجد أشخاص لديهم ديون متبادلة لتسويتها حاليًا.</p>
            )}
        </>
    );

    const renderConfirmationScreen = () => {
        const candidate = settlementCandidates.find(c => c.identifier === selectedPersonIdentifier);
        if (!candidate) return null;

        const personDebts = debts.filter(d => {
             const otherParticipant = d.debt_participants.find((p: any) => p.user_id !== d.currentUserParticipant.user_id || !!p.external_phone_number);
             const identifier = otherParticipant?.user_id || otherParticipant?.external_phone_number;
             return identifier === selectedPersonIdentifier && (d.status === 'active' || d.status === 'personal_active');
        });

        const debtsToMe = personDebts.filter(d => d.type === 'to-me');
        const debtsByMe = personDebts.filter(d => d.type === 'by-me');
        
        const { toMe: totalToMe, byMe: totalByMe } = candidate;
        const netBalance = totalToMe - totalByMe;

        return (
            <div className="animate-fade-in">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold">تسوية مع: {candidate.name}</h3>
                    <button onClick={() => setSelectedPersonIdentifier(null)} className="text-sm font-semibold text-blue-500 dark:text-blue-400 hover:underline">&larr; العودة لاختيار شخص آخر</button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <h4 className="font-semibold mb-2 pb-2 border-b-2 border-green-400 dark:border-green-500 text-green-600 dark:text-green-400 transition-colors duration-300">ديون لك (هو مدين لك)</h4>
                        <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                            {debtsToMe.map(debt => (
                                <div key={debt.id} className="text-sm flex justify-between">
                                    <span>{debt.description}</span>
                                    <span className="font-mono">{formatCurrency(getRemaining(debt), settings)}</span>
                                </div>
                            ))}
                        </div>
                        <p className="font-bold text-lg mt-3 pt-2 border-t border-gray-300 dark:border-gray-600 transition-colors duration-300">الإجمالي لك: <span className="text-green-600 dark:text-green-400">{formatCurrency(totalToMe, settings)}</span></p>
                    </div>
                     <div>
                        <h4 className="font-semibold mb-2 pb-2 border-b-2 border-red-400 dark:border-red-500 text-red-500 dark:text-red-400 transition-colors duration-300">ديون عليك (أنت مدين له)</h4>
                        <div className="space-y-2 max-h-40 overflow-y-auto pr-2">
                            {debtsByMe.map(debt => (
                                <div key={debt.id} className="text-sm flex justify-between">
                                    <span>{debt.description}</span>
                                    <span className="font-mono">{formatCurrency(getRemaining(debt), settings)}</span>
                                </div>
                            ))}
                        </div>
                        <p className="font-bold text-lg mt-3 pt-2 border-t border-gray-300 dark:border-gray-600 transition-colors duration-300">الإجمالي عليك: <span className="text-red-500 dark:text-red-400">{formatCurrency(totalByMe, settings)}</span></p>
                    </div>
                </div>

                <div className="mt-6 p-4 rounded-lg bg-gray-100 dark:bg-gray-800 text-center transition-colors duration-300">
                    <h4 className="text-lg font-semibold">الرصيد الصافي</h4>
                    <p className={`text-3xl font-bold mt-1 transition-colors duration-300 ${netBalance >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}`}>
                        {formatCurrency(Math.abs(netBalance), settings)}
                    </p>
                    <p className="text-md text-gray-600 dark:text-gray-300 mt-1 transition-colors duration-300">
                        {netBalance > 0 ? `مستحق لك من ${candidate.name}` : netBalance < 0 ? `مستحق لـ ${candidate.name} منك` : 'تمت تسوية جميع الديون بينكما'}
                    </p>
                </div>
                 <div className="mt-6 text-xs text-center text-gray-600 dark:text-gray-400 transition-colors duration-300">
                    <p>عند تنفيذ التسوية، سيتم أرشفة جميع الديون الحالية مع هذا الشخص، وسيتم إنشاء دين واحد جديد بالمبلغ الصافي إن وجد.</p>
                </div>

                <div className="mt-6 flex justify-end gap-3">
                    <button onClick={handleSettle} className="btn btn-primary font-semibold py-2 px-5 rounded-lg">تنفيذ التسوية</button>
                </div>
            </div>
        );
    };

    return (
         <div className="container mx-auto p-4 max-w-4xl">
            <div className="card w-full p-6 rounded-lg shadow-xl">
                {selectedPersonIdentifier ? renderConfirmationScreen() : renderSelectionScreen()}
                <div className="mt-8 flex justify-end flex-shrink-0 border-t border-gray-200 dark:border-gray-700 pt-4 transition-colors duration-300">
                    <button type="button" onClick={onGoBack} className="btn btn-secondary font-semibold py-2 px-4 rounded-lg">العودة إلى الرئيسية</button>
                </div>
            </div>
        </div>
    )
};

export default SettlementPage;