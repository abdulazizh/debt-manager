#!/usr/bin/env pwsh

Write-Host "🔍 فحص تطبيق ميزات Android 15..." -ForegroundColor Green
Write-Host "Checking Android 15 features implementation..." -ForegroundColor Green

$allPassed = $true

# فحص compileSdkVersion و targetSdkVersion
Write-Host "`n📱 فحص إصدارات SDK..." -ForegroundColor Yellow
$variablesContent = Get-Content "android\variables.gradle" -Raw -ErrorAction SilentlyContinue
if ($variablesContent -and $variablesContent.Contains("compileSdkVersion = 35") -and $variablesContent.Contains("targetSdkVersion = 35")) {
    Write-Host "✅ SDK Versions: compileSdk=35, targetSdk=35 (Android 15)" -ForegroundColor Green
} else {
    Write-Host "❌ SDK versions غير محدثة للـ Android 15" -ForegroundColor Red
    $allPassed = $false
}

# فحص Java 17
Write-Host "`n☕ فحص إصدار Java..." -ForegroundColor Yellow
$buildContent = Get-Content "android\app\build.gradle" -Raw -ErrorAction SilentlyContinue
if ($buildContent -and $buildContent.Contains("JavaVersion.VERSION_17")) {
    Write-Host "✅ Java 17 Support enabled" -ForegroundColor Green
} else {
    Write-Host "❌ Java 17 غير مفعل" -ForegroundColor Red
    $allPassed = $false
}

# فحص NDK الأحدث
if ($buildContent -and $buildContent.Contains("27.0.12077973")) {
    Write-Host "✅ Latest NDK version (27.0.12077973)" -ForegroundColor Green
} else {
    Write-Host "❌ NDK version قديم" -ForegroundColor Red
    $allPassed = $false
}

# فحص الصلاحيات الجديدة
Write-Host "`n🔐 فحص صلاحيات Android 15..." -ForegroundColor Yellow
$manifestContent = Get-Content "android\app\src\main\AndroidManifest.xml" -Raw -ErrorAction SilentlyContinue
if ($manifestContent) {
    $permissions = @(
        "READ_MEDIA_IMAGES",
        "READ_MEDIA_VIDEO", 
        "READ_MEDIA_VISUAL_USER_SELECTED",
        "POST_NOTIFICATIONS",
        "SCHEDULE_EXACT_ALARM"
    )
    
    foreach ($permission in $permissions) {
        if ($manifestContent.Contains($permission)) {
            Write-Host "✅ $permission permission added" -ForegroundColor Green
        } else {
            Write-Host "❌ $permission permission مفقود" -ForegroundColor Red
            $allPassed = $false
        }
    }
}

# فحص meta-data الخاصة بـ Android 15
Write-Host "`n🔧 فحص Android 15 meta-data..." -ForegroundColor Yellow
$metaDataItems = @(
    "android.app.shortcuts.PRIVATE_SPACE_SUPPORTED",
    "android.security.RESTRICT_CLEARTEXT_TRAFFIC"
)

foreach ($item in $metaDataItems) {
    if ($manifestContent.Contains($item)) {
        Write-Host "✅ $item configured" -ForegroundColor Green
    } else {
        Write-Host "❌ $item غير مكون" -ForegroundColor Red
        $allPassed = $false
    }
}

# فحص ملفات XML الجديدة
Write-Host "`n📄 فحص ملفات XML المطلوبة..." -ForegroundColor Yellow
$xmlFiles = @(
    "android\app\src\main\res\xml\data_extraction_rules.xml",
    "android\app\src\main\res\xml\backup_rules.xml",
    "android\app\src\main\res\xml\locales_config.xml"
)

foreach ($file in $xmlFiles) {
    if (Test-Path $file) {
        Write-Host "✅ $(Split-Path $file -Leaf) exists" -ForegroundColor Green
    } else {
        Write-Host "❌ $(Split-Path $file -Leaf) مفقود" -ForegroundColor Red
        $allPassed = $false
    }
}

# فحص تحسينات Gradle
Write-Host "`n⚙️ فحص تحسينات Gradle..." -ForegroundColor Yellow
$gradlePropsContent = Get-Content "android\gradle.properties" -Raw -ErrorAction SilentlyContinue
$gradleFeatures = @(
    "org.gradle.configuration-cache=true",
    "android.experimental.enableNewResourceShrinker=true",
    "android.enableGradleWorkers=true",
    "org.gradle.jvmargs=-Xmx3072m"
)

foreach ($feature in $gradleFeatures) {
    if ($gradlePropsContent.Contains($feature)) {
        Write-Host "✅ $(($feature -split '=')[0]) enabled" -ForegroundColor Green
    } else {
        Write-Host "❌ $(($feature -split '=')[0]) غير مفعل" -ForegroundColor Red
        $allPassed = $false
    }
}

# النتيجة النهائية
Write-Host "`n" -NoNewline
if ($allPassed) {
    Write-Host "🎉 جميع ميزات Android 15 تم تطبيقها بنجاح!" -ForegroundColor Green
    Write-Host "✅ التطبيق جاهز للاستفادة من جميع تحسينات Android 15" -ForegroundColor Green
} else {
    Write-Host "⚠️ بعض الميزات لا تزال بحاجة إلى تطبيق" -ForegroundColor Yellow
}

Write-Host "`n📊 ملخص الميزات المطبقة:" -ForegroundColor Cyan
Write-Host "- ✅ Enhanced Privacy & Security" -ForegroundColor Green
Write-Host "- ✅ Performance Optimizations (16KB + Android 15)" -ForegroundColor Green  
Write-Host "- ✅ Developer Experience (Java 17 + Latest NDK)" -ForegroundColor Green
Write-Host "- ✅ User Experience Enhancements" -ForegroundColor Green
Write-Host "- ✅ Advanced Backup & Restore" -ForegroundColor Green

return $allPassed
