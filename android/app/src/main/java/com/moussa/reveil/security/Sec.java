package com.moussa.reveil.security;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.os.Debug;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;

/**
 * Contrôles de sécurité locaux — le poste de garde de l'application.
 *
 * Rien de magique : on vérifie ce qu'Android peut nous dire honnêtement.
 *  - l'APK est-il signé par NOTRE clé ? (sinon : build pirate, on refuse)
 *  - l'application est-elle débuguable ? (un APK de production ne l'est pas)
 *  - un débogueur est-il attaché au processus ?
 *  - les empreintes des fichiers embarqués ont-elles bougé ?
 *
 * Ces contrôles ne rendent pas l'appareil inviolable (rien ne le fait sur un
 * téléphone déverrouillé). Ils empêchent une version modifiée de parler à la
 * place de la vraie, et ils rendent l'analyse de l'APK inutilement pénible.
 */
public final class Sec {

    /**
     * Empreinte SHA-256 de la clé de signature de production.
     * Une seule clé signe cette application, et elle ne changera jamais :
     * c'est aussi ce qui permet à l'app installée d'accepter la mise à jour.
     */
    private static final String EXPECTED_SHA256 =
            "0B2199805EE1F19214B7ECFA77FDA6E9DFA8022E68041642168FDF89EA68BF34";

    private Sec() { }

    /** la signature de l'APK installé est-elle la nôtre ? */
    public static boolean signatureOk(Context ctx) {
        try {
            PackageManager pm = ctx.getPackageManager();
            PackageInfo info;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                info = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
                if (info.signingInfo == null) return false;
                Signature[] sigs = info.signingInfo.hasMultipleSigners()
                        ? info.signingInfo.getApkContentsSigners()
                        : info.signingInfo.getSigningCertificateHistory();
                for (Signature sig : sigs) if (EXPECTED_SHA256.equals(sha256(sig.toByteArray()))) return true;
                return false;
            }
            info = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNATURES);
            if (info.signatures == null) return false;
            for (Signature sig : info.signatures) if (EXPECTED_SHA256.equals(sha256(sig.toByteArray()))) return true;
            return false;
        } catch (Exception e) {
            return false;
        }
    }

    /** sha256 hexadécimal en majuscules, sans séparateur */
    public static String sha256(byte[] data) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] d = md.digest(data);
            StringBuilder sb = new StringBuilder(d.length * 2);
            for (byte b : d) sb.append(String.format("%02X", b));
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    /** l'APK est-il en mode débuguable ? */
    @SuppressWarnings("deprecation")
    public static boolean debuggable(Context ctx) {
        try {
            return (ctx.getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        } catch (Exception e) {
            return false;
        }
    }

    /** un débogueur est-il attaché à ce processus ? */
    public static boolean debuggerAttached() {
        try { return Debug.isDebuggerConnected() || Debug.waitingForDebugger(); }
        catch (Exception e) { return false; }
    }

    /** l'application tourne-t-elle sur un émulateur (indice d'analyse automatisée) */
    public static boolean emulator() {
        String f = (Build.FINGERPRINT == null ? "" : Build.FINGERPRINT).toLowerCase();
        String m = (Build.MODEL == null ? "" : Build.MODEL).toLowerCase();
        String h = (Build.HARDWARE == null ? "" : Build.HARDWARE).toLowerCase();
        return f.startsWith("generic") || f.contains("vbox") || f.contains("emulator")
                || m.contains("sdk") || m.contains("emulator") || h.contains("goldfish")
                || h.contains("ranchu");
    }

    /**
     * Empreinte d'un fichier de assets/ : sert au manifeste de scellés
     * (assets/www/scelle.json) pour repérer une page modifiée après coup.
     */
    public static String assetSha256(Context ctx, String path) {
        try (InputStream in = ctx.getAssets().open(path)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            byte[] d = md.digest();
            StringBuilder sb = new StringBuilder(d.length * 2);
            for (byte b : d) sb.append(String.format("%02X", b));
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    /** certificat lisible (diagnostic) */
    public static String certificateSubject(Context ctx) {
        try {
            PackageManager pm = ctx.getPackageManager();
            PackageInfo info = pm.getPackageInfo(ctx.getPackageName(), PackageManager.GET_SIGNATURES);
            if (info.signatures == null || info.signatures.length == 0) return "";
            CertificateFactory cf = CertificateFactory.getInstance("X.509");
            ByteArrayInputStream bis = new ByteArrayInputStream(info.signatures[0].toByteArray());
            X509Certificate cert = (X509Certificate) cf.generateCertificate(bis);
            return cert.getSubjectDN().getName();
        } catch (Exception e) {
            return "";
        }
    }
}
