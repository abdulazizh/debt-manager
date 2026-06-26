import React, { useState, useEffect } from "react";
import { Debt, QRData } from "../types";
import { formatIraqiPhoneNumber } from "../utils/helpers";
import ContactPickerModal from "./ContactPickerModal";
import { ContactService, Contact } from "../utils/contactService";
import { Capacitor } from "@capacitor/core";
import QRCodeModal from "./QRCodeModal";

interface DebtModalProps {
  onGoBack: () => void;
  onSave: (data: {
    description: string;
    phone: string;
    amount: number;
    dueDate: string;
    notes: string;
    debtDirection: "to-me" | "by-me";
  }) => void;
  debtToEdit?: any | null;
  scannedProfile?: { full_name: string; phone: string } | null;
}

const DebtModal: React.FC<DebtModalProps> = ({
  onGoBack,
  onSave,
  debtToEdit,
  scannedProfile,
}) => {
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [debtDirection, setDebtDirection] = useState<"to-me" | "by-me">(
    "to-me"
  );
  const [showContactPicker, setShowContactPicker] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);

  const isEditing = !!debtToEdit;

  // Determine if the phone number can be edited
  const isPhoneEditable =
    !isEditing ||
    debtToEdit.status === "personal_active" ||
    debtToEdit.status === "rejected" ||
    debtToEdit.status === "pending_acceptance";

  useEffect(() => {
    if (debtToEdit) {
      setDescription(debtToEdit.description);
      setPhone(debtToEdit.otherPartyPhone || "");
      setAmount(String(debtToEdit.amount));
      setDueDate(debtToEdit.due_date);
      setNotes(debtToEdit.notes || "");
      setDebtDirection(debtToEdit.type);
    } else if (scannedProfile) {
      if (scannedProfile.full_name) setDescription(scannedProfile.full_name);
      if (scannedProfile.phone) setPhone(formatIraqiPhoneNumber(scannedProfile.phone));
    }
  }, [debtToEdit, scannedProfile]);

  const handlePickContact = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        // استخدام Modal للهاتف
        setShowContactPicker(true);
      } else {
        // استخدام Web API للمتصفح
        const contact = await ContactService.pickContactFromWeb();
        if (contact) {
          if (contact.name && !description) {
            setDescription(contact.name);
          }
          if (contact.phone) {
            setPhone(formatIraqiPhoneNumber(contact.phone));
          }
        }
      }
    } catch (error) {
      console.error("خطأ في اختيار جهة الاتصال:", error);
      alert("حدث خطأ أثناء محاولة الوصول إلى جهات الاتصال.");
    }
  };

  const handleContactSelect = (contact: Contact) => {
    if (contact.name && !description) {
      setDescription(contact.name);
    }
    if (contact.phone) {
      setPhone(formatIraqiPhoneNumber(contact.phone));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      description,
      phone,
      amount: parseFloat(amount),
      dueDate,
      notes,
      debtDirection,
    });
  };

  return (
    <>
      <div className="container mx-auto p-4 max-w-2xl">
        <div className="card w-full p-6 rounded-lg shadow-xl">
          <h2 className="text-2xl font-bold text-center mb-6">
            {isEditing ? "تعديل الدين" : "إضافة دين جديد"}
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="description"
                className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300"
              >
                الوصف / اسم الطرف الآخر
              </label>
              <input
                type="text"
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="form-input w-full p-2.5 rounded-md"
                placeholder="مثال: إيجار شقة، أو اسم الشخص..."
                required
              />
            </div>

            <div>
              <label
                htmlFor="personPhone"
                className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300"
              >
                رقم هاتف الطرف الآخر (للمشاركة)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="tel"
                  id="personPhone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="form-input w-full p-2.5 rounded-md text-left"
                  placeholder="+9647..."
                  dir="ltr"
                  readOnly={!isPhoneEditable}
                />
                <button
                  type="button"
                  onClick={handlePickContact}
                  title="اختيار من جهات الاتصال"
                  className="p-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md flex-shrink-0 transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={!isPhoneEditable}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setShowQRScanner(true)}
                  title="مسح رمز QR"
                  className="p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md flex-shrink-0 transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  disabled={!isPhoneEditable}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"/></svg>
                </button>
              </div>
              {isEditing ? (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 transition-colors duration-300">
                  لا يمكن تغيير طبيعة الدين (شخصي/مشترك) بعد الإنشاء.
                </p>
              ) : (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 transition-colors duration-300">
                  اتركه فارغاً لحفظ الدين كدين شخصي، أو انقر على الأيقونة
                  لاختيار من جهات الاتصال.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="amount"
                  className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300"
                >
                  المبلغ
                </label>
                <input
                  type="number"
                  id="amount"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="form-input w-full p-2.5 rounded-md"
                  placeholder="0.00"
                  required
                  min="0.01"
                  step="any"
                />
              </div>
              <div>
                <label
                  htmlFor="due-date"
                  className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300"
                >
                  تاريخ الاستحقاق
                </label>
                <input
                  type="date"
                  id="due-date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="form-input w-full p-2.5 rounded-md"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block mb-3 text-sm font-medium text-center text-gray-600 dark:text-gray-300 transition-colors duration-300">
                اتجاه الدين
              </label>
              <div
                className={`grid grid-cols-2 gap-3 ${
                  isEditing ? "opacity-50 cursor-not-allowed" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => !isEditing && setDebtDirection("to-me")}
                  disabled={isEditing}
                  className={`p-4 rounded-lg font-semibold text-center transition-all duration-200 border-2 ${
                    debtDirection === "to-me"
                      ? "bg-green-500 dark:bg-green-600 text-white border-green-600 dark:border-green-500 scale-105 shadow-lg"
                      : "bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-300 border-transparent hover:bg-gray-300 dark:hover:bg-gray-600"
                  }`}
                >
                  دين لي
                  <span className="block text-xs font-normal opacity-80">
                    (أنا الدائن)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => !isEditing && setDebtDirection("by-me")}
                  disabled={isEditing}
                  className={`p-4 rounded-lg font-semibold text-center transition-all duration-200 border-2 ${
                    debtDirection === "by-me"
                      ? "bg-red-500 dark:bg-red-600 text-white border-red-600 dark:border-red-500 scale-105 shadow-lg"
                      : "bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-300 border-transparent hover:bg-gray-300 dark:hover:bg-gray-600"
                  }`}
                >
                  دين علي
                  <span className="block text-xs font-normal opacity-80">
                    (أنا المدين)
                  </span>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="notes"
                className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300"
              >
                ملاحظات (اختياري)
              </label>
              <textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="form-textarea w-full p-2.5 rounded-md"
                rows={2}
                placeholder="أي تفاصيل إضافية..."
              ></textarea>
            </div>

            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700 transition-colors duration-300">
              <button
                type="button"
                onClick={onGoBack}
                className="btn btn-secondary font-semibold py-2 px-4 rounded-lg"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="btn btn-primary font-semibold py-2 px-4 rounded-lg"
              >
                {isEditing ? "حفظ التعديلات" : "حفظ الدين"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Contact Picker Modal */}
      <ContactPickerModal
        isOpen={showContactPicker}
        onClose={() => setShowContactPicker(false)}
        onSelectContact={handleContactSelect}
      />

      {/* QR Scanner Modal */}
      <QRCodeModal
        isOpen={showQRScanner}
        onClose={() => setShowQRScanner(false)}
        mode="scan"
        title="مسح رمز QR"
        onScan={(data: QRData) => {
          if (data.t === 'p') {
            if (data.n && !description) setDescription(data.n);
            if (data.p) setPhone(formatIraqiPhoneNumber(data.p));
          }
          setShowQRScanner(false);
        }}
      />
    </>
  );
};

export default DebtModal;
