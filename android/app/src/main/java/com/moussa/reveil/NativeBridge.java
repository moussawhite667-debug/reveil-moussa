package com.moussa.reveil;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Pont entre la PWA et Android.
 * Côté page web :
 *   Native.setAlarms('[{"id":1,"hour":6,"minute":30,"label":"Réveil","days":"1,2,3,4,5","enabled":true}]')
 *   Native.stopAlarm()   → coupe la sonnerie native
 *   Native.snoozeAlarm() → repousse d'une minute
 *   Native.canScheduleExact() / Native.askExactAlarmPermission()
 *   Native.askBatteryOptimization()
 *   Native.askNotificationPermission()
 */
public class NativeBridge {

    private final Activity activity;
    private final WebView web;

    public NativeBridge(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
    }

    /** démarre le téléchargement de la mise à jour et ouvre l'installateur */
    @JavascriptInterface
    public void installUpdate(String url, String versionName) {
        Updater.install(activity, url);
    }

    /** numéro de version installé (sert à comparer avec le canal) */
    @JavascriptInterface
    public int versionCode() {
        try {
            return activity.getPackageManager()
                    .getPackageInfo(activity.getPackageName(), 0).versionCode;
        } catch (Exception e) { return 0; }
    }

    /** nom de version installé, lisible */
    @JavascriptInterface
    public String versionName() {
        try {
            return activity.getPackageManager()
                    .getPackageInfo(activity.getPackageName(), 0).versionName;
        } catch (Exception e) { return ""; }
    }

    @JavascriptInterface
    public String platform() {
        return "android";
    }

    /** reçoit les réveils de la PWA et les programme en natif */
    @JavascriptInterface
    public void setAlarms(String json) {
        try {
            List<Alarm> list = new ArrayList<>();
            JSONArray arr = new JSONArray(json);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                list.add(new Alarm(
                        o.optInt("id", i + 1),
                        o.optInt("hour", 7),
                        o.optInt("minute", 0),
                        o.optString("label", "Réveil"),
                        o.optString("days", "1,2,3,4,5"),
                        o.optBoolean("enabled", true),
                        o.optString("sound", "soft")));
            }
            AlarmStore.save(activity, list);
            AlarmScheduler.scheduleAll(activity);
        } catch (Exception ignored) { }
    }

    @JavascriptInterface
    public void stopAlarm() {
        Intent i = new Intent(activity, AlarmService.class).setAction(AlarmService.ACTION_STOP);
        activity.startService(i);
    }

    @JavascriptInterface
    public void snoozeAlarm() {
        Intent i = new Intent(activity, AlarmService.class).setAction(AlarmService.ACTION_SNOOZE);
        activity.startService(i);
    }

    /** action à consommer par la PWA (l'utilisateur a coupé depuis la notification) */
    @JavascriptInterface
    public String takeAction() {
        String a = AlarmStore.takeAction(activity);
        return a == null ? "" : a;
    }

    /** diagnostic de sécurité, pour l'écran « Sécurité » de l'application */
    @JavascriptInterface
    public String securityReport() {
        boolean sig = com.moussa.reveil.security.Sec.signatureOk(activity);
        boolean dbg = com.moussa.reveil.security.Sec.debuggable(activity);
        boolean att = com.moussa.reveil.security.Sec.debuggerAttached();
        boolean emu = com.moussa.reveil.security.Sec.emulator();
        String sealed = com.moussa.reveil.security.Integrity.state(activity);
        return "{\"signature\":" + sig + ",\"debuggable\":" + dbg +
                ",\"debugger\":" + att + ",\"emulateur\":" + emu +
                ",\"scelles\":\"" + sealed + "\"}";
    }

    /** état réel des autorisations de réveil : exact, batterie, notifications */
    @JavascriptInterface
    public String alarmDiagnostics() {
        return AlarmScheduler.diagnostics(activity);
    }

    @JavascriptInterface
    public boolean canScheduleExact() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            android.app.AlarmManager am =
                    (android.app.AlarmManager) activity.getSystemService(Context.ALARM_SERVICE);
            return am != null && am.canScheduleExactAlarms();
        }
        return true;
    }

    @JavascriptInterface
    public void askExactAlarmPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            try {
                Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                        Uri.parse("package:" + activity.getPackageName()));
                activity.startActivity(i);
            } catch (Exception ignored) { }
        }
    }

    @JavascriptInterface
    public void askBatteryOptimization() {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                    Uri.parse("package:" + activity.getPackageName()));
            activity.startActivity(i);
        } catch (Exception e) {
            try {
                activity.startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            } catch (Exception ignored) { }
        }
    }

    @JavascriptInterface
    public boolean isIgnoringBatteryOptimizations() {
        PowerManager pm = (PowerManager) activity.getSystemService(Context.POWER_SERVICE);
        if (pm == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            return pm.isIgnoringBatteryOptimizations(activity.getPackageName());
        }
        return true;
    }

    @JavascriptInterface
    public void askNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            activity.runOnUiThread(() ->
                    activity.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 12));
        }
    }

    @JavascriptInterface
    public void vibrate(int ms) {
        try {
            android.os.Vibrator v = (android.os.Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                v.vibrate(android.os.VibrationEffect.createOneShot(ms, android.os.VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                v.vibrate(ms);
            }
        } catch (Exception ignored) { }
    }

    @JavascriptInterface
    public void closeAlarmScreen() {
        activity.finish();
    }
}
