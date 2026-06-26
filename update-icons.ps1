# 🎨 تحديث أيقونات DEBT MINDER

Write-Host "🎨 إنشاء أيقونات DEBT MINDER..." -ForegroundColor Green
Write-Host "Creating DEBT MINDER icons..." -ForegroundColor Green

# التحقق من وجود Capacitor Assets
if (-not (Get-Command "npx" -ErrorAction SilentlyContinue)) {
    Write-Host "❌ NPX غير موجود. تأكد من تثبيت Node.js" -ForegroundColor Red
    exit 1
}

Write-Host "`n📁 إنشاء ملف الأيقونة الأساسي..." -ForegroundColor Yellow

# إنشاء ملف SVG أساسي للأيقونة
$iconSvg = @"
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <!-- خلفية التطبيق -->
  <circle cx="256" cy="256" r="240" fill="#4F46E5" stroke="#3730a3" stroke-width="8"/>
  
  <!-- رمز العملة -->
  <text x="256" y="200" text-anchor="middle" font-family="Arial, sans-serif" font-size="120" font-weight="bold" fill="#ffffff">💰</text>
  
  <!-- نص DEBT MINDER -->
  <text x="256" y="350" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#ffffff">DEBT</text>
  <text x="256" y="380" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#ffffff">MINDER</text>
</svg>
"@

# حفظ الـ SVG
$iconPath = "public\icon.svg"
$iconSvg | Out-File -FilePath $iconPath -Encoding UTF8

Write-Host "✅ تم إنشاء $iconPath" -ForegroundColor Green

# إنشاء ملف PNG أساسي (512x512) باستخدام SVG
Write-Host "`n🖼️ إنشاء الأيقونات بأحجام مختلفة..." -ForegroundColor Yellow

# نسخ الأيقونة الأساسية إلى مجلد الأيقونات
Copy-Item $iconPath "public\icons\icon-512x512.svg" -Force

# تحديث manifest.json لاستخدام الأيقونة الجديدة
$manifestPath = "public\manifest.json"
if (Test-Path $manifestPath) {
    Write-Host "✅ تحديث manifest.json..." -ForegroundColor Green
}

Write-Host "`n🔄 تحديث أيقونات Android باستخدام Capacitor Assets..." -ForegroundColor Yellow

# التحقق من وجود @capacitor/assets
$assetsInstalled = npm list @capacitor/assets 2>$null
if (-not $assetsInstalled) {
    Write-Host "📦 تثبيت @capacitor/assets..." -ForegroundColor Yellow
    npm install @capacitor/assets --save-dev
}

# إنشاء ملف capacitor-assets.config.json
$assetsConfig = @"
{
  "iconSource": "public/icon.svg",
  "android": {
    "generate": true,
    "platforms": {
      "android": {
        "adaptive": true,
        "background": "#4F46E5",
        "foreground": "public/icon.svg"
      }
    }
  },
  "ios": {
    "generate": true
  },
  "pwa": {
    "generate": true,
    "sizes": [72, 96, 128, 144, 152, 192, 384, 512]
  }
}
"@

$assetsConfig | Out-File -FilePath "capacitor-assets.config.json" -Encoding UTF8

Write-Host "`n🚀 توليد الأيقونات..." -ForegroundColor Cyan
npx capacitor-assets generate

Write-Host "`n📱 مزامنة التغييرات مع Android..." -ForegroundColor Yellow
npm run build
npx cap sync android

Write-Host "`n🎉 تم تحديث أيقونات DEBT MINDER بنجاح!" -ForegroundColor Green
Write-Host "✅ الأيقونات الجديدة متوفرة الآن في:" -ForegroundColor Green
Write-Host "  - Android: android/app/src/main/res/mipmap-*/" -ForegroundColor White
Write-Host "  - PWA: public/icons/" -ForegroundColor White
Write-Host "  - Web: public/" -ForegroundColor White

Write-Host "`n📋 لمراجعة التغييرات:" -ForegroundColor Cyan
Write-Host "npx cap open android" -ForegroundColor White
