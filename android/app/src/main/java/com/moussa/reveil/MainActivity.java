package com.moussa.reveil;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;

import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;

/** L'application : la PWA complète, embarquée. */
public class MainActivity extends AppCompatActivity {

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ActivityCompat.requestPermissions(this,
                    new String[]{Manifest.permission.POST_NOTIFICATIONS}, 10);
        }

        web = new WebView(this);
        setContentView(web);
        WebViewSetup.apply(web, this);

        AssetPage.load(web, this, "index.html", "native=1");

        // on (re)programme les réveils à chaque ouverture
        AlarmScheduler.scheduleAll(this);

        // --- poste de garde : signature, binaire, scellés de la page ---
        // On ne bloque pas l'application (une alarme doit sonner), mais on
        // refuse la passerelle JavaScript si l'APK n'est pas le nôtre : une
        // version resignée ne doit pas pouvoir piloter les alarmes.
        // un build de développement (débogable) garde son pont pour pouvoir
        // travailler ; un build de production resigné le perd.
        final boolean devBuild = com.moussa.reveil.security.Sec.debuggable(this);
        final boolean trusted = com.moussa.reveil.security.Sec.signatureOk(this) || devBuild;
        if (!trusted) {
            try { web.removeJavascriptInterface("Native"); } catch (Exception ignored) { }
        }
        new Thread(() -> {
            try { com.moussa.reveil.security.Integrity.check(MainActivity.this); } catch (Exception ignored) { }
        }).start();

        // si une alarme a été coupée depuis la notification, on le signale à la page
        handleAlarmScreenRequest(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleAlarmScreenRequest(intent);
    }

    private void handleAlarmScreenRequest(Intent intent) {
        if (intent == null) return;
        if (intent.getBooleanExtra("openRing", false) && web != null) {
            web.postDelayed(() -> web.evaluateJavascript(
                    "window.MOUSSA && window.MOUSSA.start && window.MOUSSA.start()", null), 900);
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
