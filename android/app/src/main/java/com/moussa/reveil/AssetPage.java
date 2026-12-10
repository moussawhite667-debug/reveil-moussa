package com.moussa.reveil;

import android.app.Activity;
import android.webkit.WebView;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Charge la page embarquée sans jamais tomber dans le blocage CORS de file://.
 *
 * Un WebView qui ouvre file:// remet l'origine à « null » : les modules
 * JavaScript sont alors refusés et la page reste inerte (aucun bouton ne
 * répond). On charge donc avec une fausse origine http, ce qui suffit pour
 * que les modules passent.
 */
public final class AssetPage {

    public static final String ORIGIN = "https://app.moussa.local/";

    private AssetPage() { }

    /** charge assets/www/<file> avec les paramètres ?a=b&c=d */
    public static void load(WebView web, Activity activity, String file, String query) {
        try {
            String html = read("www/" + file, activity);
            String url = ORIGIN + file + (query == null || query.isEmpty() ? "" : "?" + query);
            web.loadDataWithBaseURL(ORIGIN, html, "text/html", "UTF-8", url);
        } catch (Exception e) {
            web.loadUrl(ORIGIN + file + (query == null || query.isEmpty() ? "" : "?" + query));
        }
    }

    /** récupère un fichier de assets/ (encodé en UTF-8) */
    public static String read(String path, Activity activity) throws Exception {
        try (InputStream in = activity.getAssets().open(path)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toString("UTF-8");
        }
    }

    public static String enc(String s) {
        try { return URLEncoder.encode(s == null ? "" : s, "UTF-8"); }
        catch (Exception e) { return ""; }
    }
}
