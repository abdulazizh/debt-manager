import React, { useState, useEffect } from "react";
import { ContactService, Contact } from "../utils/contactService";

interface ContactPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectContact: (contact: Contact) => void;
}

const ContactPickerModal: React.FC<ContactPickerModalProps> = ({
  isOpen,
  onClose,
  onSelectContact,
}) => {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [filteredContacts, setFilteredContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (isOpen) {
      loadContacts();
    }
  }, [isOpen]);

  useEffect(() => {
    if (searchQuery.trim()) {
      const filtered = contacts.filter(
        (contact) =>
          contact.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          contact.phone.includes(searchQuery)
      );
      setFilteredContacts(filtered);
    } else {
      setFilteredContacts(contacts);
    }
  }, [searchQuery, contacts]);

  const loadContacts = async () => {
    setLoading(true);
    setError(null);

    try {
      // التحقق من الصلاحيات أولاً
      const permissions = await ContactService.checkPermissions();

      if (!permissions.granted) {
        // طلب الصلاحيات
        const granted = await ContactService.requestPermissions();
        if (!granted) {
          setError("يجب منح إذن الوصول إلى جهات الاتصال لاستخدام هذه الميزة.");
          setLoading(false);
          return;
        }
      }

      // جلب جهات الاتصال
      const contactList = await ContactService.getContacts();
      setContacts(contactList);
      setFilteredContacts(contactList);
    } catch (err) {
      console.error("خطأ في تحميل جهات الاتصال:", err);
      setError("فشل في تحميل جهات الاتصال. تأكد من منح الصلاحيات المطلوبة.");
    } finally {
      setLoading(false);
    }
  };

  const handleContactSelect = (contact: Contact) => {
    onSelectContact(contact);
    onClose();
  };

  const handleClose = () => {
    setSearchQuery("");
    setError(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg max-w-md w-full max-h-96 overflow-hidden shadow-xl">
        {/* Header */}
        <div className="p-4 border-b dark:border-gray-700 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            اختر جهة اتصال
          </h3>
          <button
            onClick={handleClose}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M6 18L18 6M6 6l12 12"
              ></path>
            </svg>
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-4 border-b dark:border-gray-700">
          <input
            type="text"
            placeholder="البحث في جهات الاتصال..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full p-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
          />
        </div>

        {/* Content */}
        <div className="overflow-y-auto max-h-80">
          {loading && (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
              <p className="text-gray-600 dark:text-gray-400">
                جاري تحميل جهات الاتصال...
              </p>
            </div>
          )}

          {error && (
            <div className="p-4 text-center">
              <div className="text-red-600 dark:text-red-400 mb-2">
                <svg
                  className="w-8 h-8 mx-auto mb-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  ></path>
                </svg>
              </div>
              <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
              <button
                onClick={loadContacts}
                className="mt-3 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {!loading && !error && filteredContacts.length === 0 && (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">
              <svg
                className="w-12 h-12 mx-auto mb-2 opacity-50"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                ></path>
              </svg>
              <p>
                {searchQuery ? "لم يتم العثور على نتائج" : "لا توجد جهات اتصال"}
              </p>
            </div>
          )}

          {!loading &&
            !error &&
            filteredContacts.map((contact, index) => (
              <div
                key={`${contact.name}-${contact.phone}-${index}`}
                onClick={() => handleContactSelect(contact)}
                className="p-3 border-b last:border-b-0 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors"
              >
                <div className="font-medium text-gray-900 dark:text-white">
                  {contact.name}
                </div>
                <div
                  className="text-sm text-gray-500 dark:text-gray-400 text-left"
                  dir="ltr"
                >
                  {contact.phone}
                </div>
              </div>
            ))}
        </div>

        {/* Footer */}
        <div className="p-4 border-t dark:border-gray-700 text-center">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {!loading && !error && `${filteredContacts.length} جهة اتصال متاحة`}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ContactPickerModal;
