package com.moussa.reveil;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Met à jour l'application par-dessus elle-même.
 *
 * Le téléchargement se fait ici (et non dans la page web) parce qu'Android
 * exige un fichier réel sur le disque pour ouvrir l'installateur. L'APK est
 * enregistré dans le cache de l'app, puis confié à l'installateur système.
 *
 * Rien n'est effacé : réveils, réglages et statistiques sont conservés.
 */
public final class Updater {

    private Updater() { }

    /** enregistre l'APK dans le cache et le passe à l'installateur */
    public static void install(final Activity activity, final String url) {
        final Handler main = new Handler(Looper.getMainLooper());

        // Android 8+ exige l'autorisation « installer des applications inconnues »
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
                !activity.getPackageManager().canRequestPackageInstalls()) {
            main.post(() -> {
                Toast.makeText(activity,
                        "Autorise « Installer des applications inconnues » pour Réveil Moussa.",
                        Toast.LENGTH_LONG).show();
                try {
                    Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + activity.getPackageName()));
                    activity.startActivity(i);
                } catch (Exception ignored) { }
            });
            return;
        }

        main.post(() -> Toast.makeText(activity, "Téléchargement de la mise à jour…",
                Toast.LENGTH_SHORT).show());

        new Thread(() -> {
            File out = null;
            try {
                File dir = new File(activity.getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("dossier");
                out = new File(dir, "reveil-moussa-maj.apk");
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(20000);
                c.setReadTimeout(60000);
                c.connect();
                if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());

                // garde-fou : un APK ne fait pas 300 Mo, au-delà c'est une anomalie
                final long MAX = 300L * 1024 * 1024;
                long total = 0;
                try (InputStream in = c.getInputStream();
                     FileOutputStream fos = new FileOutputStream(out)) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        total += n;
                        if (total > MAX) throw new Exception("fichier trop volumineux");
                        fos.write(buf, 0, n);
                    }
                }
                if (total < 1024 * 1024) throw new Exception("fichier incomplet");

                final File apk = out;
                main.post(() -> open(activity, apk));
            } catch (Exception e) {
                if (out != null) out.delete();
                final String msg = e.getMessage() == null ? "réseau" : e.getMessage();
                main.post(() -> Toast.makeText(activity,
                        "Mise à jour impossible : " + msg, Toast.LENGTH_LONG).show());
            }
        }).start();
    }

    private static void open(Activity activity, File apk) {
        try {
            // une URI de contenu, jamais un chemin de fichier : l'installateur
            // n'a accès qu'à ce seul fichier, pour cette seule opération
            Uri uri = androidx.core.content.FileProvider.getUriForFile(
                    activity, "com.moussa.reveil.updates", apk);
            Intent i = new Intent(Intent.ACTION_INSTALL_PACKAGE);
            i.setData(uri);
            i.putExtra(Intent.EXTRA_NOT_UNKNOWN_SOURCE, true);
            i.setFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.startActivity(i);
        } catch (Exception e) {
            Toast.makeText(activity, "Installation impossible : ouvre les téléchargements.",
                    Toast.LENGTH_LONG).show();
        }
    }
}
