package com.moussa.reveil;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;


/**
 * Service de premier plan : joue la sonnerie et fait vibrer,
 * même écran éteint, même application en arrière-plan.
 */
public class AlarmService extends Service {

    /** sonnerie demandée par le réveil */
    private String sound = null;

    public static final String CHANNEL = "moussa_alarm";
    public static final int NOTIF_ID = 42;
    public static final String ACTION_STOP = "com.moussa.reveil.STOP";
    public static final String ACTION_SNOOZE = "com.moussa.reveil.SNOOZE";

    private MediaPlayer player;
    private Vibrator vibrator;
    private PowerManager.WakeLock wakeLock;

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            AlarmStore.setTimeoutAction(this, "stop");
            stopEverything();
            return START_NOT_STICKY;
        }
        if (intent != null && ACTION_SNOOZE.equals(intent.getAction())) {
            AlarmStore.setTimeoutAction(this, "snooze");
            AlarmStore.setSnoozeUntil(this, System.currentTimeMillis() + 60_000);
            stopEverything();
            return START_NOT_STICKY;
        }

        sound = intent != null ? intent.getStringExtra("sound") : null;
        String label = intent != null ? intent.getStringExtra("label") : null;
        if (label == null) label = "Réveil";
        int hour = intent != null ? intent.getIntExtra("hour", 7) : 7;
        int minute = intent != null ? intent.getIntExtra("minute", 0) : 0;

        startForeground(NOTIF_ID, buildNotification(label));

        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "moussa:service");
            wakeLock.acquire(15 * 60 * 1000);
        }

        playSound();
        startVibration();

        // ouvre l'écran d'alarme (défis) par-dessus le verrouillage
        Intent act = new Intent(this, AlarmActivity.class);
        act.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_NO_HISTORY
                | Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS);
        act.putExtra("label", label);
        act.putExtra("hour", hour);
        act.putExtra("minute", minute);
        try {
            startActivity(act);
        } catch (Exception e) {
            // Android 10+ peut refuser d'ouvrir une activité depuis l'arrière-plan :
            // la notification plein écran (setFullScreenIntent) prend le relais.
        }

        return START_STICKY;
    }

    private Notification buildNotification(String label) {
        Intent open = new Intent(this, AlarmActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) piFlags |= PendingIntent.FLAG_IMMUTABLE;

        PendingIntent full = PendingIntent.getActivity(this, 1, open, piFlags);
        PendingIntent stopPi = PendingIntent.getService(this, 2,
                new Intent(this, AlarmService.class).setAction(ACTION_STOP), piFlags);
        PendingIntent snoozePi = PendingIntent.getService(this, 3,
                new Intent(this, AlarmService.class).setAction(ACTION_SNOOZE), piFlags);

        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            b = new Notification.Builder(this, CHANNEL);
        } else {
            b = new Notification.Builder(this);
            b.setPriority(Notification.PRIORITY_MAX);
        }
        b.setSmallIcon(R.drawable.ic_stat_alarm)
                .setContentTitle("Réveil Gawa — " + label)
                .setContentText("Réponds aux défis pour couper l'alarme.")
                .setCategory(Notification.CATEGORY_ALARM)
                .setOngoing(true)
                .setAutoCancel(false)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setFullScreenIntent(full, true)
                .setContentIntent(full)
                .addAction(new Notification.Action.Builder(null, "Repousser", snoozePi).build())
                .addAction(new Notification.Action.Builder(null, "Couper", stopPi).build());

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            return b.build();
        }
        return b.getNotification();
    }

    private AudioManager audio;
    private int savedVolume = -1;
    private int savedRingerMode = -1;

    /**
     * Fait vraiment sonner l'alarme, même en silencieux :
     *  - usage ALARM (le flux « alarme », pas le flux « média ») ;
     *  - on coupe le mode silencieux le temps de la sonnerie et on pousse le
     *    volume alarme au maximum, puis on remet tout en place.
     */
    /** la sonnerie choisie par l'utilisateur, avec repli sur la douce */
    private int resFor(String s) {
        if (s == null) return R.raw.alarm_soft;
        try {
            switch (s) {
                case "bell": return R.raw.alarm_bell;
                case "beeps": return R.raw.alarm_beeps;
                case "rise": return R.raw.alarm_rise;
                case "siren": return R.raw.alarm_siren;
                case "drum": return R.raw.alarm_drum;
                case "hard": return R.raw.alarm_hard;
                case "gong": return R.raw.gong;
                default: return R.raw.alarm_soft;
            }
        } catch (Exception e) {
            return R.raw.alarm_soft;
        }
    }

    private void playSound() {
        try {
            audio = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (audio != null) {
                savedVolume = audio.getStreamVolume(AudioManager.STREAM_ALARM);
                savedRingerMode = audio.getRingerMode();
                int max = audio.getStreamMaxVolume(AudioManager.STREAM_ALARM);
                audio.setStreamVolume(AudioManager.STREAM_ALARM, max, 0);
                if (savedRingerMode == AudioManager.RINGER_MODE_SILENT) {
                    audio.setRingerMode(AudioManager.RINGER_MODE_NORMAL);
                }
            }
            int res = resFor(sound);
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
            player = new MediaPlayer();
            player.setAudioAttributes(attrs);
            android.content.res.AssetFileDescriptor afd = null;
            try {
                afd = getResources().openRawResourceFd(res);
                if (afd == null) throw new IllegalStateException("resource absente");
                player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                afd.close();
            } catch (Exception e) {
                try { player.release(); } catch (Exception ignored) { }
                player = MediaPlayer.create(this, res);   // repli simple
                if (player == null) return;
                player.setAudioAttributes(attrs);
            }
            if (player == null) return;
            player.setLooping(true);
            player.setVolume(1f, 1f);
            player.prepare();
            player.start();
        } catch (Exception ignored) { }
    }

    /** rend le téléphone comme on l'a trouvé */
    private void restoreVolume() {
        try {
            if (audio == null) return;
            if (savedVolume >= 0) audio.setStreamVolume(AudioManager.STREAM_ALARM, savedVolume, 0);
            if (savedRingerMode >= 0) audio.setRingerMode(savedRingerMode);
            savedVolume = -1;
            savedRingerMode = -1;
        } catch (Exception ignored) { }
    }

    private void startVibration() {
        try {
            vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator == null || !vibrator.hasVibrator()) return;
            long[] pattern = {0, 500, 200, 500, 900};
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
            } else {
                vibrator.vibrate(pattern, 0);
            }
        } catch (Exception ignored) { }
    }

    private void stopEverything() {
        try {
            if (player != null) { player.stop(); player.release(); player = null; }
        } catch (Exception ignored) { }
        try {
            if (vibrator != null) vibrator.cancel();
        } catch (Exception ignored) { }
        restoreVolume();
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Alarme", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Sonnerie du réveil");
        ch.enableVibration(true);
        ch.setBypassDnd(true);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        ch.setSound(null, null);   // le son est joué par le MediaPlayer
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ch.setAllowBubbles(false);
            ch.setBypassDnd(true);
        }
        ch.setShowBadge(false);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
    }

    @Override
    public void onDestroy() {
        stopEverything();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
