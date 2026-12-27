# Keep JavascriptInterface bridge methods
-keepclassmembers class com.yaffar98.chessapk.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
