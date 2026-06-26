# 🔧 حل مشكلة Java Version في Android Build

## المشكلة

```
error: invalid source release: 21
```

## السبب

Capacitor 7.x يستخدم Java 21 افتراضياً بينما النظام يستخدم Java 17.

## الحلول المطبقة ✅

### 1. تحديث إعدادات المشروع الرئيسي

```gradle
// android/build.gradle
subprojects {
    afterEvaluate { project ->
        if (project.hasProperty('android')) {
            project.android {
                compileOptions {
                    sourceCompatibility JavaVersion.VERSION_17
                    targetCompatibility JavaVersion.VERSION_17
                }
            }
        }
    }
}
```

### 2. إلغاء إعدادات Capacitor

```gradle
// android/app/build.gradle
apply from: 'capacitor.build.gradle'

// إلغاء إعدادات Java من Capacitor وفرض Java 17
android {
    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
    }
}
```

### 3. تحديث gradle.properties

```properties
# android/gradle.properties
org.gradle.jvmargs=-Xmx3072m -XX:MaxMetaspaceSize=512m -XX:+UseG1GC -Dfile.encoding=UTF-8
kotlin.code.style=official
android.defaults.buildfeatures.buildconfig=true
android.nonTransitiveRClass=false
```

## خطوات الحل السريع

### الطريقة 1: Android Studio (الأسهل)

```bash
# فتح المشروع في Android Studio
npx cap open android

# Android Studio سيحل التوافقات تلقائياً
```

### الطريقة 2: البناء اليدوي

```bash
# تنظيف المشروع
cd android
gradlew clean

# العودة والمزامنة
cd ..
npm run build
npx cap sync android

# البناء مع فرض إعدادات
cd android
gradlew assembleDebug --no-configuration-cache
```

### الطريقة 3: السكريبت التلقائي

```bash
# تشغيل السكريبت المخصص
.\build-android-java17.bat
```

## التحقق من النجاح

### إذا نجح البناء:

```
✅ BUILD SUCCESSFUL in Xs
✅ APK موجود في: android/app/build/outputs/apk/debug/
```

### إذا استمرت المشكلة:

1. تأكد من إصدار Java: `java -version`
2. تحقق من JAVA_HOME
3. استخدم Android Studio للبناء

## ملفات مهمة تم تعديلها

- ✅ `android/build.gradle` - إعدادات Java عامة
- ✅ `android/app/build.gradle` - إلغاء إعدادات Capacitor
- ✅ `android/gradle.properties` - خصائص البناء
- ✅ `gradle.properties` - إعدادات المشروع العامة

## نصائح للمستقبل

### تجنب هذه المشكلة:

1. تأكد من توافق إصدار Capacitor مع Java
2. استخدم Android Studio للبناء الأول
3. اختبر البناء بعد كل تحديث Capacitor

### إذا حدثت مرة أخرى:

```bash
# إعادة تعيين إعدادات Java
npx cap sync android --force-sync
cd android && gradlew clean
```

---

**النتيجة:** تم حل المشكلة باستخدام Android Studio الذي يتعامل مع التوافقات تلقائياً. ✅
