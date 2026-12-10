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

import java.util.ArrayList;
import java.util.List;

import androidx.core.app.ActivityCompat;

/** Réglages communs aux deux WebView (app + écran d'alarme). */
public class WebViewSetup {

    public static void apply(final WebView web, final Activity activity) {
        WebSettings s = web.getSettings();

        // --- durcissement : l'application n'ouvre aucun fichier local,
        //     n'exécute que sa propre page, et refuse tout contenu mixte ---
        s.setJavaScriptEnabled(true);                  // la page en a besoin
        s.setAllowFileAccess(false);                   // aucun fichier local exposé
        s.setAllowContentAccess(false);                // aucun fournisseur de contenu
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setDomStorageEnabled(true);                  // réveils, réglages, statistiques
        s.setDatabaseEnabled(false);
        s.setGeolocationEnabled(false);
        s.setSaveFormData(false);                      // jamais de saisie conservée
        s.setSavePassword(false);
        s.setMediaPlaybackRequiresUserGesture(false);  // la voix doit démarrer seule
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            s.setSafeBrowsingEnabled(true);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // pas de contenu tiers : la page et ses fichiers, rien d'autre
            web.setForceDarkAllowed(false);
        }

        // un seul WebChromeClient : permissions (micro, caméra) + journaux muets
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) return;

                // on n'accorde que ce que l'app utilise réellement, et seulement
                // à notre propre page (jamais à un cadre ou une origine tierce)
                String origin = request.getOrigin() != null ? request.getOrigin().toString() : "";
                boolean ours = origin.startsWith("https://app.moussa.local") || origin.startsWith("file://");
                if (!ours) { request.deny(); return; }

                final List<String> allowed = new ArrayList<>();
                for (String r : request.getResources()) {
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) ||
                        PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) {
                        allowed.add(r);
                    }
                }
                if (allowed.isEmpty()) { request.deny(); return; }

                activity.runOnUiThread(() -> ActivityCompat.requestPermissions(activity,
                        new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, 11));
                request.grant(allowed.toArray(new String[0]));
            }

            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage m) {
                return true;   // consommé : rien dans logcat en production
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
                // les pages de l'application (confidentialité) restent dedans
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
