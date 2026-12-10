package com.moussa.reveil;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.PowerManager;

/** Reçoit l'alarme même téléphone verrouillé, et lance le service + l'écran. */
public class AlarmReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        String label = intent.getStringExtra("label");
        int hour = intent.getIntExtra("hour", 7);
        int minute = intent.getIntExtra("minute", 0);

        // on réveille le processeur quelques secondes
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wl = null;
        if (pm != null) {
            wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "moussa:alarm");
            wl.acquire(20000);
        }

        Intent svc = new Intent(context, AlarmService.class);
        svc.putExtra("sound", intent.getStringExtra("sound"));
        svc.putExtra("label", label);
        svc.putExtra("hour", hour);
        svc.putExtra("minute", minute);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(svc);
        } else {
            context.startService(svc);
        }

        // reprogramme le prochain réveil et la sonnerie de secours
        for (Alarm a : AlarmStore.load(context)) {
            if (a.enabled && a.hour == hour && a.minute == minute) {
                AlarmScheduler.schedule(context, a);
                AlarmScheduler.scheduleBackup(context, a);
            }
        }
        if (wl != null) wl.release();
    }
}
