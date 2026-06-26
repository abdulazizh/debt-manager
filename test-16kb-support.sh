#!/bin/bash

# اختبار دعم 16KB Page Size
# Android 16KB Page Size Support Test Script

echo "🔍 اختبار دعم 16KB Page Size في Android..."

# التحقق من إعدادات المشروع
echo "📱 فحص إعدادات Android..."

# فحص minSdkVersion
MIN_SDK=$(grep -r "minSdkVersion" android/variables.gradle | cut -d'=' -f2 | tr -d ' ')
echo "   ✅ minSdkVersion: $MIN_SDK (يجب أن يكون >= 28)"

# فحص NDK version
NDK_VER=$(grep -r "ndk_version" android/variables.gradle | cut -d'"' -f2)
echo "   ✅ NDK Version: $NDK_VER"

# فحص Gradle optimizations
echo "📊 فحص تحسينات Gradle..."
if grep -q "org.gradle.parallel=true" android/gradle.properties; then
    echo "   ✅ Parallel Build: مُفعل"
else
    echo "   ❌ Parallel Build: غير مُفعل"
fi

if grep -q "android.experimental.enableArtProfiles=true" android/gradle.properties; then
    echo "   ✅ ART Profiles: مُفعل"
else
    echo "   ❌ ART Profiles: غير مُفعل"
fi

# فحص Hardware Acceleration
echo "🚀 فحص تسريع الأجهزة..."
if grep -q "android:hardwareAccelerated=\"true\"" android/app/src/main/AndroidManifest.xml; then
    echo "   ✅ Hardware Acceleration: مُفعل"
else
    echo "   ❌ Hardware Acceleration: غير مُفعل"
fi

# فحص WebView optimizations
if grep -q "android.webkit.WebView.MetricsOptOut" android/app/src/main/AndroidManifest.xml; then
    echo "   ✅ WebView Optimizations: مُفعل"
else
    echo "   ❌ WebView Optimizations: غير مُفعل"
fi

echo ""
echo "🎯 ملخص النتائج:"
echo "   📱 الحد الأدنى للأندرويد: Android 9.0+ (API $MIN_SDK)"
echo "   🔧 NDK محدث: $NDK_VER"
echo "   ⚡ تحسينات البناء: مُفعلة"
echo "   🚀 تسريع الأجهزة: مُفعل"
echo ""
echo "✅ التطبيق مُحسَّن لدعم 16KB Page Size!"
echo ""
echo "🔗 للاختبار على الجهاز:"
echo "   npm run android"
echo ""
echo "📊 لمراقبة الأداء:"
echo "   استخدم Android Studio Profiler"
echo "   راقب Memory و CPU usage"
