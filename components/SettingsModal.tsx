import React, { useRef } from "react";
import { Settings, Debt, Profile } from "../types";
import { ReminderPreferences } from "../types";

interface SettingsPageProps {
  onGoBack: () => void;
  settings: Settings;
  onSave: (settings: Settings) => void;
  onImport: (data: { debts: Debt[]; settings: Settings }) => void;
  allData: { debts: Debt[]; settings: Settings; profile: Profile | null };
  onDeleteAll: () => void;
}

const SettingsPage: React.FC<SettingsPageProps> = ({
  onGoBack,
  settings,
  onSave,
  onImport,
  allData,
  onDeleteAll,
}) => {
  const importFileRef = useRef<HTMLInputElement>(null);

  const handleSettingsChange = (key: keyof Settings, value: any) => {
    if (key === "reminderPreferences") {
      onSave({ ...settings, reminderPreferences: { ...settings.reminderPreferences, ...value } });
    } else {
      onSave({ ...settings, [key]: value });
    }
  };

  const handleThemeToggle = () => {
    handleSettingsChange(
      "theme",
      settings.theme === "light" ? "dark" : "light"
    );
  };

  const handleExport = (format: "json" | "csv") => {
    if (format === "csv") {
      let csvContent = "data:text/csv;charset=utf-8,";
      csvContent +=
        "ID,Description,Amount,Status,CreationDate,DueDate,TotalPaid\n";

      allData.debts.forEach((debt) => {
        const totalPaid = debt.payments.reduce(
          (sum, p) => sum + (p.status === "confirmed" ? p.amount : 0),
          0
        );
        const row = [
          debt.id,
          `"${debt.description.replace(/"/g, '""')}"`,
          debt.amount,
          debt.status,
          debt.created_at,
          debt.due_date,
          totalPaid,
        ].join(",");
        csvContent += row + "\r\n";
      });

      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", "debts_export.csv");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    if (format === "json") {
      const dataToExport = {
        version: "2.0",
        debts: allData.debts,
        settings: allData.settings,
      };
      const dataStr = JSON.stringify(dataToExport, null, 2);
      const dataUri =
        "data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataToExport, null, 2));
      const exportFileDefaultName = "debt_manager_backup.json";
      const linkElement = document.createElement("a");
      linkElement.setAttribute("href", dataUri);
      linkElement.setAttribute("download", exportFileDefaultName);
      linkElement.click();
    }
  };

  const handleImportClick = () => {
    importFileRef.current?.click();
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const importedData = JSON.parse(event.target?.result as string);
          if (
            importedData &&
            Array.isArray(importedData.debts) &&
            importedData.settings &&
            importedData.version === "2.0"
          ) {
            onImport(importedData);
          } else {
            throw new Error(
              "الملف غير متوافق أو قديم. يرجى التأكد من أن الملف تم تصديره من نسخة حديثة من التطبيق."
            );
          }
        } catch (err: any) {
          alert(
            `ملف JSON غير صالح أو لا يطابق البنية المطلوبة. الخطأ: ${err.message}`
          );
        }
      };
      reader.readAsText(file);
    }
    e.target.value = "";
  };

  const reminderDays = [7, 3, 1];

  return (
    <div className="container mx-auto p-4 max-w-2xl">
      <div className="card w-full p-6 rounded-lg shadow-xl">
        <div className="space-y-6">
          <div>
            <h4 className="text-lg font-semibold mb-2">العرض</h4>
            <div className="flex items-center justify-between">
              <label
                htmlFor="show-decimals-toggle"
                className="text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300"
              >
                عرض الكسور العشرية
              </label>
              <input
                type="checkbox"
                id="show-decimals-toggle"
                className="form-input h-4 w-4 rounded"
                checked={settings.showDecimals}
                onChange={(e) =>
                  handleSettingsChange("showDecimals", e.target.checked)
                }
              />
            </div>
          </div>
          <div>
            <h4 className="text-lg font-semibold mb-2">المظهر</h4>
            <button
              onClick={handleThemeToggle}
              className="btn btn-secondary w-full font-semibold py-2 px-4 rounded-lg"
            >
              التبديل إلى الوضع{" "}
              {settings.theme === "light" ? "الداكن" : "الفاتح"}
            </button>
          </div>
          <p className="mt-1 text-xs text-gray-600 dark:text-gray-400 transition-colors duration-300">
            ملاحظة: يمكنك استخدام تنسيقات واتساب مثل{" "}
            <code>*للنص العريض*</code> و <code>_للنص المائل_</code> لجعل
            رسالتك مخصصة.
          </p>
        </div>
      </div>

      <div>
        <h4 className="text-lg font-semibold mb-2">تفضيلات التذكيرات التلقائية</h4>
        <div className="space-y-4">
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300">
              تفعيل التذكيرات التلقائية للديون المستحقة
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="form-input h-4 w-4 rounded"
                checked={settings.reminderPreferences?.enabled ?? true}
                onChange={(e) =>
                  handleSettingsChange("reminderPreferences", {
                    ...settings.reminderPreferences,
                    enabled: e.target.checked,
                  })
                }
              />
              <span className="text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300">
                تفعيل التذكيرات التلقائية
              </span>
            </label>
          </div>

          <div>
            <label className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300">
              التذكير قبل الاستحقاق (بالأيام)
            </label>
            <div className="flex flex-wrap gap-2">
              {[7, 3, 1].map((days) => (
                <label key={days} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="form-input h-4 w-4 rounded"
                    checked={settings.reminderPreferences?.daysBeforeDue?.includes(days) ?? true}
                    onChange={(e) =>
                      handleSettingsChange("reminderPreferences", {
                        ...settings.reminderPreferences,
                        daysBeforeDue: e.target.checked
                          ? [...(settings.reminderPreferences?.daysBeforeDue || []), days]
                          : (settings.reminderPreferences?.daysBeforeDue || []).filter((d: number) => d !== days),
                      })
                    }
                  />
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300">
                    قبل {days} {days === 1 ? "يوم" : "أيام"}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="form-input h-4 w-4 rounded"
                checked={settings.reminderPreferences?.notifyOnDueDate ?? true}
                onChange={(e) =>
                  handleSettingsChange("reminderPreferences", {
                    ...settings.reminderPreferences,
                    notifyOnDueDate: e.target.checked,
                  })
                }
              />
              <span className="text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300">
                التذكير في يوم الاستحقاق
              </span>
            </label>
          </div>

          <div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="form-input h-4 w-4 rounded"
                checked={settings.reminderPreferences?.includeOverdue ?? true}
                onChange={(e) =>
                  handleSettingsChange("reminderPreferences", {
                    ...settings.reminderPreferences,
                    includeOverdue: e.target.checked,
                  })
                }
              />
              <span className="text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300">
                التذكير بالديون المتأخرة (المتأخرة)
              </span>
            </label>
          </div>
        </div>
      </div>

      <div>
        <label
          htmlFor="currency-symbol"
          className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300"
        >
          رمز العملة
        </label>
        <input
          type="text"
          id="currency-symbol"
          className="form-input w-full p-2.5 rounded-md"
          placeholder="مثال: د.ع"
          value={settings.currency}
          onChange={(e) => handleSettingsChange("currency", e.target.value)}
        />
      </div>
      <div>
        <h4 className="text-lg font-semibold mb-2">إدارة البيانات</h4>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={handleImportClick}
            className="btn btn-secondary font-semibold py-2 px-4 rounded-lg"
          >
            استيراد (JSON)
          </button>
          <input
            type="file"
            ref={importFileRef}
            onChange={handleFileImport}
            className="hidden"
            accept=".json"
          />
          <button
            onClick={() => handleExport("json")}
            className="btn btn-secondary font-semibold py-2 px-4 rounded-lg"
          >
            تصدير (JSON)
          </button>
          <button
            onClick={() => handleExport("csv")}
            className="btn btn-secondary font-semibold py-2 px-4 rounded-lg col-span-2"
          >
            تصدير كـ CSV (للديون النشطة)
          </button>
          <p className="col-span-2 text-xs text-gray-600 dark:text-gray-400 mt-1 transition-colors duration-300">
            تصدير JSON هو النسخة الاحتياطية الكاملة التي يمكن استيرادها
            لاحقًا.
          </p>
        </div>
      </div>

      <div>
        <h4 className="text-lg font-semibold text-red-500 dark:text-red-400 mb-2 transition-colors duration-300">
          منطقة الخطر
        </h4>
        <button
          onClick={onDeleteAll}
          className="btn btn-danger w-full font-semibold py-2 px-4 rounded-lg"
        >
          حذف كل بيانات الديون
        </button>
      </div>
      <div className="mt-8 flex justify-end flex-shrink-0">
        <button
          type="button"
          onClick={onGoBack}
          className="btn btn-primary font-semibold py-2 px-4 rounded-lg"
        >
          العودة
        </button>
      </div>
    </div>
  );
};

export default SettingsPage;