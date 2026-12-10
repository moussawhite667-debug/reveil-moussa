# Le pont JavaScript est appelé par réflexion depuis le WebView :
# il doit survivre à l'obfuscation, sinon l'application devient inerte.
-keepclassmembers class com.moussa.reveil.NativeBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.moussa.reveil.NativeBridge { *; }
-keep class com.moussa.reveil.WebViewSetup { *; }
-keep class com.moussa.reveil.AssetPage { *; }
-keep class com.moussa.reveil.Updater { *; }

# les activités, services et receivers déclarés dans le manifeste
-keep class com.moussa.reveil.MainActivity { *; }
-keep class com.moussa.reveil.AlarmActivity { *; }
-keep class com.moussa.reveil.AlarmService { *; }
-keep class com.moussa.reveil.AlarmReceiver { *; }
-keep class com.moussa.reveil.BootReceiver { *; }
-keep class com.moussa.reveil.Alarm { *; }
-keep class com.moussa.reveil.AlarmStore { *; }

# pas de trace de pile lisible dans les journaux de production
-renamesourcefileattribute SourceFile
-keepattributes SourceFile,LineNumberTable

# WebView et appcompat
-dontwarn android.webkit.**
