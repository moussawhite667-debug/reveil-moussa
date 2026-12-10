package com.moussa.reveil;

/** Un réveil stocké par l'application. */
public class Alarm {
    public final int id;
    public final int hour;
    public final int minute;
    public final String label;
    public final String days;   // ex. "1,2,3,4,5" (0 = dimanche)
    public final boolean enabled;
    public final String sound;   // soft | bell | beeps | rise | gong | drum | hard | siren | tick

    public Alarm(int id, int hour, int minute, String label, String days, boolean enabled) {
        this(id, hour, minute, label, days, enabled, "soft");
    }

    public Alarm(int id, int hour, int minute, String label, String days, boolean enabled, String sound) {
        this.id = id;
        this.hour = hour;
        this.minute = minute;
        this.label = label == null ? "Réveil" : label;
        this.days = days == null ? "1,2,3,4,5" : days;
        this.enabled = enabled;
        this.sound = sound == null ? "soft" : sound;
    }

    public boolean runsOn(int dayOfWeek) {
        if (days == null || days.isEmpty()) return true;
        for (String d : days.split(",")) {
            try {
                if (Integer.parseInt(d.trim()) == dayOfWeek) return true;
            } catch (NumberFormatException ignored) { }
        }
        return false;
    }

    /** identifiant de requête unique pour PendingIntent */
    public int requestCode() {
        return 1000 + id;
    }
}
