# Add project specific ProGuard rules here.
# Android 15 optimized ProGuard rules with 16KB page size support

# Capacitor and WebView optimizations for Android 15
-keepclassmembers class fqcn.of.javascript.interface.for.webview {
   public *;
}

# Android 15 Performance optimizations
-keepattributes SourceFile,LineNumberTable
-keepattributes *Annotation*
-keepattributes Signature

# Capacitor Core
-keep class com.getcapacitor.** { *; }
-keep class com.capacitorjs.** { *; }

# Android 15 WebView optimizations
-keep class android.webkit.** { *; }
-dontwarn android.webkit.**

# Enhanced backup and restore for Android 15
-keep class android.app.backup.** { *; }
-keep class android.app.LocalBackupAgent { *; }

# Android 15 Media permissions support
-keep class android.provider.MediaStore.** { *; }

# Private Space support (Android 15)
-keep class android.content.pm.** { *; }

# Performance optimizations for 16KB page size
-optimizations !code/simplification/arithmetic,!code/simplification/cast,!field/*,!class/merging/*
-optimizationpasses 5
-allowaccessmodification

# Hide original source file name for security
-renamesourcefileattribute SourceFile
