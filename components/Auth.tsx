import React, { useState, useEffect, useRef } from "react";
import { supabase } from "../supabaseClient";
import { GoEye, GoEyeClosed, GoCheck, GoX } from "react-icons/go";
import { FcGoogle } from "react-icons/fc";
import { FaWhatsapp } from "react-icons/fa";
import { formatIraqiPhoneNumber, getPhoneVariationsForSearch } from "../utils/helpers";
import { numericKeyboard } from "../utils/numericKeyboard";
import { Capacitor } from "@capacitor/core";
import { SocialLogin } from "@capgo/capacitor-social-login";
import type { GoogleLoginResponseOnline } from "@capgo/capacitor-social-login";
import { getNonce } from "../utils/auth";
import OTPInput from "./OTPInput";

const Auth: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [mode, setMode] = useState<"login" | "register">("login");
  const [authMethod, setAuthMethod] = useState<"email" | "phone">("email");

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [registerFullName, setRegisterFullName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPhone, setRegisterPhone] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState("");
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showRegisterConfirm, setShowRegisterConfirm] = useState(false);

  const passwordsMatch =
    registerPassword === registerConfirmPassword && registerConfirmPassword.length > 0;
  const passwordsDontMatch =
    registerConfirmPassword.length > 0 && registerPassword !== registerConfirmPassword;
  const canSubmitRegister =
    registerConfirmPassword.length === 0 || passwordsMatch;

  const [phoneInput, setPhoneInput] = useState("");
  const [otpValue, setOtpValue] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval>>();

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startResendTimer = () => {
    setResendTimer(60);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setResendTimer((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: loginPassword,
      });
      if (error) throw error;
    } catch (err: any) {
      if (err.message.includes("Invalid login credentials"))
        setError("بيانات الدخول غير صحيحة. الرجاء التأكد والمحاولة مرة أخرى.");
      else if (err.message.includes("Email not confirmed"))
        setError("لم يتم تأكيد بريدك الإلكتروني. الرجاء التحقق من صندوق الوارد الخاص بك.");
      else setError(err.error_description || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    if (registerPassword !== registerConfirmPassword) {
      setError("كلمة المرور وتأكيدها غير متطابقين.");
      setLoading(false);
      return;
    }
    if (registerPassword.length < 6) {
      setError("كلمة المرور يجب أن تكون 6 أحرف على الأقل.");
      setLoading(false);
      return;
    }
    const formattedPhone = formatIraqiPhoneNumber(registerPhone);
    if (!formattedPhone) {
      setError("رقم الهاتف غير صحيح. يجب أن يكون رقم عراقي (07... أو +9647...).");
      setLoading(false);
      return;
    }
    try {
      const { data, error } = await supabase.auth.signUp({
        email: registerEmail,
        password: registerPassword,
        options: { data: { full_name: registerFullName, phone: formattedPhone } },
      });
      if (error) throw error;
      if (data?.user && !data.user.identities?.length) {
        setError("هذا البريد الإلكتروني مسجل مسبقاً.");
        setLoading(false);
        return;
      }
      setSuccess("تم إنشاء الحساب بنجاح! يمكنك الآن تسجيل الدخول.");
      setTimeout(() => setMode("login"), 1500);
    } catch (err: any) {
      setError(err.error_description || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      if (Capacitor.isNativePlatform()) {
        const { rawNonce, nonceDigest } = await getNonce();

        await SocialLogin.initialize({
          google: {
            webClientId: "430921616447-mqplij6109mpscq6nevmvv6g8n9qnh8g.apps.googleusercontent.com",
            mode: "online",
          },
        });

        const response = await SocialLogin.login({
          provider: "google",
          options: {
            scopes: ["email", "profile"],
            nonce: nonceDigest,
          },
        });

        if (response.result.responseType !== "online") {
          throw new Error("فشل الحصول على رمز الدخول من Google");
        }

        const googleResult = response.result as GoogleLoginResponseOnline;
        if (!googleResult.idToken) {
          throw new Error("فشل الحصول على رمز الدخول من Google");
        }

        const { error } = await supabase.auth.signInWithIdToken({
          provider: "google",
          token: googleResult.idToken,
          nonce: rawNonce,
        });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: "https://abdulazizh.github.io/debt-manager/callback.html",
          },
        });
        if (error) throw error;
        if (data?.url) {
          window.location.href = data.url;
        }
      }
    } catch (err: any) {
      setError(err.message || "فشل تسجيل الدخول عبر Google");
      setLoading(false);
    }
  };

  const handleSendOTP = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    const formattedPhone = formatIraqiPhoneNumber(phoneInput);
    if (!formattedPhone) {
      setError("رقم الهاتف غير صحيح. يجب أن يكون رقم عراقي (07... أو +9647...).");
      setLoading(false);
      return;
    }
    try {
      const { error: fnError } = await supabase.functions.invoke("send-whatsapp-otp", {
        body: { phone: formattedPhone },
      });
      if (fnError) throw fnError;
      setOtpSent(true);
      setPhoneInput(formattedPhone);
      startResendTimer();
      setSuccess("تم إرسال رمز التحقق إلى واتساب");
    } catch (err: any) {
      setError(err.error_description || err.message || "فشل إرسال رمز التحقق");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const { data, error: fnError } = await supabase.functions.invoke("verify-whatsapp-otp", {
        body: { phone: phoneInput, code: otpValue },
      });
      if (fnError) throw fnError;
      if (!data?.email || !data?.password) throw new Error("فشل التحقق من الرمز");

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });
      if (signInError) throw signInError;
    } catch (err: any) {
      console.error("OTP login error details:", err);
      setError(err.error_description || err.message || "رمز التحقق غير صحيح");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = () => {
    if (resendTimer > 0) return;
    handleSendOTP();
  };

  return (
    <div
      className="flex items-center justify-center min-h-screen p-0 md:p-6 transition-colors duration-300"
      style={{ backgroundColor: "var(--bg-color)" }}
    >
      <div className="flex w-full max-w-4xl min-h-screen md:min-h-0 md:rounded-2xl overflow-hidden shadow-xl transition-all duration-300">
        <div className="auth-decorative hidden md:flex md:w-[45%] flex-col items-center justify-center p-10 text-center">
          <div className="relative z-10 space-y-6">
            <div className="mx-auto w-20 h-20 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-lg">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v.01M12 12v.01M12 12v.01M12 16v.01M12 16v.01M12 21a9 9 0 110-18 9 9 0 010 18z" />
              </svg>
            </div>
            <h1 className="text-3xl font-bold text-white">مدير الديون</h1>
            <p className="text-lg text-white/80 max-w-xs leading-relaxed">
              تابع ديونك بسهولة، ذكّر أصدقاءك، وحافظ على علاقاتك المالية منظمة.
            </p>
            <div className="flex items-center gap-2 justify-center text-white/60 text-sm pt-4">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              <span>آمن ومجاني بالكامل</span>
            </div>
          </div>
        </div>

        <div
          className="flex-1 flex items-center justify-center p-6 md:p-10"
          style={{ backgroundColor: "var(--card-bg-color)" }}
        >
          <div className="w-full max-w-sm animate-fade-in">
            <div className="md:hidden text-center mb-8">
              <div
                className="mx-auto w-12 h-12 rounded-xl flex items-center justify-center shadow-md mb-3"
                style={{ backgroundColor: "var(--primary-color)" }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v.01M12 12v.01M12 12v.01M12 16v.01M12 16v.01M12 21a9 9 0 110-18 9 9 0 010 18z" />
                </svg>
              </div>
            </div>

            {/* Auth method tabs */}
            <div className="flex mb-6 rounded-xl overflow-hidden border" style={{ borderColor: "var(--card-border-color)" }}>
              <button
                onClick={() => { setAuthMethod("email"); setError(null); setSuccess(null); setOtpSent(false); }}
                className="flex-1 py-2.5 text-sm font-medium transition-all duration-200"
                style={{
                  backgroundColor: authMethod === "email" ? "var(--primary-color)" : "transparent",
                  color: authMethod === "email" ? "#fff" : "var(--text-color-secondary)",
                }}
              >
                بريد إلكتروني
              </button>
              <button
                onClick={() => { setAuthMethod("phone"); setError(null); setSuccess(null); setMode("login"); }}
                className="flex-1 py-2.5 text-sm font-medium transition-all duration-200"
                style={{
                  backgroundColor: authMethod === "phone" ? "var(--primary-color)" : "transparent",
                  color: authMethod === "phone" ? "#fff" : "var(--text-color-secondary)",
                }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <FaWhatsapp size={14} />
                  واتساب
                </span>
              </button>
            </div>

            {authMethod === "email" && (() => {
              if (mode === "login") {
                return (
                  <>
                    <div className="text-center mb-8">
                      <h2 className="text-xl font-bold" style={{ color: "var(--text-color)" }}>
                        مرحباً بعودتك
                      </h2>
                      <p className="text-sm mt-1" style={{ color: "var(--text-color-secondary)" }}>
                        سجل دخولك لمتابعة ديونك
                      </p>
                    </div>
                    <form onSubmit={handleLogin} className="space-y-4">
                      <div>
                        <label htmlFor="loginEmail" className="block mb-1.5 text-sm font-medium" style={{ color: "var(--text-color-secondary)" }}>
                          البريد الإلكتروني
                        </label>
                        <input
                          id="loginEmail" type="email" value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)} required
                          className="form-input w-full p-3 rounded-xl text-left" placeholder="name@example.com" dir="ltr"
                        />
                      </div>
                      <div>
                        <label htmlFor="loginPassword" className="block mb-1.5 text-sm font-medium" style={{ color: "var(--text-color-secondary)" }}>
                          كلمة المرور
                        </label>
                        <div className="relative">
                          <input
                            id="loginPassword" type={showLoginPassword ? "text" : "password"} value={loginPassword}
                            onChange={(e) => setLoginPassword(e.target.value)} required
                            className="form-input w-full p-3 rounded-xl text-left pl-11" placeholder="●●●●●●●●" dir="ltr"
                          />
                          <button type="button" onClick={() => setShowLoginPassword(!showLoginPassword)}
                            className="absolute inset-y-0 left-0 flex items-center px-3.5 transition-colors duration-200"
                            style={{ color: "var(--text-color-secondary)" }} tabIndex={-1}>
                            {showLoginPassword ? <GoEyeClosed size={20} /> : <GoEye size={20} />}
                          </button>
                        </div>
                      </div>
                      {error && (
                        <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-400 p-3 rounded-lg">
                          <GoX size={18} className="shrink-0" /><span>{error}</span>
                        </div>
                      )}
                      <button type="submit" className="btn btn-primary w-full font-semibold py-3 px-4 rounded-xl" disabled={loading}>
                        {loading ? (
                          <span className="flex items-center justify-center gap-2">
                            <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            جاري تسجيل الدخول...
                          </span>
                        ) : "تسجيل الدخول"}
                      </button>
                      <div className="auth-divider">
                        <span className="text-xs font-medium" style={{ color: "var(--text-color-secondary)" }}>أو</span>
                      </div>
                      <button type="button" onClick={handleGoogleSignIn} disabled={loading}
                        className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-xl border transition-all duration-200 font-medium hover:shadow-md"
                        style={{ borderColor: "var(--card-border-color)", color: "var(--text-color)" }}>
                        <FcGoogle size={20} /><span>متابعة مع Google</span>
                      </button>
                      <p className="text-center text-sm pt-2" style={{ color: "var(--text-color-secondary)" }}>
                        ليس لديك حساب؟
                        <button type="button" onClick={() => { setMode("register"); setError(null); setSuccess(null); }}
                          className="font-semibold mr-1" style={{ color: "var(--primary-color)" }}>
                          أنشئ حساباً
                        </button>
                      </p>
                    </form>
                  </>
                );
              }
              return (
                <>
                  <div className="text-center mb-8">
                    <h2 className="text-xl font-bold" style={{ color: "var(--text-color)" }}>إنشاء حساب جديد</h2>
                    <p className="text-sm mt-1" style={{ color: "var(--text-color-secondary)" }}>أنشئ حساباً وابدأ بتتبع ديونك</p>
                  </div>
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div>
                      <label className="block mb-1.5 text-sm font-medium" style={{ color: "var(--text-color-secondary)" }}>الاسم الكامل</label>
                      <input type="text" value={registerFullName} onChange={(e) => setRegisterFullName(e.target.value)} required
                        className="form-input w-full p-3 rounded-xl" placeholder="مثال: أحمد علي" />
                    </div>
                    <div>
                      <label className="block mb-1.5 text-sm font-medium" style={{ color: "var(--text-color-secondary)" }}>البريد الإلكتروني</label>
                      <input type="email" value={registerEmail} onChange={(e) => setRegisterEmail(e.target.value)} required
                        className="form-input w-full p-3 rounded-xl text-left" placeholder="name@example.com" dir="ltr" />
                    </div>
                    <div>
                      <label className="block mb-1.5 text-sm font-medium" style={{ color: "var(--text-color-secondary)" }}>رقم الهاتف</label>
                       <input type="tel" inputMode="numeric" value={registerPhone} onChange={(e) => setRegisterPhone(e.target.value)} onFocus={() => numericKeyboard.show("phone")} required
                        className="form-input w-full p-3 rounded-xl text-left" placeholder="+9647712345678" dir="ltr" />
                      <p className="mt-1 text-xs" style={{ color: "var(--text-color-secondary)" }}>رقم هاتف عراقي (07... أو +9647...)</p>
                    </div>
                    <div>
                      <label className="block mb-1.5 text-sm font-medium" style={{ color: "var(--text-color-secondary)" }}>كلمة المرور</label>
                      <div className="relative">
                        <input type={showRegisterPassword ? "text" : "password"} value={registerPassword}
                          onChange={(e) => setRegisterPassword(e.target.value)} required minLength={6}
                          className="form-input w-full p-3 rounded-xl text-left pl-11" placeholder="6 أحرف على الأقل" dir="ltr" />
                        <button type="button" onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                          className="absolute inset-y-0 left-0 flex items-center px-3.5" style={{ color: "var(--text-color-secondary)" }} tabIndex={-1}>
                          {showRegisterPassword ? <GoEyeClosed size={20} /> : <GoEye size={20} />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block mb-1.5 text-sm font-medium" style={{ color: "var(--text-color-secondary)" }}>تأكيد كلمة المرور</label>
                      <div className="relative">
                        <input type={showRegisterConfirm ? "text" : "password"} value={registerConfirmPassword}
                          onChange={(e) => setRegisterConfirmPassword(e.target.value)} required
                          className={`form-input w-full p-3 rounded-xl text-left pl-11 pr-11 transition-all duration-200 ${
                            passwordsDontMatch ? "!border-red-400" : passwordsMatch ? "!border-green-400" : ""
                          }`} placeholder="أعد إدخال كلمة المرور" dir="ltr" />
                        <button type="button" onClick={() => setShowRegisterConfirm(!showRegisterConfirm)}
                          className="absolute inset-y-0 left-0 flex items-center px-3.5" style={{ color: "var(--text-color-secondary)" }} tabIndex={-1}>
                          {showRegisterConfirm ? <GoEyeClosed size={20} /> : <GoEye size={20} />}
                        </button>
                        {registerConfirmPassword.length > 0 && (
                          <span className="absolute inset-y-0 right-0 flex items-center px-3.5">
                            {passwordsMatch ? <GoCheck size={20} className="text-green-500" /> : <GoX size={20} className="text-red-500" />}
                          </span>
                        )}
                      </div>
                      {passwordsDontMatch && <p className="mt-1.5 text-xs text-red-500">كلمة المرور غير متطابقة</p>}
                      {passwordsMatch && <p className="mt-1.5 text-xs text-green-500">كلمة المرور متطابقة ✓</p>}
                    </div>
                    {(error || success) && (
                      <div className={`flex items-center gap-2 text-sm p-3 rounded-lg ${
                        success ? "text-green-600 bg-green-50 dark:bg-green-900/30 dark:text-green-400"
                          : "text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-400"
                      }`}>
                        {success ? <GoCheck size={18} className="shrink-0" /> : <GoX size={18} className="shrink-0" />}
                        <span>{success || error}</span>
                      </div>
                    )}
                    <button type="submit" className="btn btn-primary w-full font-semibold py-3 px-4 rounded-xl" disabled={loading || !canSubmitRegister}>
                      {loading ? (
                        <span className="flex items-center justify-center gap-2">
                          <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          جاري إنشاء الحساب...
                        </span>
                      ) : "إنشاء حساب"}
                    </button>
                    <div className="auth-divider">
                      <span className="text-xs font-medium" style={{ color: "var(--text-color-secondary)" }}>أو</span>
                    </div>
                    <button type="button" onClick={handleGoogleSignIn} disabled={loading}
                      className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-xl border transition-all duration-200 font-medium hover:shadow-md"
                      style={{ borderColor: "var(--card-border-color)", color: "var(--text-color)" }}>
                      <FcGoogle size={20} /><span>متابعة مع Google</span>
                    </button>
                    <p className="text-center text-sm pt-2" style={{ color: "var(--text-color-secondary)" }}>
                      لديك حساب بالفعل؟
                      <button type="button" onClick={() => { setMode("login"); setError(null); setSuccess(null); }}
                        className="font-semibold mr-1" style={{ color: "var(--primary-color)" }}>
                        سجل الدخول
                      </button>
                    </p>
                  </form>
                </>
              );
            })()}

            {authMethod === "phone" && (
              <div>
                <div className="text-center mb-8">
                  <h2 className="text-xl font-bold" style={{ color: "var(--text-color)" }}>
                    {otpSent ? "أدخل رمز التحقق" : "تسجيل الدخول برقم الهاتف"}
                  </h2>
                  <p className="text-sm mt-1" style={{ color: "var(--text-color-secondary)" }}>
                    {otpSent
                      ? "تم إرسال رمز مكون من 6 أرقام إلى واتساب"
                      : "أدخل رقم هاتفك لاستقبال رمز تحقق عبر واتساب"}
                  </p>
                </div>

                {!otpSent && (
                  <form onSubmit={(e) => { e.preventDefault(); handleSendOTP(); }} className="space-y-4">
                    <div>
                      <label className="block mb-1.5 text-sm font-medium" style={{ color: "var(--text-color-secondary)" }}>
                        رقم الهاتف
                      </label>
                      <input
                        type="tel" inputMode="numeric" value={phoneInput} onChange={(e) => setPhoneInput(e.target.value)} onFocus={() => numericKeyboard.show("phone")} required
                        className="form-input w-full p-3 rounded-xl text-left" placeholder="+9647712345678" dir="ltr"
                      />
                      <p className="mt-1 text-xs" style={{ color: "var(--text-color-secondary)" }}>
                        رقم هاتف عراقي (07... أو +9647...)
                      </p>
                    </div>
                    {error && (
                      <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-400 p-3 rounded-lg">
                        <GoX size={18} className="shrink-0" /><span>{error}</span>
                      </div>
                    )}
                    {success && (
                      <div className="flex items-center gap-2 text-sm text-green-600 bg-green-50 dark:bg-green-900/30 dark:text-green-400 p-3 rounded-lg">
                        <GoCheck size={18} className="shrink-0" /><span>{success}</span>
                      </div>
                    )}
                    <button type="submit" className="btn btn-primary w-full font-semibold py-3 px-4 rounded-xl" disabled={loading}>
                      {loading ? (
                        <span className="flex items-center justify-center gap-2">
                          <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          جاري الإرسال...
                        </span>
                      ) : "إرسال رمز التحقق"}
                    </button>
                    <div className="auth-divider">
                      <span className="text-xs font-medium" style={{ color: "var(--text-color-secondary)" }}>أو</span>
                    </div>
                    <button type="button" onClick={handleGoogleSignIn} disabled={loading}
                      className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded-xl border transition-all duration-200 font-medium hover:shadow-md"
                      style={{ borderColor: "var(--card-border-color)", color: "var(--text-color)" }}>
                      <FcGoogle size={20} /><span>متابعة مع Google</span>
                    </button>
                  </form>
                )}

                {otpSent && (
                  <form onSubmit={(e) => { e.preventDefault(); handleVerifyOTP(); }} className="space-y-4">
                    <OTPInput value={otpValue} onChange={setOtpValue} disabled={loading} />
                    {error && (
                      <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-400 p-3 rounded-lg">
                        <GoX size={18} className="shrink-0" /><span>{error}</span>
                      </div>
                    )}
                    {success && (
                      <div className="flex items-center gap-2 text-sm text-green-600 bg-green-50 dark:bg-green-900/30 dark:text-green-400 p-3 rounded-lg">
                        <GoCheck size={18} className="shrink-0" /><span>{success}</span>
                      </div>
                    )}
                    <button type="submit" className="btn btn-primary w-full font-semibold py-3 px-4 rounded-xl" disabled={loading || otpValue.length < 6}>
                      {loading ? (
                        <span className="flex items-center justify-center gap-2">
                          <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          جاري التحقق...
                        </span>
                      ) : "تأكيد"}
                    </button>
                    <div className="text-center">
                      {resendTimer > 0 ? (
                        <span className="text-sm" style={{ color: "var(--text-color-secondary)" }}>
                          إعادة الإرسال بعد {resendTimer} ثانية
                        </span>
                      ) : (
                        <button type="button" onClick={handleResendOTP} disabled={loading}
                          className="text-sm font-medium" style={{ color: "var(--primary-color)" }}>
                          إعادة إرسال الرمز
                        </button>
                      )}
                    </div>
                    <button type="button" onClick={() => { setOtpSent(false); setOtpValue(""); setError(null); setSuccess(null); }}
                      className="w-full text-sm py-2" style={{ color: "var(--text-color-secondary)" }}>
                      تغيير رقم الهاتف
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Auth;
