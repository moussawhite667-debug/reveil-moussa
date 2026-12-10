package com.moussa.reveil;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import java.util.Calendar;
import java.util.List;

/** Programme les réveils avec AlarmManager (fonctionne écran éteint). */
public class AlarmScheduler {

    public static void scheduleAll(Context ctx) {
        List<Alarm> alarms = AlarmStore.load(ctx);
        for (Alarm a : alarms) {
            if (a.enabled) schedule(ctx, a);
            else cancel(ctx, a);
        }
    }

    public static void schedule(Context ctx, Alarm a) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Calendar when = AlarmStore.nextOccurrence(a);

        PendingIntent pi = buildIntent(ctx, a, when.getTimeInMillis());

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !canExact(am)) {
            // permission refusée : alarme approximative (elle peut dériver de
            // plusieurs minutes en mode Doze). On le signale à la page pour
            // que l'utilisateur autorise les alarmes exactes.
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), pi);
            AlarmStore.setFlag(ctx, "exact_missing", "1");
        } else {
            setWakeAlarm(ctx, am, when.getTimeInMillis(), pi, a.label);
            AlarmStore.setFlag(ctx, "exact_missing", "0");
        }
    }

    /**
     * Programmation « réveil » : sur Android 5+, setAlarmClock est la seule
     * API qui sort franchement du Doze, affiche l'icône de réveil et n'est
     * jamais regroupée avec les autres alarmes du système. C'est ce que font
     * les vraies applications de réveil — et c'est exact par définition, donc
     * elle ne dépend pas de la permission SCHEDULE_EXACT_ALARM.
     */
    private static void setWakeAlarm(Context ctx, AlarmManager am, long when, PendingIntent pi, String label) {
        try {
            Intent showIntent = new Intent(ctx, MainActivity.class);
            showIntent.setAction(MainActivity.ACTION_OPEN_RING);
            showIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent show = PendingIntent.getActivity(ctx, 9000,
                    showIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(when, show), pi);
        } catch (Exception e) {
            try {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
            } catch (SecurityException se) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
            }
        }
    }

    /** la permission de programmation exacte est-elle accordée ? */
    public static boolean canExact(AlarmManager am) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        try { return am.canScheduleExactAlarms(); } catch (Exception e) { return false; }
    }

    /** état réel des autorisations de réveil, pour l'écran de diagnostic */
    public static String diagnostics(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        boolean exact = am != null && canExact(am);
        android.os.PowerManager pm =
                (android.os.PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        boolean battery = pm == null || pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
        boolean notif = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            notif = ctx.checkSelfPermission("android.permission.POST_NOTIFICATIONS")
                    == android.content.pm.PackageManager.PERMISSION_GRANTED;
        }
        return "{\"exact\":" + exact + ",\"battery\":" + battery + ",\"notif\":" + notif + "}";
    }

    public static void cancel(Context ctx, Alarm a) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        am.cancel(buildIntent(ctx, a, 0));
    }

    private static PendingIntent buildIntent(Context ctx, Alarm a, long when) {
        Intent i = new Intent(ctx, AlarmReceiver.class);
        i.setAction("com.moussa.reveil.FIRE");
        i.putExtra("id", a.id);
        i.putExtra("hour", a.hour);
        i.putExtra("minute", a.minute);
        i.putExtra("label", a.label);
        i.putExtra("when", when);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(ctx, a.requestCode(), i, flags);
    }

    /** deuxième sonnerie 2 minutes plus tard, en secours */
    public static void scheduleBackup(Context ctx, Alarm a) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Calendar c = Calendar.getInstance();
        c.add(Calendar.MINUTE, 2);
        Intent i = new Intent(ctx, AlarmReceiver.class);
        i.setAction("com.moussa.reveil.FIRE");
        i.putExtra("id", a.id + 5000);
        i.putExtra("hour", a.hour);
        i.putExtra("minute", a.minute);
        i.putExtra("label", a.label + " (rappel)");
        i.putExtra("when", c.getTimeInMillis());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(ctx, a.requestCode() + 5000, i, flags);
        setWakeAlarm(ctx, am, c.getTimeInMillis(), pi, a.label + " (rappel)");
    }
}
