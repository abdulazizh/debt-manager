import React from "react";
import { Notification } from "../types";
import { formatDate } from "../utils/helpers";

interface NotificationsPageProps {
  notifications: Notification[];
  onGoBack: () => void;
  onMarkAsRead: (ids: string[]) => void;
  onConfirmPayment: (
    debtId: number,
    paymentId: number,
    notificationId: string
  ) => void;
  onNotificationClick: (notification: Notification) => void;
}

const NotificationsPage: React.FC<NotificationsPageProps> = ({
  notifications,
  onGoBack,
  onMarkAsRead,
  onConfirmPayment,
  onNotificationClick,
}) => {
  const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);

  const handleMarkAllRead = () => {
    if (unreadIds.length > 0) {
      onMarkAsRead(unreadIds);
    }
  };

  return (
    <div className="container mx-auto p-4 max-w-2xl">
      <div className="card w-full p-4 sm:p-6 rounded-lg shadow-xl">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">الإشعارات</h2>
          {unreadIds.length > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="text-sm font-semibold text-blue-500 hover:underline"
            >
              تحديد الكل كمقروء
            </button>
          )}
        </div>

        <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-2">
          {notifications.length === 0 ? (
            <p className="text-center text-gray-500 dark:text-gray-400 py-12 transition-colors duration-300">
              لا توجد إشعارات بعد.
            </p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => onNotificationClick(n)}
                className={`p-3 rounded-lg border-r-4 transition-colors cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 ${
                  n.is_read
                    ? "bg-gray-50 dark:bg-gray-800/50 border-gray-300 dark:border-gray-600"
                    : "bg-blue-50 dark:bg-blue-900/20 border-blue-500 dark:border-blue-600"
                }`}
              >
                <div className="flex justify-between items-start">
                  <div className="pointer-events-none">
                    <p className="font-semibold">{n.title}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 transition-colors duration-300">
                      {n.message}
                    </p>
                  </div>
                  {!n.is_read && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkAsRead([n.id]);
                      }}
                      className="p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700"
                      title="تحديد كمقروء"
                    >
                      <div className="w-2.5 h-2.5 bg-blue-500 rounded-full"></div>
                    </button>
                  )}
                </div>
                {n.type === "payment_confirmation_request" &&
                  n.related_debt_id &&
                  n.related_payment_id &&
                  !n.is_read && (
                    <div className="mt-3">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onConfirmPayment(
                            n.related_debt_id!,
                            n.related_payment_id!,
                            n.id
                          );
                        }}
                        className="btn btn-primary text-xs font-semibold py-1.5 px-3 rounded-md"
                      >
                        تأكيد استلام الدفعة
                      </button>
                    </div>
                  )}
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-2 text-left pointer-events-none transition-colors duration-300">
                  {new Date(n.created_at).toLocaleString("ar-EG", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
              </div>
            ))
          )}
        </div>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onGoBack}
            className="btn btn-primary font-semibold py-2 px-4 rounded-lg"
          >
            العودة
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotificationsPage;
