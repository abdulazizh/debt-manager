@echo off
echo 🚀 فتح Android Studio مع مشروع مدير الديون...
echo Opening Android Studio with Debt Manager project...

echo.
echo 🏗️ بناء التطبيق أولاً...
call npm run build

echo.
echo 🔄 مزامنة Capacitor...
call npx cap sync android

echo.
echo 📱 فتح Android Studio...
call npx cap open android

echo.
echo ✅ تم! Android Studio سيفتح الآن مع المشروع
echo Done! Android Studio will now open with the project
echo.
echo 📋 ملاحظات مهمة:
echo Important Notes:
echo - تأكد من تشغيل التطبيق على جهاز Android 9+ للحصول على أفضل أداء
echo - استخدم Android Profiler لمراقبة تحسينات 16KB Page Size
echo - يدعم التطبيق الآن جميع ميزات Android الحديثة
pause
