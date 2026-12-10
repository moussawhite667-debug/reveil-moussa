package com.moussa.reveil;

import android.app.Activity;
import android.content.Intent;
import android.media.AudioManager;
import android.net.Uri;
import android.Manifest;
import android.os.Build;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;

/** Réglages communs aux deux WebView (app + écran d'alarme). */
public class WebViewSetup {

    public static void apply(WebView web, Activity activity) {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);   // indispensable pour que le son démarre seul
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }

        // filet de sécurité : si une page est un jour ouverte en file://,
        // les modules JavaScript et le stockage local doivent quand même passer
        try {
            s.setAllowFileAccessFromFileURLs(true);
            s.setAllowUniversalAccessFromFileURLs(true);
            s.setDomStorageEnabled(true);
            s.setDatabaseEnabled(true);
        } catch (Exception ignored) { }

        // autorise le micro pour les défis « dis-le à voix haute »
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) return;
                // micro (défis « dis-le à voix haute ») et caméra (preuves photo)
                activity.runOnUiThread(() -> {
                    ActivityCompat.requestPermissions(activity,
                            new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, 11);
                });
                request.grant(request.getResources());
            }
        });

        // Les fichiers de la page (page unique) sont servis depuis les assets :
        // les clips de voix et les sons natifs restent des fichiers, pas des modules.
        web.setWebViewClient(new android.webkit.WebViewClient() {
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(
                    WebView view, android.webkit.WebResourceRequest req) {
                try {
                    String url = req.getUrl().toString();
                    if (url.startsWith(AssetPage.ORIGIN)) {
                        String path = url.substring(AssetPage.ORIGIN.length());
                        int q = path.indexOf('?');
                        if (q >= 0) path = path.substring(0, q);
                        if (path.isEmpty()) path = "index.html";
                        java.io.InputStream in;
                        try {
                            in = activity.getAssets().open("www/" + path);
                        } catch (Exception missing) {
                            return null;   // laisse le WebView gérer (404)
                        }
                        String mime = "application/octet-stream";
                        if (path.endsWith(".mp3")) mime = "audio/mpeg";
                        else if (path.endsWith(".wav")) mime = "audio/wav";
                        else if (path.endsWith(".json")) mime = "application/json";
                        else if (path.endsWith(".html")) mime = "text/html";
                        return new android.webkit.WebResourceResponse(mime, "UTF-8", in);
                    }
                } catch (Exception ignored) { }
                return null;
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.startsWith("file://")) return false;
                if (url.startsWith(AssetPage.ORIGIN)) return false;
                try {
                    activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception ignored) { }
                return true;
            }
        });

        // pont Javascript ↔ Android
        web.addJavascriptInterface(new NativeBridge(activity, web), "Native");

        // le son de l'alarme passe par le canal « alarme », pas par le mode silencieux
        try {
            activity.setVolumeControlStream(AudioManager.STREAM_ALARM);
        } catch (Exception ignored) { }
    }
}
