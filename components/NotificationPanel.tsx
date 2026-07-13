import React from 'react';
import { Notification } from '../types';

interface NotificationPanelProps {
    notifications: Notification[];
    onViewAll: () => void;
    onClose: () => void;
    onMarkAsRead: (id: string) => void;
    onNotificationClick: (notification: Notification) => void;
}

const NotificationPanel: React.FC<NotificationPanelProps> = ({ notifications, onViewAll, onClose, onMarkAsRead, onNotificationClick }) => {
    
    const recentNotifications = notifications.slice(0, 5);

    return (
        <div className="absolute top-16 right-4 w-80 max-w-sm bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-40 transition-colors duration-300">
            <div className="p-3 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
                <h4 className="font-semibold">الإشعارات</h4>
                <button onClick={onClose} className="text-gray-500 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors duration-300">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                    </svg>
                </button>
            </div>
            
            <div className="max-h-80 overflow-y-auto">
                 {recentNotifications.length === 0 ? (
                    <p className="text-center text-gray-600 dark:text-gray-400 py-8 transition-colors duration-300">لا توجد إشعارات جديدة.</p>
                ) : (
                    recentNotifications.map(n => (
                        <div 
                            key={n.id}
                            onClick={() => onNotificationClick(n)}
                            className={`p-3 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between gap-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors ${!n.is_read ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}>
                            <div className="flex-grow pointer-events-none">
                                 <p className="font-semibold text-sm">{n.title}</p>
                                 <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 transition-colors duration-300">{n.message}</p>
                                 <p className="text-xs text-gray-500 dark:text-gray-500 mt-2 text-left transition-colors duration-300">{new Date(n.created_at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}</p>
                            </div>
                            {!n.is_read && (
                                <button onClick={(e) => { e.stopPropagation(); onMarkAsRead(n.id); }} className="p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700 mt-1 flex-shrink-0" title="تحديد كمقروء">
                                    <div className="w-2.5 h-2.5 bg-blue-500 rounded-full"></div>
                                </button>
                            )}
                        </div>
                    ))
                )}
            </div>
            
            <div className="p-2">
                <button onClick={onViewAll} className="w-full btn btn-secondary text-sm font-semibold py-2 px-4 rounded-lg">
                    عرض كل الإشعارات
                </button>
            </div>
        </div>
    );
};

export default NotificationPanel;