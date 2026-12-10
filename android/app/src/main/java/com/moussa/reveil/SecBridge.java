package com.moussa.reveil;

import android.app.Activity;
import android.webkit.JavascriptInterface;

import com.moussa.reveil.security.Integrity;
import com.moussa.reveil.security.Sec;

/**
 * Petit pont en lecture seule, chargé avant la décision de confiance.
 *
 * Il ne donne aucune capacité : il ne programme rien, ne lance rien, n'écrit
 * rien. Il sert uniquement à afficher l'état réel (signature, scellés,
 * débogueur) même quand le pont principal « Native » a été coupé — sinon une
 * application non signée afficherait un écran de sécurité muet.
 */
public class SecBridge {

    private final Activity activity;

    public SecBridge(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public String securityReport() {
        boolean sig, dbg, att, emu;
        try { sig = Sec.signatureOk(activity); } catch (Exception e) { sig = false; }
        try { dbg = Sec.debuggable(activity); } catch (Exception e) { dbg = true; }
        try { att = Sec.debuggerAttached(); } catch (Exception e) { att = true; }
        try { emu = Sec.emulator(); } catch (Exception e) { emu = true; }
        String sealed;
        try { sealed = Integrity.state(activity); } catch (Exception e) { sealed = "erreur"; }
        return "{\"signature\":" + sig + ",\"debuggable\":" + dbg
                + ",\"debugger\":" + att + ",\"emulateur\":" + emu
                + ",\"scelles\":\"" + sealed + "\"}";
    }
}
