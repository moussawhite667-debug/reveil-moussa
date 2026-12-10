package com.moussa.reveil;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Après un redémarrage ou un changement d'heure, on reprogramme tout.
 *
 * Ce receiver est forcément exporté (le système est un autre processus). Il ne
 * fait qu'une chose : replanifier les alarmes écrites par cette application.
 * Aucun extra, aucune donnée entrante n'est lue — un voisin ne peut donc rien
 * y injecter. On vérifie tout de même l'action, pour ignorer les diffusions
 * qui ne nous concernent pas.
 */
public class BootReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent == null ? null : intent.getAction();
        if (action == null) return;
        boolean ours = Intent.ACTION_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(action)
                || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
                || Intent.ACTION_TIME_CHANGED.equals(action)
                || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
                || "android.intent.action.QUICKBOOT_POWERON".equals(action)
                || "com.htc.intent.action.QUICKBOOT_POWERON".equals(action);
        if (!ours) return;
        try {
            AlarmScheduler.scheduleAll(context);
        } catch (Exception ignored) { }
    }
}
