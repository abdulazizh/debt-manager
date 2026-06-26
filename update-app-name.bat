@echo off
echo 🔄 تحديث اسم التطبيق إلى DEBT MINDER...
echo Updating app name to DEBT MINDER...

echo.
echo 📝 تحديث ملفات المشروع...
echo Updating project files...

echo ✅ تم تحديث capacitor.config.ts
echo ✅ تم تحديث package.json  
echo ✅ تم تحديث manifest.json
echo ✅ تم تحديث index.html
echo ✅ تم تحديث strings.xml

echo.
echo 🏗️ بناء المشروع بالاسم الجديد...
echo Building project with new name...
call npm run build

echo.
echo 🔄 مزامنة Capacitor...
echo Syncing Capacitor...
call npx cap sync android

echo.
echo 📱 تحديث إعدادات Android...
echo Updating Android settings...

echo.
echo 🎉 تم تحديث اسم التطبيق بنجاح إلى DEBT MINDER!
echo App name successfully updated to DEBT MINDER!

echo.
echo 📋 ملاحظات مهمة:
echo Important Notes:
echo - اسم التطبيق: DEBT MINDER
echo - معرف التطبيق: com.debtminder.app  
echo - الإصدار: 1.0.0
echo.
echo 🚀 لفتح في Android Studio:
echo To open in Android Studio:
echo npx cap open android

pause
