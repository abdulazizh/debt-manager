import React, { useState, useEffect } from 'react';
import { SupabaseProfile, Profile } from '../types';
import { supabase } from '../supabaseClient';
import { encodeProfileQR } from '../utils/qrUtils';
import { numericKeyboard } from '../utils/numericKeyboard';
import QRCodeModal from './QRCodeModal';
import { Capacitor } from '@capacitor/core';

interface ProfilePageProps {
    onGoBack: () => void;
    profile: SupabaseProfile | null;
    onSave: (updates: { full_name: string; phone: string; username: string; avatar_url?: string; email: string; }) => Promise<void>;
    onScanProfile?: (data: { full_name: string; phone: string }) => void;
}

const ProfilePage: React.FC<ProfilePageProps> = ({ onGoBack, profile, onSave, onScanProfile }) => {
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [avatarFile, setAvatarFile] = useState<File | null>(null);

    const [qrModalMode, setQrModalMode] = useState<'display' | 'scan' | null>(null);

    useEffect(() => {
        const fetchUserData = async () => {
            if (profile) {
                setFullName(profile.full_name || '');
                setPhone(profile.phone || '');
                setUsername(profile.username || '');
            }
            // FIX: supabase.auth.getSession() is the correct method in v2. The error was likely due to incorrect type imports elsewhere.
            const { data: { session } } = await supabase.auth.getSession();
            setEmail(session?.user?.email || '');
        };
        fetchUserData();
    }, [profile]);

    const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files && event.target.files.length > 0) {
            setAvatarFile(event.target.files[0]);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        let avatarUrl: string | undefined = profile?.avatar_url;

        if (avatarFile) {
            setUploading(true);

            if (!profile?.id) {
                alert("خطأ: لا يمكن رفع الصورة لأن معرّف المستخدم غير متوفر. يرجى المحاولة مرة أخرى.");
                setLoading(false);
                setUploading(false);
                return;
            }

            try {
                const fileExt = avatarFile.name.split('.').pop();
                const filePath = `${profile.id}/${new Date().getTime()}.${fileExt}`;

                const { error: uploadError } = await supabase.storage
                    .from('avatars')
                    .upload(filePath, avatarFile, { upsert: true });

                if (uploadError) throw uploadError;

                const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
                avatarUrl = data.publicUrl;

            } catch (error: any) {
                if (error && typeof error.message === 'string' && error.message.includes('Bucket not found')) {
                    alert("خطأ في تهيئة التخزين: حاوية تخزين الصور ('avatars') غير موجودة. هذه مشكلة تتطلب إعدادًا في لوحة تحكم Supabase.");
                } else {
                    alert(`خطأ في رفع الصورة: ${error.message || 'حدث خطأ غير معروف'}`);
                }
                setLoading(false);
                setUploading(false);
                return;
            } finally {
                setUploading(false);
            }
        }

        try {
            await onSave({
                full_name: fullName,
                phone,
                username,
                avatar_url: avatarUrl,
                email,
            });
            alert('تم تحديث الملف الشخصي بنجاح!');
            setAvatarFile(null);
            onGoBack();
        } catch (error: any) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };
    
    const handleLogout = async () => {
        // FIX: supabase.auth.signOut() is the correct method in v2. The error was likely due to incorrect type imports elsewhere.
        await supabase.auth.signOut();
    };

    return (
        <>
        <div className="container mx-auto p-4 max-w-2xl">
            <div className="card w-full p-6 rounded-lg shadow-xl">
                {!profile ? (
                    <p>جاري تحميل الملف الشخصي...</p>
                ) : (
                    <>
                         <form onSubmit={handleSave} className="space-y-6">
                            <div className="flex flex-col items-center space-y-4">
                                <img
                                    src={avatarFile ? URL.createObjectURL(avatarFile) : profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(fullName || email)}&background=random&color=fff`}
                                    alt="Profile Avatar"
                                    className="w-32 h-32 rounded-full object-cover border-4 border-gray-200 dark:border-gray-700 shadow-sm transition-colors duration-300"
                                />
                                <label htmlFor="avatar-upload" className="cursor-pointer btn btn-secondary text-sm font-semibold py-2 px-4 rounded-lg">
                                    {uploading ? 'جاري الرفع...' : 'تغيير الصورة'}
                                </label>
                                <input
                                    id="avatar-upload"
                                    type="file"
                                    accept="image/png, image/jpeg"
                                    onChange={handleAvatarChange}
                                    disabled={uploading || loading}
                                    className="hidden"
                                />
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label htmlFor="email" className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300">البريد الإلكتروني (اختياري)</label>
                                    <input type="email" id="email" value={email} onChange={(e) => setEmail(e.target.value)} className="form-input w-full p-2.5 rounded-md" />
                                    <p className="mt-1 text-xs text-gray-600 dark:text-gray-400 transition-colors duration-300">سيتم إرسال رابط تأكيد عند تغيير البريد الإلكتروني.</p>
                                </div>
                                <div>
                                    <label htmlFor="full-name" className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300">الاسم الكامل</label>
                                    <input type="text" id="full-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="form-input w-full p-2.5 rounded-md" placeholder="اسمك الذي سيظهر للمستخدمين الآخرين" required />
                                </div>
                                 <div>
                                    <label htmlFor="phone" className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300">رقم الهاتف</label>
                                     <input type="tel" inputMode="numeric" id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} onFocus={() => numericKeyboard.show("phone")} className="form-input w-full p-2.5 rounded-md" placeholder="مثال: +9647712345678" />
                                    <p className="mt-1 text-xs text-gray-600 dark:text-gray-400 transition-colors duration-300">سيتم استخدام رقم هاتفك للديون المشتركة.</p>
                                </div>
                                <div>
                                    <label htmlFor="username" className="block mb-2 text-sm font-medium text-gray-600 dark:text-gray-300 transition-colors duration-300">اسم المستخدم (اختياري)</label>
                                    <input type="text" id="username" value={username} onChange={(e) => setUsername(e.target.value)} className="form-input w-full p-2.5 rounded-md" />
                                </div>
                            </div>
                             <div className="pt-4 flex justify-end gap-3 mt-4 border-t border-gray-200 dark:border-gray-700 transition-colors duration-300">
                                <button type="button" onClick={onGoBack} className="btn btn-secondary font-semibold py-2 px-4 rounded-lg">إلغاء</button>
                                <button type="submit" className="btn btn-primary font-semibold py-2 px-4 rounded-lg" disabled={loading || uploading}>
                                    {loading ? '...جاري الحفظ' : 'حفظ التغييرات'}
                                </button>
                            </div>
                        </form>

                        <div className="mt-6 pt-6 border-t border-dashed border-gray-300 dark:border-gray-600 transition-colors duration-300 space-y-3">
                            <div className="grid grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setQrModalMode('display')}
                                    className="btn btn-secondary font-semibold py-2 px-4 rounded-lg flex items-center justify-center gap-2"
                                    disabled={loading}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"/></svg>
                                    رمز QR
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setQrModalMode('scan')}
                                    className="btn btn-secondary font-semibold py-2 px-4 rounded-lg flex items-center justify-center gap-2"
                                    disabled={loading}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                                    مسح QR
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="w-full btn btn-danger font-semibold py-2 px-4 rounded-lg"
                                disabled={loading}
                            >
                                تسجيل الخروج
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>

        {profile && qrModalMode === 'display' && (
            <QRCodeModal
                isOpen={true}
                onClose={() => setQrModalMode(null)}
                mode="display"
                qrData={encodeProfileQR(profile as Profile)}
                title="رمز QR الخاص بي"
            />
        )}

        {qrModalMode === 'scan' && (
            <QRCodeModal
                isOpen={true}
                onClose={() => setQrModalMode(null)}
                mode="scan"
                title="مسح رمز QR"
                onScan={(data) => {
                    if (data.t === 'p' && onScanProfile) {
                        onScanProfile({ full_name: data.n, phone: data.p });
                    }
                    setQrModalMode(null);
                    onGoBack();
                }}
            />
        )}
        </>
    );
};

export default ProfilePage;