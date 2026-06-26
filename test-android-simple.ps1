#!/usr/bin/env pwsh

# سكريبت اختبار دعم 16KB Page Size على Android
Write-Host "🚀 اختبار دعم 16KB Page Size..." -ForegroundColor Green

# بناء التطبيق
Write-Host "🏗️ بناء التطبيق..." -ForegroundColor Yellow
npm run build

# مزامنة Capacitor
Write-Host "🔄 مزامنة Capacitor..." -ForegroundColor Yellow
npx cap sync android

# فحص الإعدادات
Write-Host "🔍 فحص إعدادات 16KB..." -ForegroundColor Yellow

$variablesContent = Get-Content "android\variables.gradle" -Raw -ErrorAction SilentlyContinue
if ($variablesContent -and $variablesContent.Contains("minSdkVersion = 28")) {
    Write-Host "✅ minSdkVersion = 28 (يدعم 16KB)" -ForegroundColor Green
}

$buildContent = Get-Content "android\app\build.gradle" -Raw -ErrorAction SilentlyContinue  
if ($buildContent -and $buildContent.Contains("ndkVersion")) {
    Write-Host "✅ NDK version محدد للدعم الأمثل" -ForegroundColor Green
}

Write-Host "🎉 التطبيق جاهز للاختبار على Android!" -ForegroundColor Green
Write-Host "📱 استخدم: npx cap open android" -ForegroundColor Cyan
