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

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
            // permission refusée : on utilise une alarme approximative plutôt que rien
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), pi);
        } else {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), pi);
        }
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
        try {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, c.getTimeInMillis(), pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, c.getTimeInMillis(), pi);
        }
    }
}
