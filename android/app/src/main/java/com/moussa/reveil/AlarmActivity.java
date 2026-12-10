package com.moussa.reveil;

import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.appcompat.app.AppCompatActivity;

/**
 * Écran affiché par-dessus le verrouillage : il ouvre la PWA
 * directement sur les défis (index.html?ring=1).
 */
public class AlarmActivity extends AppCompatActivity {

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // au-dessus du verrouillage + écran allumé
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (km != null) km.requestDismissKeyguard(this, null);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                    | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // pas de capture d'écran ni d'enregistrement de l'écran d'alarme
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE,
                WindowManager.LayoutParams.FLAG_SECURE);

        String label = getIntent().getStringExtra("label");
        web = new WebView(this);
        setContentView(web);
        WebViewSetup.apply(web, this);
        AssetPage.load(web, this, "index.html",
                "ring=1&label=" + AssetPage.enc(label == null ? "Réveil" : label));
    }

    @Override
    public void onBackPressed() {
        // on ne sort pas de l'alarme avec le bouton retour
        if (web != null) web.loadUrl("javascript:window.MOUSSA && window.MOUSSA.ring && null");
    }

    @Override
    protected void onDestroy() {
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
