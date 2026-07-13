import React, { useState } from "react";
import { supabase } from "../supabaseClient";
import { formatIraqiPhoneNumber } from "../utils/helpers";
import { numericKeyboard } from "../utils/numericKeyboard";

interface ProfileSetupModalProps {
  defaultName?: string;
  missingFields: string[];
  onComplete: () => void;
  onSkip?: () => void;
}

const ProfileSetupModal: React.FC<ProfileSetupModalProps> = ({ defaultName, missingFields, onComplete }) => {
  const [fullName, setFullName] = useState(defaultName || "");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsName = missingFields.includes("full_name");
  const needsPhone = missingFields.includes("phone");
  const needsEmail = missingFields.includes("email");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (needsName && !fullName.trim()) {
      setError("الاسم الكامل مطلوب");
      return;
    }

    let formattedPhone: string | null = null;
    if (needsPhone) {
      formattedPhone = formatIraqiPhoneNumber(phone);
      if (!formattedPhone) {
        setError("رقم الهاتف غير صحيح. يجب أن يكون رقم عراقي (07... أو +9647...).");
        return;
      }
    }

    await saveProfile(fullName.trim(), formattedPhone, false);
    onComplete();
  };

  const handleSkip = async () => {
    setError(null);
    await saveProfile(needsName ? fullName.trim() : undefined, null, true);
    if (onSkip) onSkip();
  };

  const saveProfile = async (nameToSave: string | undefined, phoneToSave: string | null, isSkip: boolean) => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("لم يتم العثور على المستخدم");

      const updates: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (nameToSave) updates.full_name = nameToSave;
      if (phoneToSave) updates.phone = phoneToSave;

      if (nameToSave || phoneToSave) {
        const { error: upsertError } = await supabase.from("profiles").upsert({
          id: user.id,
          ...updates,
        });
        if (upsertError) throw upsertError;
      }

      const meta: Record<string, string> = {};
      if (nameToSave) meta.full_name = nameToSave;
      if (needsEmail && email.trim()) meta.email = email.trim();

      if (Object.keys(meta).length > 0) {
        const { error: metaError } = await supabase.auth.updateUser({ data: meta });
        if (metaError) throw metaError;
      }

      if (phoneToSave && !isSkip) {
        supabase.functions.invoke("link-pending-debts", {
          body: {
            record: {
              id: user.id,
              phone: phoneToSave,
              user_metadata: { full_name: nameToSave || undefined },
            },
          },
        }).then(({ error: linkError }) => {
          if (linkError) console.error("Failed to link pending debts:", linkError);
        });
      }
    } catch (err: any) {
      setError(err.error_description || err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const getTitle = () => {
    if (needsPhone && !needsName) return "أضف رقم هاتفك";
    if (needsName && !needsPhone) return "أكمل ملفك الشخصي";
    return "أكمل ملفك الشخصي";
  };

  const getDescription = () => {
    if (needsPhone) return "أضف رقم هاتفك ليتعرف عليك الآخرون بسهولة";
    if (needsName && needsEmail) return "أدخل اسمك (يمكنك ترك البريد الإلكتروني اختيارياً)";
    if (needsName) return "أدخل اسمك لإكمال التسجيل";
    return "";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div
        className="w-full max-w-md rounded-2xl p-6 shadow-xl"
        style={{ backgroundColor: "var(--card-bg-color)" }}
      >
        <div className="text-center mb-6">
          <div
            className="mx-auto w-14 h-14 rounded-xl flex items-center justify-center mb-3"
            style={{ backgroundColor: "var(--primary-color)" }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold" style={{ color: "var(--text-color)" }}>
            {getTitle()}
          </h2>
          <p className="text-sm mt-1" style={{ color: "var(--text-color-secondary)" }}>
            {getDescription()}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsName && (
            <div>
              <label className="block mb-1.5 text-sm font-medium" style={{ color: "var(--text-color-secondary)" }}>
                الاسم الكامل <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="form-input w-full p-3 rounded-xl"
                placeholder="مثال: أحمد علي"
              />
            </div>
          )}

          {needsPhone && (
            <div>
              <label className="block mb-1.5 text-sm font-medium" style={{ color: "var(--text-color-secondary)" }}>
                رقم الهاتف <span className="text-red-500">*</span>
              </label>
              <input
                type="tel" inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onFocus={() => numericKeyboard.show("phone")}
                required
                className="form-input w-full p-3 rounded-xl text-left"
                placeholder="+9647712345678"
                dir="ltr"
              />
              <p className="mt-1 text-xs" style={{ color: "var(--text-color-secondary)" }}>
                رقم هاتف عراقي (07... أو +9647...)
              </p>
            </div>
          )}

          {needsEmail && (
            <div>
              <label className="block mb-1.5 text-sm font-medium" style={{ color: "var(--text-color-secondary)" }}>
                البريد الإلكتروني <span className="text-xs" style={{ color: "var(--text-color-secondary)" }}>(اختياري)</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="form-input w-full p-3 rounded-xl text-left"
                placeholder="name@example.com"
                dir="ltr"
              />
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-400 p-3 rounded-lg">
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary w-full font-semibold py-3 px-4 rounded-xl"
          >
            {loading ? "جاري الحفظ..." : "حفظ"}
          </button>
          {onSkip && (
            <button
              type="button"
              onClick={handleSkip}
              disabled={loading}
              className="btn btn-secondary w-full font-semibold py-3 px-4 rounded-xl"
            >
              لاحقاً
            </button>
          )}
        </form>
      </div>
    </div>
  );
};

export default ProfileSetupModal;
