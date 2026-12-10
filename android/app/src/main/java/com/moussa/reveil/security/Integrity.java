package com.moussa.reveil.security;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.io.InputStream;
import java.util.Iterator;

/**
 * Scellés des fichiers embarqués.
 *
 * Au moment du build, tools/build_seals.py écrit assets/www/scelle.json :
 * le SHA-256 de chaque fichier servie par le WebView. Au démarrage, on
 * recalcule et on compare. Si un fichier a été modifié (page réécrite,
 * clip remplacé par une pub, script ajouté), l'application le sait.
 *
 * On ne bloque pas l'utilisateur pour autant : une alarme qui refuse de
 * sonner est plus dangereuse qu'une alarme modifiée. On signale, on
 * journalise, et on note le drapeau pour que l'écran de sécurité l'affiche.
 */
public final class Integrity {

    private static final String PREF = "moussa_seals";
    private static final String KEY_STATE = "state";

    private Integrity() { }

    /** @return nombre de fichiers modifiés (0 = tout est conforme) */
    public static int check(Context ctx) {
        int altered = 0;
        int checked = 0;
        try {
            String raw = readAsset(ctx, "www/scelle.json");
            if (raw == null || raw.isEmpty()) { store(ctx, "absent", 0); return 0; }
            JSONObject seals = new JSONObject(raw).optJSONObject("files");
            if (seals == null) { store(ctx, "illisible", 0); return 0; }
            Iterator<String> it = seals.keys();
            while (it.hasNext()) {
                String path = it.next();
                String expect = seals.optString(path);
                if (expect == null || expect.isEmpty()) continue;
                String actual = Sec.assetSha256(ctx, "www/" + path);
                checked++;
                if (!expect.equalsIgnoreCase(actual)) altered++;
            }
            store(ctx, altered == 0 ? "conforme" : "modifie", altered);
        } catch (Exception e) {
            store(ctx, "erreur", 0);
        }
        return altered;
    }

    private static String readAsset(Context ctx, String path) {
        try (InputStream in = ctx.getAssets().open(path)) {
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString("UTF-8");
        } catch (Exception e) {
            return null;
        }
    }

    private static void store(Context ctx, String state, int altered) {
        try {
            SharedPreferences p = ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE);
            p.edit().putString(KEY_STATE, state).putInt("altered", altered).apply();
        } catch (Exception ignored) { }
    }

    /** dernière vérification : conforme / modifie / absent / erreur */
    public static String state(Context ctx) {
        try {
            return ctx.getSharedPreferences(PREF, Context.MODE_PRIVATE).getString(KEY_STATE, "jamais");
        } catch (Exception e) {
            return "erreur";
        }
    }
}
