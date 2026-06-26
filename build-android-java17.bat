@echo off
echo 🔧 اعداد بناء Android مع Java 17...
echo Setting up Android build with Java 17...

REM تنظيف الكاش
echo 🧹 تنظيف ملفات البناء...
cd android
call gradlew clean

REM العودة للمجلد الرئيسي
cd ..

REM بناء التطبيق
echo 🏗️ بناء التطبيق...
call npm run build

REM مزامنة Capacitor
echo 🔄 مزامنة Capacitor...
call npx cap sync android

REM محاولة البناء مع فرض Java 17
echo 📱 بناء APK مع Java 17...
cd android
set JAVA_OPTS=-Dfile.encoding=UTF-8
set GRADLE_OPTS=-Xmx3072m -Dfile.encoding=UTF-8

call gradlew assembleDebug --no-configuration-cache --rerun-tasks

if %ERRORLEVEL% EQU 0 (
    echo ✅ تم البناء بنجاح!
    echo Build successful!
) else (
    echo ❌ فشل البناء - جاري المحاولة مع Android Studio...
    echo Build failed - trying with Android Studio...
    cd ..
    call npx cap open android
)

pause
